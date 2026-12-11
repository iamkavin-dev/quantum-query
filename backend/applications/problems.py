
"""Dispatch bounded application examples to their corresponding solvers."""
from itertools import combinations
from typing import Annotated, Literal
import numpy as np
from pydantic import BaseModel, Field, FiniteFloat, model_validator
from .maxcut import Graph
from .qubo import Builder, Coefficient
from .portfolio import Portfolio, solve_portfolio
from .scheduling import Scheduling, solve_schedule


class Coloring(BaseModel):
    problem: Literal["coloring"]
    graph: Graph
    colors: int = Field(default=3, ge=2, le=4)

    @model_validator(mode="after")
    def limit(self):
        if self.graph.nodes*self.colors > 16:
            raise ValueError("Coloring is capped at 16 binary variables (nodes × colors).")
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


Application = Annotated[Coloring | Portfolio | Tour | Allocation | Scheduling, Field(discriminator="problem")]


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
        return solve_portfolio(request)
    if isinstance(request, Scheduling):
        return solve_schedule(request)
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
