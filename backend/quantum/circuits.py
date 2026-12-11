
"""Validated circuit presets, gate sequences, and statevectors."""
from math import pi
from typing import Literal
from pydantic import BaseModel, Field
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector
from .noise import sample


class Gate(BaseModel):
    gate: Literal["x", "y", "z", "h", "rx", "ry", "rz", "cx"]
    target: int = Field(default=0, ge=0, le=1)
    control: int = Field(default=0, ge=0, le=1)
    angle: float = Field(default=0, ge=-360, le=360)


class CircuitRun(BaseModel):
    qubits: int = Field(default=2, ge=1, le=2)
    gates: list[Gate] = Field(max_length=24)
    shots: int = Field(default=512, ge=64, le=4096)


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
