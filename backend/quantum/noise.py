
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
