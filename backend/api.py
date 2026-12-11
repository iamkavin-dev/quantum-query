"""Quantum Query routes; experiment records are local and opt-in."""
import json
import os
from contextlib import closing
from pathlib import Path
import sqlite3

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from engine import CircuitRun, Graph, GraphRequest, Run, classical, qaoa, random_graph, simulate
from research import (Application, LandscapeRequest, Qubo, VQERequest, landscape, recommend,
                      solve_application, solve_qubo, vqe)

router = APIRouter(prefix="/api")


def connect():
    path = os.environ.get("QUANTUM_QUERY_DB", str(Path(__file__).with_name("experiments.sqlite3")))
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS experiments (
        id INTEGER PRIMARY KEY, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        nodes INTEGER NOT NULL, depth INTEGER NOT NULL, payload TEXT NOT NULL)""")
    return db


@router.post("/quantum/circuit")
def circuit(request: CircuitRun):
    try:
        return simulate(request)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/graphs/generate")
def graph(request: GraphRequest):
    return random_graph(request)


@router.post("/solve/classical")
def solve_classical(request: Run):
    return classical(request.graph, request.seed)


@router.post("/solve/qaoa")
@router.post("/simulate/noise")
@router.post("/benchmark")
def solve_qaoa(request: Run, save: bool = False):
    result = qaoa(request)
    if save:
        with closing(connect()) as db, db:
            cursor = db.execute("INSERT INTO experiments (nodes,depth,payload) VALUES (?,?,?)",
                                (request.graph.nodes, request.depth,
                                 json.dumps({"input": request.model_dump(), "result": result})))
            result["id"] = cursor.lastrowid
    return result


@router.post("/benchmark/sweep")
def sweep(request: Run, max_depth: int = Query(3, ge=1, le=3)):
    rows = []
    for depth in range(1, max_depth + 1):
        run = qaoa(request.model_copy(update={"depth": depth}))
        rows.append({"depth": depth, "optimal": run["optimal"], "expected": run["expected"],
                     "sample_mean": run["ideal"]["mean"], "noisy_mean": run["noisy"]["mean"],
                     "best": run["ideal"]["score"], "optimal_sample_rate": run["ideal"]["optimal_sample_rate"]})
    return rows


@router.get("/experiments")
def list_experiments():
    with closing(connect()) as db:
        return [dict(row) for row in db.execute("SELECT id,created,nodes,depth FROM experiments ORDER BY id DESC LIMIT 50")]


@router.get("/experiments/{entry_id}")
def get_experiment(entry_id: int):
    with closing(connect()) as db:
        row = db.execute("SELECT payload FROM experiments WHERE id=?", (entry_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Experiment not found.")
    return json.loads(row["payload"])


@router.delete("/experiments/{entry_id}", status_code=204)
def delete_experiment(entry_id: int):
    with closing(connect()) as db, db:
        count = db.execute("DELETE FROM experiments WHERE id=?", (entry_id,)).rowcount
    if not count:
        raise HTTPException(404, "Experiment not found.")


@router.post("/landscape")
def energy_landscape(request: LandscapeRequest):
    return landscape(request)


@router.post("/recommend")
def recommended_settings(graph: Graph):
    return recommend(graph)


@router.post("/quantum/vqe")
def run_vqe(request: VQERequest):
    return vqe(request)


@router.post("/solve/qubo")
def run_qubo(request: Qubo):
    return solve_qubo(request)


@router.post("/solve/application")
def run_application(request: Application):
    return solve_application(request)


@router.get("/experiments/{entry_id}/export")
def export_experiment(entry_id: int):
    return Response(json.dumps(get_experiment(entry_id), indent=2), media_type="application/json",
                    headers={"Content-Disposition": f"attachment; filename=experiment-{entry_id}.json"})
