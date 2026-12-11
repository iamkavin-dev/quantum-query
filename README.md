# Quantum Query

Interactive quantum optimization laboratory for the Quantum Learn-a-thon. The React + TypeScript dashboard runs a browser-based quantum simulation demo. The FastAPI foundation is optional for this demo.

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

Open [the dashboard](http://127.0.0.1:5173/) and look for **Browser simulation**. If FastAPI is running and its health check passes, the badge says **API online · local simulation**. The frontend reads its optional API base URL from `frontend/.env`; restart Vite if you change it.

## Verify a change

From the repository root:

```sh
npm --prefix frontend run lint
npm --prefix frontend run build
```

Local environments, installed dependencies, and generated build output are ignored by Git. No paid API or quantum hardware is needed for the local foundation.

## Frontend-only demo

Start just the frontend server above. The lab runs in the browser, including seeded graph generation, exact and heuristic classical comparisons, ideal QAOA, readout-error analysis, energy landscapes, a depth sweep, and a one-qubit VQE example. Graphs and opted-in run history are stored in your current browser, not synced to GitHub or the API. Import and export are available in the lab. Application examples beyond Max-Cut are labeled as concepts, not implemented solvers.

```sh
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
```
