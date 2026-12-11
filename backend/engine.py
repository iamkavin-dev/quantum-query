"""Bounded, seeded simulation and Max-Cut routines; labels are in Qiskit bit order."""
from collections import Counter
from math import exp, pi
from random import Random
from time import perf_counter
from typing import Literal

import networkx as nx
import numpy as np
from pydantic import BaseModel, Field, model_validator
from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel, ReadoutError, depolarizing_error
from scipy.optimize import minimize


class Edge(BaseModel):
    u: int = Field(ge=0)
    v: int = Field(ge=0)
    weight: float = Field(default=1, gt=0, le=100)


class Graph(BaseModel):
    nodes: int = Field(ge=2, le=12)
    edges: list[Edge] = Field(max_length=66)

    @model_validator(mode="after")
    def validate_edges(self):
        pairs = set()
        for edge in self.edges:
            pair = tuple(sorted((edge.u, edge.v)))
            if pair[0] == pair[1] or pair[1] >= self.nodes or pair in pairs:
                raise ValueError("Edges must be unique, use different nodes, and stay within the node range.")
            pairs.add(pair)
        return self


class GraphRequest(BaseModel):
    nodes: int = Field(default=4, ge=2, le=12)
    density: float = Field(default=.6, ge=0, le=1)
    weighted: bool = False
    seed: int = Field(default=42, ge=0, le=2147483647)


class Run(BaseModel):
    graph: Graph
    depth: int = Field(default=1, ge=1, le=3)
    shots: int = Field(default=512, ge=64, le=4096)
    seed: int = Field(default=42, ge=0, le=2147483647)
    noise: float = Field(default=.02, ge=0, le=.2)
    noise_model: Literal["depolarizing", "readout"] = "depolarizing"


class Gate(BaseModel):
    gate: Literal["x", "y", "z", "h", "rx", "ry", "rz", "cx"]
    target: int = Field(default=0, ge=0, le=1)
    control: int = Field(default=0, ge=0, le=1)
    angle: float = Field(default=0, ge=-360, le=360)


class CircuitRun(BaseModel):
    qubits: int = Field(default=2, ge=1, le=2)
    gates: list[Gate] = Field(max_length=24)
    shots: int = Field(default=512, ge=64, le=4096)


def random_graph(request):
    g = nx.gnp_random_graph(request.nodes, request.density, seed=request.seed)
    rng = Random(request.seed)
    return Graph(nodes=request.nodes, edges=[
        Edge(u=u, v=v, weight=rng.randint(1, 9) if request.weighted else 1)
        for u, v in sorted(g.edges)
    ])


def sample(c, shots, seed, noise=0, noise_model="depolarizing"):
    measured = c.copy()
    measured.measure_all()
    model = NoiseModel()
    if noise and noise_model == "readout":
        model.add_all_qubit_readout_error(ReadoutError([[1-noise, noise], [noise, 1-noise]]))
    elif noise:
        model.add_all_qubit_quantum_error(depolarizing_error(noise, 1), ["sx", "x"])
        model.add_all_qubit_quantum_error(depolarizing_error(noise, 2), ["cx"])
    aer = AerSimulator(noise_model=model, max_parallel_threads=1)
    compiled = transpile(measured, basis_gates=["rz", "sx", "x", "cx"], optimization_level=0, seed_transpiler=seed)
    return dict(aer.run(compiled, shots=shots, seed_simulator=seed).result().get_counts())


def simulate(request):
    c = QuantumCircuit(request.qubits)
    for item in request.gates:
        if item.target >= request.qubits or (item.gate == "cx" and
                (item.control >= request.qubits or item.control == item.target)):
            raise ValueError("Gate qubits must exist and CNOT control must differ from target.")
        op = getattr(c, item.gate)
        if item.gate == "cx":
            op(item.control, item.target)
        elif item.gate.startswith("r"):
            op(item.angle * pi / 180, item.target)
        else:
            op(item.target)
    vector = Statevector.from_instruction(c)
    return {
        "circuit": str(c.draw(output="text")),
        "amplitudes": [[float(x.real), float(x.imag)] for x in vector.data],
        "probabilities": vector.probabilities_dict(),
        "counts": sample(c, request.shots, 42),
        "bloch": ([float(x) for x in
                   (2 * (vector.data[0].conjugate() * vector.data[1]).real,
                    2 * (vector.data[0].conjugate() * vector.data[1]).imag,
                    abs(vector.data[0])**2 - abs(vector.data[1])**2)]
                  if request.qubits == 1 else None),
    }


def cost(graph, bits):
    return sum(e.weight for e in graph.edges if ((bits >> e.u) ^ (bits >> e.v)) & 1)


def scored(graph, bits, ms):
    return {"score": cost(graph, bits), "partition": [(bits >> i) & 1 for i in range(graph.nodes)],
            "bitstring": format(bits, f"0{graph.nodes}b"), "ms": round(ms, 3)}


def classical(graph, seed):
    size = 1 << graph.nodes
    rng = Random(seed)
    def solve(kind):
        start = perf_counter()
        if kind == "Exact":
            bits = max(range(size), key=lambda x: cost(graph, x))
        elif kind == "Random":
            bits = max((rng.randrange(size) for _ in range(64)), key=lambda x: cost(graph, x))
        elif kind == "Greedy":
            bits = 0
            for _ in range(graph.nodes**2):
                neighbor = max((bits ^ (1 << i) for i in range(graph.nodes)), key=lambda x: cost(graph, x))
                if cost(graph, neighbor) <= cost(graph, bits):
                    break
                bits = neighbor
        else:
            bits = best = rng.randrange(size)
            temp = max(1, sum(e.weight for e in graph.edges) / graph.nodes)
            for i in range(300):
                nxt = bits ^ (1 << rng.randrange(graph.nodes))
                delta = cost(graph, nxt) - cost(graph, bits)
                if delta >= 0 or rng.random() < exp(delta / (temp * .985**i)):
                    bits = nxt
                if cost(graph, bits) > cost(graph, best):
                    best = bits
            bits = best
        return {"algorithm": kind, **scored(graph, bits, 1000*(perf_counter()-start))}
    return [solve(kind) for kind in ("Exact", "Greedy", "Annealing", "Random")]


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
    costs = np.array([cost(graph, b) for b in range(1 << graph.nodes)])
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
    mitigated = None
    if request.noise_model == "readout" and request.noise:
        # Invert independent calibrated, symmetric readout channels.
        p = np.zeros(len(costs))
        for key, count in noisy.items():
            p[int(key, 2)] = count / request.shots
        r = request.noise
        for q in range(graph.nodes):
            i = np.flatnonzero((np.arange(len(p)) & (1 << q)) == 0)
            j = i | (1 << q)
            a, b = p[i].copy(), p[j].copy()
            p[i], p[j] = ((1-r)*a-r*b)/(1-2*r), ((1-r)*b-r*a)/(1-2*r)
        # Estimate linear statistics directly from quasiprobabilities; no clipping bias.
        mitigated = {"mean": float(p @ costs), "quasiprobabilities": True}

    return {"ideal": ideal_result, "noisy": noisy_result, "classical": classical(graph, request.seed),
            "optimal": optimal, "circuit": str(c.draw(output="text")), "params": result.x.tolist(),
            "depth": c.depth(), "history": expected_values, "shots": request.shots,
            "noise": request.noise, "noise_model": request.noise_model, "mitigated": mitigated,
            "statevector_bytes": len(costs) * 16, "ideal_sampling_ms": ideal_sampling_ms,
            "expected": -float(result.fun), "optimizer_converged": bool(result.success),
            "engine": "Qiskit Aer"}
