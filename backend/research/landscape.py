
"""Exact depth-one energy landscapes."""
from math import pi
import numpy as np
from pydantic import BaseModel, Field
from qiskit.quantum_info import Statevector
from applications.maxcut import Graph, cost
from quantum.qaoa import make_qaoa_circuit


class LandscapeRequest(BaseModel):
    graph: Graph
    size: int = Field(default=8, ge=3, le=12)


def landscape(request):
    g = request.graph
    weights = np.array([cost(g, n) for n in range(1 << g.nodes)])
    scale = max((e.weight for e in g.edges), default=1)
    gamma = np.linspace(0, 2*pi/scale, request.size)
    beta = np.linspace(0, pi/2, request.size)
    return {"gamma": gamma.tolist(), "beta": beta.tolist(),
            "expected_cut": [[float(Statevector.from_instruction(
                make_qaoa_circuit(g, (a, b))).probabilities() @ weights)
                for a in gamma] for b in beta]}
