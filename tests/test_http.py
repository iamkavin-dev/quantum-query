import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


EDGE = {"nodes":2,"edges":[{"u":0,"v":1,"weight":1}]}
RUN = {"graph":EDGE,"shots":256,"seed":42,"noise":.1,"noise_model":"readout"}


class HttpApiTests(unittest.TestCase):
    entrypoint = "main:app"
    @classmethod
    def setUpClass(cls):
        work = tempfile.TemporaryDirectory()
        cls.addClassCleanup(work.cleanup)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1",0))
            port = sock.getsockname()[1]
        cls.base = f"http://127.0.0.1:{port}"
        log = (Path(work.name)/"server.log").open("w+")
        cls.addClassCleanup(log.close)
        process = subprocess.Popen(
            [sys.executable,"-m","uvicorn",cls.entrypoint,"--host","127.0.0.1","--port",str(port)],
            cwd=Path(__file__).resolve().parents[1] / 'backend',
            env={**os.environ,"QUANTUM_QUERY_DB":str(Path(work.name)/"experiments.sqlite3")},
            stdout=log,stderr=subprocess.STDOUT)
        def stop():
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
        cls.addClassCleanup(stop)
        for _ in range(70):
            try:
                if cls.call("/health")[0] == 200:
                    return
            except (URLError,TimeoutError):
                pass
            if process.poll() is not None:
                break
            time.sleep(.1)
        log.seek(0)
        raise RuntimeError("FastAPI did not start: "+log.read())

    @classmethod
    def call(cls,path,data=None,method=None,headers=None):
        headers = {**(headers or {})}
        if data is not None:
            headers["Content-Type"]="application/json"
        req=Request(cls.base+"/api"+path,
                    data=None if data is None else json.dumps(data).encode(),
                    method=method, headers=headers)
        try:
            response=urlopen(req, timeout=40)
        except HTTPError as exc:
            response=exc
        with response:
            raw=response.read()
            payload=json.loads(raw) if raw and response.headers.get_content_type()=="application/json" else raw
            return response.status,payload,response.headers

    def test_browser_cors(self):
        status,_,headers=self.call("/solve/qaoa",method="OPTIONS",headers={
            "Origin":"http://127.0.0.1:5173","Access-Control-Request-Method":"POST",
            "Access-Control-Request-Headers":"content-type"})
        self.assertEqual(status,200)
        self.assertEqual(headers["Access-Control-Allow-Origin"],"http://127.0.0.1:5173")

    def test_circuit_graph_and_baselines(self):
        status,bell,_=self.call("/quantum/circuit",{"gates":[{"gate":"h"},{"gate":"cx","target":1}]})
        self.assertEqual(status,200)
        self.assertEqual(set(bell["counts"]),{"00","11"})
        status,g,_=self.call("/graphs/generate",{"nodes":4,"density":1,"weighted":True})
        self.assertEqual(status,200)
        self.assertEqual(len(g["edges"]),6)
        status,rows,_=self.call("/solve/classical",RUN)
        self.assertEqual(status,200)
        self.assertEqual(rows[0]["score"],1)
        status,_,_=self.call("/solve/classical",{"graph":{"nodes":2,"edges":[{"u":0,"v":0}]}})
        self.assertEqual(status,422)

    def test_experiment_lifecycle(self):
        status,data,_=self.call("/solve/qaoa?save=true",RUN)
        self.assertEqual(status,200)
        self.assertEqual(data["ideal"]["score"],1)
        self.assertEqual(data["engine"],"Qiskit Aer")
        self.assertIsNotNone(data["mitigated"])
        entry=data["id"]
        self.assertTrue(any(row["id"]==entry for row in self.call("/experiments")[1]))
        status,exported,headers=self.call(f"/experiments/{entry}/export")
        self.assertEqual(status,200)
        self.assertEqual(exported["input"]["graph"],EDGE)
        self.assertIn("attachment",headers["Content-Disposition"])
        status,exported,headers=self.call(f"/experiments/{entry}/export?format=csv")
        self.assertEqual(status,200)
        self.assertIn(b"algorithm,score,bitstring,runtime_ms",exported)
        self.assertIn(b"QAOA",exported)
        self.assertEqual(self.call(f"/experiments/{entry}",method="DELETE")[0],204)
        self.assertEqual(self.call(f"/experiments/{entry}")[0],404)

    def test_research_and_noisy_routes(self):
        status,sweep,_=self.call("/benchmark/sweep?max_depth=2",RUN)
        self.assertEqual(status,200)
        self.assertEqual([row["depth"] for row in sweep],[1,2])
        status,noisy,_=self.call("/simulate/noise",{**RUN,"noise_model":"depolarizing"})
        self.assertEqual(status,200)
        self.assertIsNone(noisy["mitigated"])
        status,landscape,_=self.call("/landscape",{"graph":EDGE,"size":4})
        self.assertEqual(status,200)
        self.assertEqual([len(row) for row in landscape["expected_cut"]],[4]*4)
        status,settings,_=self.call("/recommend",EDGE)
        self.assertEqual(status,200)
        self.assertEqual(settings["depth"],1)
        status,vqe,_=self.call("/quantum/vqe",{})
        self.assertEqual(status,200)
        self.assertLess(vqe["absolute_error"],1e-8)

    def test_hybrid_live_evaluation_api_real_costs(self):
        from math import pi
        for weight in (1, 3, .05):
            graph={"nodes":2,"edges":[{"u":0,"v":1,"weight":weight}]}
            status,baseline,_=self.call("/hybrid/evaluate",{"graph":graph,"gamma":0,"beta":0})
            self.assertEqual(status,200)
            self.assertAlmostEqual(baseline["expected"],weight/2,places=10)
            status,optimized,_=self.call("/hybrid/evaluate",{"graph":graph,"gamma":pi/(2*weight),"beta":pi/8})
            self.assertEqual(status,200)
            self.assertAlmostEqual(optimized["expected"],weight,places=10)
            self.assertEqual(optimized["optimal"],weight)
            self.assertGreater(optimized["expected"],baseline["expected"])
        status,_,_=self.call("/hybrid/evaluate",{"graph":EDGE,"gamma":"invalid","beta":0})
        self.assertEqual(status,422)

    def test_landscape_high_resolution_weighted_and_empty_graphs(self):
        for weight in (.05, 1, 4):
            graph={"nodes":2,"edges":[{"u":0,"v":1,"weight":weight}]}
            status,data,_=self.call("/landscape",{"graph":graph,"size":17})
            self.assertEqual(status,200)
            self.assertEqual(len(data["gamma"]),17)
            self.assertEqual(len(data["beta"]),17)
            values=data["expected_cut"]
            self.assertAlmostEqual(values[0][0],weight/2,places=9)
            # Index 4 on both axes is gamma=pi/(2*w), beta=pi/8.
            self.assertAlmostEqual(values[4][4],weight,places=9)
            self.assertEqual([len(row) for row in values],[17]*17)
            self.assertAlmostEqual(max(max(row) for row in values),weight,places=9)
        status,empty,_=self.call("/landscape",{"graph":{"nodes":3,"edges":[]},"size":8})
        self.assertEqual(status,200)
        self.assertTrue(all(v==0 for row in empty["expected_cut"] for v in row))
        self.assertEqual(self.call("/landscape",{"graph":EDGE,"size":33})[0],422)

    def test_aer_live_noise_api_multiple_models(self):
        from math import pi
        for g in (EDGE,{"nodes":3,"edges":[{"u":0,"v":1,"weight":2},{"u":0,"v":2,"weight":3},{"u":1,"v":2,"weight":1}]}):
            for channel in ("depolarizing","amplitude","phase","readout"):
                payload={"graph":g,"gamma":pi/2,"beta":pi/8,"rate":.2,"channel":channel,"shots":128,"seed":17}
                status,data,_=self.call("/noise-study",payload)
                self.assertEqual(status,200)
                self.assertEqual(data["engine"],"Qiskit Aer")
                self.assertGreater(data["total_variation"],0)
                self.assertGreaterEqual(data["state_fidelity"],0)
                self.assertLessEqual(data["state_fidelity"],1)
                if channel=="readout":
                    self.assertAlmostEqual(data["state_fidelity"],1)
                else:
                    self.assertLess(data["state_fidelity"],1)
                for r in (data["ideal"],data["noisy"]):
                    self.assertAlmostEqual(sum(r["probabilities"]),1,places=10)
                    self.assertEqual(sum(r["counts"]),128)
                    self.assertGreaterEqual(r["mean_cut"],0)
                    self.assertLessEqual(r["mean_cut"],data["optimum"]+1e-9)
                status,zero,_=self.call("/noise-study",{**payload,"rate":0})
                self.assertEqual(status,200)
                self.assertAlmostEqual(zero["distribution_fidelity"],1,places=10)
                self.assertAlmostEqual(zero["total_variation"],0,places=10)
        self.assertEqual(self.call("/noise-study",{"graph":EDGE,"channel":"invalid"})[0],422)

    def test_timetable_uses_availability_and_conflicts(self):
        status,result,_=self.call("/solve/application",{"problem":"scheduling","slots":2,
             "availability":[[0],[0,1],[1]],"conflicts":[[0,1]]})
        self.assertEqual(status,200)
        self.assertEqual(result["slots_by_task"],[0,1,1])
        status,result,_=self.call("/solve/application",{"problem":"scheduling","slots":1,
             "availability":[[0],[0]],"conflicts":[[0,1]]})
        self.assertEqual(status,200)
        self.assertFalse(result["feasible"])
        self.assertIsNone(result["slots_by_task"])

    def test_advanced_applications(self):
        inputs=[
          ({"problem":"coloring","graph":EDGE,"colors":2},"feasible",True),
          ({"problem":"portfolio","returns":[2,1],"variances":[0,0],"picks":1},"selected",[0]),
          ({"problem":"allocation","values":[[1,3],[4,1]]},"tasks_by_worker",[1,0]),
        ]
        for payload,key,expected in inputs:
            with self.subTest(problem=payload["problem"]):
                status,result,_=self.call("/solve/application",payload)
                self.assertEqual(status,200)
                self.assertEqual(result[key],expected)
        status,tsp,_=self.call("/solve/application",{"problem":"tsp","cities":[[0,0],[0,1],[1,1],[1,0]]})
        self.assertEqual(status,200)
        self.assertAlmostEqual(tsp["distance"],4)
        status,qubo,_=self.call("/solve/qubo",{"linear":[-1,-1],"quadratic":[{"i":0,"j":1,"weight":3}]})
        self.assertEqual(status,200)
        self.assertEqual(qubo["energy"],-1)
        self.assertEqual(sum(qubo["assignment"]),1)


if __name__ == "__main__":
    unittest.main()


class PublicHttpApiTests(HttpApiTests):
    entrypoint = "public_app:app"

    def test_experiment_lifecycle(self):
        # All history operations must be unavailable; simulations still work.
        for path in ("/experiments", "/experiments/1", "/experiments/1/export"):
            self.assertEqual(self.call(path)[0], 403)
        self.assertEqual(self.call("/experiments/1", method="DELETE")[0],403)
        self.assertEqual(self.call("/solve/qaoa?save=true", RUN)[0],403)
        status, result, _ = self.call("/solve/qaoa", RUN)
        self.assertEqual(status,200)
        self.assertEqual(result["engine"],"Qiskit Aer")
        self.assertEqual(result["optimal"],1)
        self.assertNotIn("id",result)
