
"""Compare exact, greedy, annealing, and random Max-Cut methods."""
from random import Random
from time import perf_counter
from applications.maxcut import cost, scored
from .brute_force import brute_force
from .greedy import greedy
from .annealing import anneal



def classical(graph, seed):
    rng = Random(seed)
    started = perf_counter()
    scores = [cost(graph, bits) for bits in range(1 << graph.nodes)]
    prep_ms = 1000 * (perf_counter() - started)
    temperature = max(1, sum(e.weight for e in graph.edges)/graph.nodes)
    methods = [
        ("Exact", lambda: brute_force(scores)),
        ("Greedy", lambda: greedy(scores, graph.nodes)),
        ("Annealing", lambda: anneal(scores, graph.nodes, temperature, rng)),
        ("Random", lambda: max((rng.randrange(len(scores)) for _ in range(64)), key=scores.__getitem__)),
    ]
    out = []
    for name, method in methods:
        began = perf_counter()
        bits = method()
        out.append({"algorithm":name, **scored(graph,bits,(perf_counter()-began)*1000),
                    "shared_score_table_ms":round(prep_ms,3)})
    return out
