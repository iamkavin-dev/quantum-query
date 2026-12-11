
"""Max-Cut cost Hamiltonian and its diagonal in Qiskit bit order."""
import numpy as np
from qiskit.quantum_info import SparsePauliOp
from applications.maxcut import cost



def cost_diagonal(graph):
    return np.asarray([cost(graph, bits) for bits in range(1 << graph.nodes)], dtype=float)


def maxcut_operator(graph):
    identity = "I" * graph.nodes
    terms = [(identity, sum(e.weight for e in graph.edges)/2)]
    for edge in graph.edges:
        label = list(identity)
        label[graph.nodes-1-edge.u] = label[graph.nodes-1-edge.v] = "Z"
        terms.append(("".join(label), -edge.weight/2))
    return SparsePauliOp.from_list(terms)
