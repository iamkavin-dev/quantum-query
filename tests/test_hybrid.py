import unittest
from pydantic import ValidationError
from quantum.hybrid import HybridEvaluation, evaluate_hybrid

class HybridTests(unittest.TestCase):
    def test_weighted_edge_optimum_and_baseline(self):
        graph = {"nodes":2,"edges":[{"u":0,"v":1,"weight":3}]}
        first=evaluate_hybrid(HybridEvaluation(graph=graph,gamma=0,beta=0))
        self.assertAlmostEqual(first["expected"],1.5)
        self.assertEqual(first["optimal"],3)
        self.assertAlmostEqual(first["best_probability"],.25)
        changed=evaluate_hybrid(HybridEvaluation(graph=graph,gamma=.3,beta=.4))
        self.assertGreater(changed["expected"],first["expected"])
        self.assertLessEqual(changed["expected"],3)

    def test_empty_graph_and_angle_validation(self):
        graph={"nodes":3,"edges":[]}
        self.assertEqual(evaluate_hybrid(HybridEvaluation(graph=graph,gamma=1,beta=1))["expected"],0)
        with self.assertRaises(ValidationError):
            HybridEvaluation(graph=graph,gamma=float("nan"),beta=1)
