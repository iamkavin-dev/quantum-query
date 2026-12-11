# Backend API and simulation methodology

Start FastAPI from `backend` with `.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload`. The interactive schema is at `http://127.0.0.1:8000/docs`. Test with `.venv/bin/python -m unittest discover -s ../tests -v`.

| Route | Behavior |
| --- | --- |
| GET /api/health | Local availability |
| POST /api/quantum/circuit | Up to two qubits, gates, exact amplitudes, and Aer measurement counts |
| POST /api/graphs/generate | Seeded graph generation, up to 12 nodes |
| POST /api/solve/classical | Exact enumeration, greedy, annealing, and random sampling |
| POST /api/solve/qaoa | Small Max-Cut; exact expected objective via Statevector + COBYLA; sample with Aer |
| POST /api/benchmark | Same-graph comparison with timing and optimal sample rate |
| POST /api/simulate/noise | Ideal vs depolarizing gates or symmetric readout errors |
| POST /api/benchmark/sweep | Repeatable depth sweep, up to depth 3 |
| POST /api/landscape | Depth-1 gamma/beta grid using expected cut |
| POST /api/recommend | Rule-based settings suggestions, no paid service |
| POST /api/quantum/vqe | One-qubit variational ground-state example |
| POST /api/solve/qubo | Exact bounded binary quadratic minimization |
| POST /api/solve/application | Exact small QUBOs: coloring, portfolio illustration, TSP, assignment, and conflict-aware scheduling |
| GET /api/experiments | Newest 50 saved run records |
| GET /api/experiments/{id}, /api/experiments/{id}/export | Read or download full run |
| DELETE /api/experiments/{id} | Delete local run |

QAOA requests contain a weighted graph and optional depth (1–3), shots (64–4096), seed, noise rate (0–0.2), and noise model (`depolarizing` or `readout`). Labels are in Qiskit bit order (node 0 is the rightmost bit). Depolarization applies to the transpiled gates; calibrated readout inversion is only available for the independent symmetric readout model. A mitigated mean uses quasiprobabilities and can be outside physical bounds under sampling noise. Comparisons report simulation results, not quantum advantage.

Append `?save=true` to a QAOA request to persist settings and results. SQLite defaults to `backend/experiments.sqlite3`; set `QUANTUM_QUERY_DB` to use a different file. Keep it local; the development API is not authenticated or suitable for public deployment as-is.


To download a saved benchmark as CSV, request `GET /api/experiments/{id}/export?format=csv`. The default JSON export retains the full input and result. The scheduling endpoint accepts `{"problem":"scheduling","slots":2,"availability":[[0],[0,1]],"conflicts":[[0,1]]}` and returns the slot chosen per task or an explicit infeasible result.

The classical runs share a computed score table; the API reports its construction time separately. Their per-method timings exclude that shared preparation, while the ideal QAOA timing includes its optimization and sampling. Do not interpret these as hardware speed comparisons.
