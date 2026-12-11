"""Small, bounded research tools. All models are simulations, not hardware results."""
from itertools import combinations
from math import cos, pi, sin, sqrt
from typing import Annotated, Literal

import numpy as np
from pydantic import BaseModel, Field, FiniteFloat, model_validator
from scipy.optimize import minimize_scalar

from engine import Graph, cost, make_qaoa_circuit
from qiskit.quantum_info import Statevector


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


def recommend(graph):
    depth = 1 if graph.nodes <= 7 else 2
    return {"depth": depth, "shots": 512 if graph.nodes < 8 else 1024,
            "seed": 42, "noise": .02, "optimizer": "COBYLA",
            "why": ["Start with a shallow circuit to keep simulation costs bounded.",
                    "Compare against an exact cut before interpreting the samples.",
                    "Use the same graph and seed when comparing settings."]}


class VQERequest(BaseModel):
    z: FiniteFloat = Field(default=1, ge=-10, le=10)
    x: FiniteFloat = Field(default=.5, ge=-10, le=10)


def vqe(request):
    def energy(theta):
        return request.z*cos(theta) + request.x*sin(theta)
    grid = np.linspace(0, 2*pi, 37)
    candidates = [minimize_scalar(energy, bounds=(a,b), method="bounded") for a,b in zip(grid[:-1],grid[1:])]
    result = min(candidates, key=lambda r: r.fun)
    exact = -sqrt(request.x**2+request.z**2)
    theta = float(result.x)
    return {"theta": theta, "energy": float(result.fun), "exact": exact,
            "absolute_error": abs(result.fun-exact), "probability_one": sin(theta/2)**2,
            "curve": [energy(t) for t in grid]}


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


class Coloring(BaseModel):
    problem: Literal["coloring"]
    graph: Graph
    colors: int = Field(default=3, ge=2, le=4)

    @model_validator(mode="after")
    def limit(self):
        if self.graph.nodes*self.colors > 16:
            raise ValueError("Coloring is capped at 16 binary variables (nodes × colors).")
        return self


class Portfolio(BaseModel):
    problem: Literal["portfolio"]
    returns: list[Coefficient] = Field(min_length=2, max_length=16)
    variances: list[Annotated[FiniteFloat, Field(ge=0, le=1000)]] = Field(min_length=2, max_length=16)
    picks: int = Field(ge=1, le=16)
    risk: float = Field(default=1, ge=0, le=10)

    @model_validator(mode="after")
    def limit(self):
        if self.picks > len(self.returns) or len(self.returns) != len(self.variances):
            raise ValueError("Use one variance per asset and choose no more than the asset count.")
        return self


class Tour(BaseModel):
    problem: Literal["tsp"]
    cities: list[tuple[Annotated[FiniteFloat,Field(ge=-100,le=100)],
                       Annotated[FiniteFloat,Field(ge=-100,le=100)]]] = Field(min_length=3,max_length=4)


class Allocation(BaseModel):
    problem: Literal["allocation"]
    values: list[list[Coefficient]] = Field(min_length=1,max_length=4)

    @model_validator(mode="after")
    def limit(self):
        cols = len(self.values[0])
        if cols < len(self.values) or cols > 4 or any(len(row) != cols for row in self.values):
            raise ValueError("Use a rectangular matrix with at least as many tasks as workers, and up to four tasks.")
        return self


Application = Annotated[Coloring | Portfolio | Tour | Allocation, Field(discriminator="problem")]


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


def solve_application(request):
    if isinstance(request, Coloring):
        g, k = request.graph, request.colors
        q = Builder(g.nodes*k)
        for u in range(g.nodes):
            q.cardinality(range(u*k,(u+1)*k), 1, len(g.edges)+1)
        for e in g.edges:
            for c in range(k):
                q.pair(e.u*k+c,e.v*k+c,1)
        result = q.solve()
        colors = [result["assignment"][u*k:(u+1)*k].index(1) for u in range(g.nodes)]
        conflicts = sum(colors[e.u] == colors[e.v] for e in g.edges)
        return {**result, "colors": colors, "conflicts": conflicts, "feasible": conflicts == 0}
    if isinstance(request, Portfolio):
        q = Builder(len(request.returns))
        q.linear = [request.risk*v-r for r,v in zip(request.returns,request.variances)]
        q.cardinality(range(len(q.linear)),request.picks,1+sum(abs(w) for w in q.linear))
        result = q.solve()
        return {**result,"selected":[i for i,b in enumerate(result["assignment"]) if b],
                "model":"illustrative independent variances; not investment advice"}
    if isinstance(request, Allocation):
        workers,tasks=len(request.values),len(request.values[0])
        q=Builder(workers*tasks)
        penalty=1+sum(abs(v) for row in request.values for v in row)
        q.linear=[-v for row in request.values for v in row]
        for worker in range(workers):
            q.cardinality(range(worker*tasks,(worker+1)*tasks),1,penalty)
        for task in range(tasks):
            for a,b in combinations(range(workers),2):
                q.pair(a*tasks+task,b*tasks+task,penalty)
        result=q.solve()
        assignments=[result["assignment"][i*tasks:(i+1)*tasks].index(1) for i in range(workers)]
        return {**result, "tasks_by_worker":assignments,
                "total_value":sum(request.values[i][j] for i,j in enumerate(assignments))}
    cities=request.cities
    n=len(cities)
    dist=np.linalg.norm(np.asarray(cities)[:,None,:]-np.asarray(cities)[None,:,:],axis=2)
    q=Builder(n*n)
    penalty=1+n*float(dist.max())
    for i in range(n):
        q.cardinality(range(i*n,(i+1)*n),1,penalty)
        q.cardinality(range(i,n*n,n),1,penalty)
    for time in range(n):
        for a in range(n):
            for b in range(n):
                if a!=b:
                    q.pair(time*n+a,((time+1)%n)*n+b,float(dist[a,b]))
    result=q.solve()
    tour=[result["assignment"][i*n:(i+1)*n].index(1) for i in range(n)]
    return {**result,"tour":tour+[tour[0]],"distance":sum(float(dist[a,b]) for a,b in zip(tour,tour[1:]+tour[:1]))}
