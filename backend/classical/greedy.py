"""Greedy hill climbing by single-node flips."""



def greedy(scores, nodes):
    bits = 0
    while True:
        neighbor = max((bits ^ (1 << i) for i in range(nodes)), key=scores.__getitem__)
        if scores[neighbor] <= scores[bits]:
            return bits
        bits = neighbor
