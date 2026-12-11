
"""One-qubit variational eigensolver and exact comparator."""
from math import cos, sin, pi, sqrt
import numpy as np
from pydantic import BaseModel, Field, FiniteFloat
from scipy.optimize import minimize_scalar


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
