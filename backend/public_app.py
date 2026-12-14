"""Public stateless API entry point; do not expose local/private history."""
import os

# Limit native numerical worker pools before importing Qiskit or SciPy.
os.environ["QUANTUM_QUERY_PUBLIC_DEMO"] = "1"
for name in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS",
             "NUMEXPR_NUM_THREADS", "RAYON_NUM_THREADS"):
    os.environ[name] = "1"

from main import app  # noqa: E402,F401
