# Quantum Query

Interactive quantum optimization laboratory and virtual research facility for educational practice. The React + TypeScript dashboard runs a browser-based quantum simulation demo. FastAPI powers Aer runs, benchmarking, and optional SQLite history. Browser simulation is available when FastAPI is offline. See the [backend API and methodology](docs/backend.md).

## 3D research facility (feature branch)

Open [the research facility](http://127.0.0.1:5173/#facility) from the dashboard.

- **Overview:** orbit, zoom, pan, reset camera, select any room or find a lab by name.
- **Inspect room:** zoom smoothly into its procedural interior; click the central scientific equipment or **Launch experiment** to open the actual experiment.
- **Walkthrough:** from the lobby or selected room's entrance, use W/A/S/D, drag to look (optional mouse capture), E near a door to open/close it and Esc to return to overview. Walls and doors constrain movement.
- **Floor plan:** accessible 3 × 4 map with the same room order as the 3D building, plus reception.
- Graphics quality and fullscreen controls; live measured FPS. Low quality disables shadows; balanced and high use capped device pixel ratios. No external models, textures or paid rendering services.

The twelve rooms cover qubits, gates, entanglement, circuits, graph editing, classical optimization, QAOA, VQE, noise, hybrid loop, algorithm benchmarking and applications. Foundations use exact complex statevector mathematics, with explicitly simulated measurements. Existing FastAPI integrations are retained. The equipment is a procedural visualization, not physical hardware. The optional quantum teleportation experiment is not included. Backend-only application cases require a running FastAPI server.

See [the development checklist](docs/facility.md) for implementation details, room routing, limitations and verification steps.

## Run locally

Install a Node.js version supported by the project's Vite version. Python is only needed to run the optional backend. Open this repository in VS Code.

**Optional backend** (from the repository root, in a separate terminal):

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Check [the health endpoint](http://127.0.0.1:8000/api/health) for `{"status":"ok"}` or open [the API docs](http://127.0.0.1:8000/docs).

**Frontend** (from the repository root):

```sh
cd frontend
npm ci
test -f .env || cp .env.example .env
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [the dashboard](http://127.0.0.1:5173/) and look for **Browser simulation**. If FastAPI is running and its health check passes, the badge says **FastAPI connected**. The frontend reads its optional API base URL from `frontend/.env`; restart Vite if you change it.

## Verify a change

From the repository root:

```sh
npm --prefix frontend run lint
npm --prefix frontend run build
```

Local environments, installed dependencies, and generated build output are ignored by Git. No paid API or quantum hardware is needed for the local foundation.

## Frontend-only demo

Start just the frontend server above. The lab runs in the browser, including seeded graph generation, exact and heuristic classical comparisons, ideal QAOA, readout-error analysis, energy landscapes, a depth sweep, and a one-qubit VQE example. Graphs and browser saves live in the current browser. On a connected backend, the QAOA screen can optionally save to local SQLite. Import and export are available in the lab. Other application demos use the backend and require it to be running.

```sh
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
```


## Project layout, notebook, and Docker

- [Folder map](docs/structure.md) follows the architecture diagram.
- [Max-Cut experiment notebook](notebooks/maxcut_experiment.ipynb) compares exact and Aer results. Start the backend before running its cells in a Python 3 Jupyter kernel.
- Backend tests: from the repository root, run `(cd backend && .venv/bin/python -m unittest discover -s ../tests -v)`.

With Docker and Compose available, stop any existing local servers on ports 5173 and 8000, or use the manual setup above. From the repository root run:

```sh
docker compose up --build
```

Open the same local frontend and API docs URLs above. Compose starts the frontend and backend, and uses a named volume for SQLite. It intentionally binds both ports to loopback for local development, not public hosting.

### Public demo (Vercel)

The root `vercel.json` deploys the React frontend and the FastAPI/Qiskit
backend as two services at a single origin. Deploy this branch from the
repository root with Vercel CLI. No local database, secrets, or experiment
history are uploaded; public visitors can save experiments in their own
browser. The public API entry point is `backend/public_app.py`.
Free-plan availability and usage limits depend on the hosting account.
