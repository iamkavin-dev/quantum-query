"""One exact depth-1 circuit evaluation for the interactive hybrid optimizer."""
from math import tau
from time import perf_counter
import numpy as np
from pydantic import BaseModel, Field
from qiskit.quantum_info import Statevector
from applications.maxcut import Graph
from .hamiltonian import cost_diagonal
from .qaoa import make_qaoa_circuit


class HybridEvaluation(BaseModel):
    graph: Graph
    gamma: float = Field(ge=-tau*100, le=tau*100, allow_inf_nan=False)
    beta: float = Field(ge=-tau, le=tau, allow_inf_nan=False)


def evaluate_hybrid(request: HybridEvaluation):
    started = perf_counter()
    diagonal = cost_diagonal(request.graph)
    circuit = make_qaoa_circuit(request.graph, [request.gamma, request.beta])
    probabilities = Statevector.from_instruction(circuit).probabilities()
    assignment = int(np.argmax(probabilities))
    return {
        "expected": float(probabilities @ diagonal),
        "optimal": float(np.max(diagonal)),
        "best_bits": assignment,
        "best_probability": float(probabilities[assignment]),
        "elapsed_ms": (perf_counter() - started) * 1000,
        "engine": "Qiskit exact statevector",
    }
