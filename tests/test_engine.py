import unittest

from pydantic import ValidationError

from applications.maxcut import Edge, Graph, GraphRequest, random_graph, cost
from quantum.circuits import CircuitRun, Gate, simulate
from quantum.hamiltonian import maxcut_operator
from quantum.qaoa import Run, qaoa
from classical.optimizer import classical


class EngineTests(unittest.TestCase):
    def test_bell_state(self):
        result = simulate(CircuitRun(gates=[Gate(gate="h"), Gate(gate="cx", target=1)]))
        self.assertEqual(set(result["counts"]), {"00", "11"})
        self.assertAlmostEqual(result["probabilities"]["00"], .5)
        self.assertAlmostEqual(result["probabilities"]["11"], .5)

    def test_wrong_control_rejected(self):
        with self.assertRaises(ValueError):
            simulate(CircuitRun(gates=[Gate(gate="cx")]))

    def test_seeded_generation_and_validation(self):
        req = GraphRequest(weighted=True)
        self.assertEqual(random_graph(req), random_graph(req))
        with self.assertRaises(ValidationError):
            Graph(nodes=2, edges=[Edge(u=0,v=1), Edge(u=1,v=0)])

    def test_weighted_triangle(self):
        g = Graph(nodes=3, edges=[Edge(u=0,v=1,weight=2), Edge(u=1,v=2,weight=3), Edge(u=2,v=0,weight=5)])
        rows = classical(g, 42)
        self.assertEqual(rows[0]["score"], 8)
        self.assertTrue(all(row["score"] <= 8 for row in rows))

    def test_hamiltonian_matches_cut_for_every_basis_state(self):
        g = Graph(nodes=3, edges=[Edge(u=0,v=2,weight=2),Edge(u=1,v=2,weight=3)])
        self.assertEqual(maxcut_operator(g).to_matrix().diagonal().real.tolist(),
                         [cost(g,i) for i in range(8)])

    def test_qaoa_single_edge(self):
        g = Graph(nodes=2, edges=[Edge(u=0,v=1)])
        run = qaoa(Run(graph=g, shots=128))
        self.assertAlmostEqual(run["expected"], 1, delta=.01)
        self.assertEqual(run["ideal"]["score"], 1)
        self.assertGreater(run["ideal"]["optimal_sample_rate"], .9)


if __name__ == "__main__":
    unittest.main()
