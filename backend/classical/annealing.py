"""A seeded simulated-annealing baseline."""
from math import exp



def anneal(scores, nodes, temperature, rng):
    bits = best = rng.randrange(len(scores))
    for i in range(300):
        nxt = bits ^ (1 << rng.randrange(nodes))
        delta = scores[nxt] - scores[bits]
        if delta >= 0 or rng.random() < exp(delta / (temperature * .985**i)):
            bits = nxt
        if scores[bits] > scores[best]:
            best = bits
    return best
