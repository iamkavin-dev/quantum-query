
"""Aer sampling, gate/readout noise, and calibrated mitigation."""
import numpy as np
from qiskit import transpile
from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel, ReadoutError, depolarizing_error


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


def mitigate_readout(noisy, costs, nodes, shots, rate):
    # Invert independent calibrated, symmetric readout channels.
    p = np.zeros(len(costs))
    for key, count in noisy.items():
        p[int(key, 2)] = count / shots
    r = rate
    for q in range(nodes):
        i = np.flatnonzero((np.arange(len(p)) & (1 << q)) == 0)
        j = i | (1 << q)
        a, b = p[i].copy(), p[j].copy()
        p[i], p[j] = ((1-r)*a-r*b)/(1-2*r), ((1-r)*b-r*a)/(1-2*r)
    # Estimate linear statistics directly from quasiprobabilities; no clipping bias.
    return {"mean": float(p @ costs), "quasiprobabilities": True}


from typing import Literal
from pydantic import BaseModel, Field, FiniteFloat, model_validator
from qiskit.quantum_info import Statevector
from qiskit_aer.noise import amplitude_damping_error, phase_damping_error
from applications.maxcut import Graph, cost


class NoiseStudyRequest(BaseModel):
    graph: Graph
    gamma: FiniteFloat = Field(default=.6, ge=-628.32, le=628.32)
    beta: FiniteFloat = Field(default=.35, ge=-6.29, le=6.29)
    rate: FiniteFloat = Field(default=.08, ge=0, le=.5)
    channel: Literal["depolarizing", "amplitude", "phase", "readout"] = "depolarizing"
    shots: int = Field(default=1024, ge=64, le=4096)
    seed: int = Field(default=42, ge=0, le=2147483647)

    @model_validator(mode="after")
    def limit_density_matrix(self):
        if self.graph.nodes > 10:
            raise ValueError("Noise Lab supports at most 10 nodes (density-matrix memory limit).")
        return self


def noise_study(req: NoiseStudyRequest):
    """Compare exact outcomes and seeded Aer shots for one fixed QAOA circuit."""
    from .qaoa import make_qaoa_circuit

    circuit = make_qaoa_circuit(req.graph, [req.gamma, req.beta])
    compiled = transpile(circuit, basis_gates=["rz", "sx", "x", "cx"], optimization_level=0)
    state = np.asarray(Statevector.from_instruction(compiled).data)
    ideal = np.abs(state)**2
    rate = req.rate
    n = req.graph.nodes
    state_fidelity = 1.0
    noisy = ideal.copy()
    model = NoiseModel()
    if rate and req.channel == "readout":
        model.add_all_qubit_readout_error(ReadoutError([[1-rate, rate], [rate, 1-rate]]))
        idx = np.arange(len(noisy))
        for q in range(n):
            noisy = (1-rate)*noisy + rate*noisy[idx ^ (1 << q)]
    elif rate:
        if req.channel == "depolarizing":
            one = depolarizing_error(rate, 1)
            two = depolarizing_error(rate, 2)
        else:
            one = (amplitude_damping_error if req.channel == "amplitude" else phase_damping_error)(rate)
            two = one.tensor(one)
        model.add_all_qubit_quantum_error(one, ["x", "sx"])
        model.add_all_qubit_quantum_error(two, ["cx"])
    measured = compiled.copy()
    measured.measure_all()
    ideal_aer = AerSimulator(method="statevector", max_parallel_threads=1)
    ideal_result = ideal_aer.run(measured, shots=req.shots, seed_simulator=req.seed).result()
    if rate and req.channel != "readout":
        # Save the pre-measurement mixed state in the same Aer execution that
        # samples outcomes. Terminal measurements do not alter the saved state.
        noisy_circuit = compiled.copy()
        noisy_circuit.save_density_matrix()
        noisy_circuit.measure_all()
    else:
        noisy_circuit = measured
    noisy_aer = AerSimulator(method="density_matrix", noise_model=model, max_parallel_threads=1)
    noisy_result = noisy_aer.run(noisy_circuit, shots=req.shots, seed_simulator=req.seed + 1).result()
    if rate and req.channel != "readout":
        rho = np.asarray(noisy_result.data(0)["density_matrix"].data)
        state_fidelity = float(np.clip(np.vdot(state, rho @ state).real, 0, 1))
        noisy = rho.diagonal().real.copy()

    def normalized(p):
        p = np.maximum(p, 0)
        return p/p.sum()

    ideal, noisy = normalized(ideal), normalized(noisy)
    scores = np.array([cost(req.graph, i) for i in range(len(ideal))])
    optimum = float(scores.max())
    best = np.isclose(scores, optimum, rtol=1e-10, atol=1e-10)
    def count_array(result):
        arr = np.zeros(len(ideal), dtype=int)
        for bits, count in result.get_counts().items():
            arr[int(bits, 2)] = count
        return arr

    a, b = count_array(ideal_result), count_array(noisy_result)

    def stats(prob, counts):
        mean = float(prob @ scores)
        return {"probabilities": prob.tolist(), "counts": counts.tolist(),
                "mean_cut": mean, "optimal_probability": float(prob[best].sum()),
                "best_sampled_cut": float(scores[counts>0].max()),
                "mean_to_optimum": mean/optimum if optimum else None}

    return {"engine": "Qiskit Aer", "state_fidelity": state_fidelity,
            "distribution_fidelity": float(np.clip(np.square(np.sqrt(ideal*noisy).sum()), 0, 1)),
            "total_variation": float(.5*np.abs(ideal-noisy).sum()),
            "optimum": optimum, "ideal": stats(ideal, a), "noisy": stats(noisy, b),
            "nodes": n, "shots": req.shots}
