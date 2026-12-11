
"""Research sweeps and reproducible configuration guidance."""
from quantum.qaoa import qaoa


def recommend(graph):
    depth = 1 if graph.nodes <= 7 else 2
    return {"depth": depth, "shots": 512 if graph.nodes < 8 else 1024,
            "seed": 42, "noise": .02, "optimizer": "COBYLA",
            "why": ["Start with a shallow circuit to keep simulation costs bounded.",
                    "Compare against an exact cut before interpreting the samples.",
                    "Use the same graph and seed when comparing settings."]}


def depth_sweep(request, max_depth):
    rows = []
    for depth in range(1,max_depth+1):
        run = qaoa(request.model_copy(update={"depth":depth}))
        rows.append({"depth":depth,"optimal":run["optimal"],"expected":run["expected"],
                     "sample_mean":run["ideal"]["mean"],"noisy_mean":run["noisy"]["mean"],
                     "best":run["ideal"]["score"],"optimal_sample_rate":run["ideal"]["optimal_sample_rate"]})
    return rows
