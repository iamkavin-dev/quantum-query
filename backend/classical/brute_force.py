"""Bounded exhaustive Max-Cut solver."""



def brute_force(scores):
    return max(range(len(scores)), key=scores.__getitem__)
