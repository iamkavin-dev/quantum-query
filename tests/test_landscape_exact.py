import unittest
import numpy as np
from qiskit.quantum_info import Statevector
from applications.maxcut import Graph, cost
from quantum.qaoa import make_qaoa_circuit
from research.landscape import LandscapeRequest, landscape


class LandscapeExactTests(unittest.TestCase):
    def test_batched_landscape_matches_qiskit_for_weighted_graph(self):
        graph = Graph(nodes=4, edges=[
            dict(u=0, v=1, weight=.4),
            dict(u=0, v=2, weight=.7),
            dict(u=2, v=3, weight=.9),
        ])
        result = landscape(LandscapeRequest(graph=graph, size=7))
        weights = np.asarray([cost(graph, i) for i in range(16)])
        reference = [
            [Statevector.from_instruction(make_qaoa_circuit(graph, [g, b])).probabilities() @ weights
             for g in result["gamma"]] for b in result["beta"]
        ]
        np.testing.assert_allclose(result["expected_cut"], reference, atol=1e-12)
        assert np.ptp(result["expected_cut"]) > .1


    def test_edgeless_landscape_is_truly_flat(self):
        graph = Graph(nodes=3, edges=[])
        result = landscape(LandscapeRequest(graph=graph, size=5))
        np.testing.assert_array_equal(result["expected_cut"], np.zeros((5, 5)))
