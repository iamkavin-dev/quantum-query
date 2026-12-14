"""Exact depth-one QAOA landscape, batched across sampled angle pairs."""
from math import pi
import numpy as np
from pydantic import BaseModel, Field
from applications.maxcut import Graph, cost


class LandscapeRequest(BaseModel):
    graph: Graph
    size: int = Field(default=8, ge=3, le=32)


def landscape(request: LandscapeRequest):
    graph = request.graph
    weights = np.array([cost(graph, n) for n in range(1 << graph.nodes)])
    scale = max(.01,max((e.weight for e in graph.edges), default=1))
    gamma = np.linspace(0, 2*pi/scale, request.size)
    beta = np.linspace(0, pi/2, request.size)
    # H|0...0>, then the exact diagonal cost phase, up to global phase.
    prepared = np.exp(-1j*gamma[:, None]*weights)/np.sqrt(weights.size)
    state = np.broadcast_to(prepared, (beta.size, *prepared.shape)).copy()
    cosine = np.cos(beta)[:, None, None]
    sine = -1j*np.sin(beta)[:, None, None]
    for q in range(graph.nodes):
        left = np.flatnonzero((np.arange(weights.size) & (1 << q)) == 0)
        right = left | (1 << q)
        a, b = state[..., left], state[..., right]
        state[..., left] = cosine*a + sine*b
        state[..., right] = sine*a + cosine*b
    return {"gamma": gamma.tolist(), "beta": beta.tolist(),
            "expected_cut": (np.abs(state)**2 @ weights).tolist()}
