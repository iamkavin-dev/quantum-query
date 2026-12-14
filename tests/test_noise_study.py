import unittest
from pydantic import ValidationError
from quantum.noise import NoiseStudyRequest, noise_study


class NoiseStudyTests(unittest.TestCase):
    graph = {"nodes": 3, "edges": [{"u": 0, "v": 1}, {"u": 1, "v": 2, "weight": 2}, {"u": 0, "v": 2}]}

    def run_study(self, channel, rate, **kwargs):
        return noise_study(NoiseStudyRequest(graph=self.graph, channel=channel, rate=rate,
                                             shots=128, **kwargs))

    def test_identity(self):
        for channel in ("depolarizing", "amplitude", "phase", "readout"):
            with self.subTest(channel=channel):
                data = self.run_study(channel, 0)
                self.assertEqual(data["ideal"]["probabilities"], data["noisy"]["probabilities"])
                self.assertAlmostEqual(data["state_fidelity"], 1)
                self.assertAlmostEqual(data["distribution_fidelity"], 1)
                self.assertAlmostEqual(data["total_variation"], 0)

    def test_gate_channels(self):
        for channel in ("depolarizing", "amplitude", "phase"):
            for rate in (.07, .3):
                with self.subTest(channel=channel, rate=rate):
                    data = self.run_study(channel, rate, gamma=1.1, beta=.6)
                    self.assertLess(data["state_fidelity"], 1)
                    self.assertGreater(data["total_variation"], 0)
                    for key in ("ideal", "noisy"):
                        self.assertAlmostEqual(sum(data[key]["probabilities"]), 1)
                        self.assertEqual(sum(data[key]["counts"]), 128)
                        self.assertLessEqual(data[key]["mean_cut"], data["optimum"])

    def test_readout_uniform_and_unchanged_state(self):
        data = self.run_study("readout", .5)
        self.assertEqual(data["state_fidelity"], 1)
        for p in data["noisy"]["probabilities"]:
            self.assertAlmostEqual(p, 1 / 8)
        self.assertEqual(data, self.run_study("readout", .5))

    def test_memory_guard(self):
        with self.assertRaises(ValidationError):
            NoiseStudyRequest(graph={"nodes": 11, "edges": []})

    def test_maximum_editor_graph_size(self):
        graph={"nodes": 10, "edges": [{"u":i,"v":i+1,"weight":1.5} for i in range(9)]}
        data=noise_study(NoiseStudyRequest(graph=graph,channel="readout",rate=.2,shots=128))
        self.assertEqual(len(data["noisy"]["probabilities"]),1024)
        self.assertEqual(sum(data["noisy"]["counts"]),128)
        self.assertGreater(data["total_variation"],0)
