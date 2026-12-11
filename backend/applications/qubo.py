
"""Exact QUBO enumeration for up to 16 variables."""
from itertools import combinations
from typing import Annotated
import numpy as np
from pydantic import BaseModel, Field, FiniteFloat, model_validator
Coefficient = Annotated[FiniteFloat, Field(ge=-1000, le=1000)]


class Term(BaseModel):
    i: int = Field(ge=0, le=15)
    j: int = Field(ge=0, le=15)
    weight: Coefficient


class Qubo(BaseModel):
    linear: list[Coefficient] = Field(min_length=1, max_length=16)
    quadratic: list[Term] = Field(default_factory=list, max_length=120)
    offset: FiniteFloat = Field(default=0)

    @model_validator(mode="after")
    def limits(self):
        pairs = set()
        for t in self.quadratic:
            pair = tuple(sorted((t.i,t.j)))
            if pair[0] == pair[1] or pair[1] >= len(self.linear) or pair in pairs:
                raise ValueError("Quadratic terms must reference distinct variables and be unique.")
            pairs.add(pair)
        return self


def solve_qubo(q):
    numbers = np.arange(1 << len(q.linear), dtype=np.int64)
    bits = [((numbers >> i) & 1) for i in range(len(q.linear))]
    costs = np.full(len(numbers), q.offset, dtype=np.float64)
    for bit, w in zip(bits, q.linear):
        costs += w * bit
    for term in q.quadratic:
        costs += term.weight * bits[term.i] * bits[term.j]
    result = int(np.argmin(costs))
    return {"assignment": [int(col[result]) for col in bits], "energy": float(costs[result]),
            "evaluations": len(numbers), "method": "exact_qubo_enumeration"}


class Builder:
    def __init__(self,n):
        self.linear = [0.]*n
        self.pairs = {}
        self.offset = 0.

    def pair(self,i,j,w):
        if i == j:
            self.linear[i] += w
        else:
            k = tuple(sorted((i,j)))
            self.pairs[k] = self.pairs.get(k,0.) + w

    def cardinality(self,indices,target,strength):
        indices = list(indices)
        self.offset += strength*target**2
        for i in indices:
            self.linear[i] += strength*(1-2*target)
        for i,j in combinations(indices,2):
            self.pair(i,j,2*strength)

    def solve(self):
        # Internally constructed coefficients can exceed the user input limit.
        q = Qubo.model_construct(linear=self.linear,
             quadratic=[Term.model_construct(i=i,j=j,weight=w) for (i,j),w in self.pairs.items()],
             offset=self.offset)
        return solve_qubo(q)
