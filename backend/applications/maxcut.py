
"""Graph models, seeded graph generation, and Max-Cut scoring."""
from random import Random
import networkx as nx
from pydantic import BaseModel, Field, model_validator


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


def random_graph(request):
    g = nx.gnp_random_graph(request.nodes, request.density, seed=request.seed)
    rng = Random(request.seed)
    return Graph(nodes=request.nodes, edges=[
        Edge(u=u, v=v, weight=rng.randint(1, 9) if request.weighted else 1)
        for u, v in sorted(g.edges)
    ])


def cost(graph, bits):
    return sum(e.weight for e in graph.edges if ((bits >> e.u) ^ (bits >> e.v)) & 1)


def scored(graph, bits, ms):
    return {"score": cost(graph, bits), "partition": [(bits >> i) & 1 for i in range(graph.nodes)],
            "bitstring": format(bits, f"0{graph.nodes}b"), "ms": round(ms, 3)}
