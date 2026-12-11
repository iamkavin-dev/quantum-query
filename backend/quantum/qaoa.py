
"""Parameterized QAOA circuits and bounded hybrid optimization."""
from collections import Counter
from random import Random
from time import perf_counter
from typing import Literal
import numpy as np
from pydantic import BaseModel, Field
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector
from scipy.optimize import minimize
from applications.maxcut import Graph, scored
from classical.optimizer import classical
from .hamiltonian import cost_diagonal
from .noise import sample, mitigate_readout


class Run(BaseModel):
    graph: Graph
    depth: int = Field(default=1, ge=1, le=3)
    shots: int = Field(default=512, ge=64, le=4096)
    seed: int = Field(default=42, ge=0, le=2147483647)
    noise: float = Field(default=.02, ge=0, le=.2)
    noise_model: Literal["depolarizing", "readout"] = "depolarizing"


def make_qaoa_circuit(graph, params):
    c = QuantumCircuit(graph.nodes)
    c.h(range(graph.nodes))
    for gamma, beta in zip(params[::2], params[1::2]):
        for e in graph.edges:
            # exp(-i gamma w(1-ZZ)/2) up to global phase.
            c.rzz(-gamma * e.weight, e.u, e.v)
        c.rx(2*beta, range(graph.nodes))
    return c


def qaoa(request):
    start = perf_counter()
    graph = request.graph
    costs = cost_diagonal(graph)
    expected_values = []

    def expected(params):
        return float(Statevector.from_instruction(make_qaoa_circuit(graph, params)).probabilities() @ costs)

    def objective(params):
        value = expected(params)
        expected_values.append(value)
        return -value

    weight = max((e.weight for e in graph.edges), default=1)
    rng = Random(request.seed)
    result = minimize(objective, [a for _ in range(request.depth) for a in
                                  (rng.uniform(.2, 1)/weight, rng.uniform(.15, .65))],
                      method="COBYLA", options={"maxiter": 45 + 15 * request.depth})
    c = make_qaoa_circuit(graph, result.x)
    sampled_at = perf_counter()
    ideal = sample(c, request.shots, request.seed)
    ideal_ms = 1000*(perf_counter()-start)
    ideal_sampling_ms = 1000*(perf_counter()-sampled_at)
    sampled_at = perf_counter()
    noisy = sample(c, request.shots, request.seed, request.noise, request.noise_model) if request.noise else ideal
    noisy_sampling_ms = 1000*(perf_counter()-sampled_at) if request.noise else 0
    optimal = float(np.max(costs))

    def analyze(counts, elapsed):
        best = max((int(b, 2) for b in counts), key=lambda b: (costs[b], -b))
        return {**scored(graph, best, elapsed),
                "mean": sum(float(costs[int(b, 2)])*n for b, n in counts.items()) / request.shots,
                "optimal_sample_rate": sum(n for b, n in counts.items() if np.isclose(costs[int(b, 2)], optimal, atol=1e-10, rtol=1e-10))/request.shots,
                "counts": dict(Counter(counts).most_common(12))}
    ideal_result, noisy_result = analyze(ideal, ideal_ms), analyze(noisy, noisy_sampling_ms)
    mitigated = (mitigate_readout(noisy, costs, graph.nodes, request.shots, request.noise)
                 if request.noise_model == "readout" and request.noise else None)
    return {"ideal": ideal_result, "noisy": noisy_result, "classical": classical(graph, request.seed),
            "optimal": optimal, "circuit": str(c.draw(output="text")), "params": result.x.tolist(),
            "depth": c.depth(), "history": expected_values, "shots": request.shots,
            "noise": request.noise, "noise_model": request.noise_model, "mitigated": mitigated,
            "statevector_bytes": len(costs) * 16, "ideal_sampling_ms": ideal_sampling_ms,
            "expected": -float(result.fun), "optimizer_converged": bool(result.success),
            "engine": "Qiskit Aer"}
