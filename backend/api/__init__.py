
"""FastAPI routes with stable URLs."""
import os
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from applications.maxcut import Graph, GraphRequest, random_graph
from applications.problems import Application, solve_application
from applications.qubo import Qubo, solve_qubo
from classical.optimizer import classical
from database import repository
from quantum.circuits import CircuitRun, simulate
from quantum.qaoa import Run, qaoa
from quantum.hybrid import HybridEvaluation, evaluate_hybrid
from quantum.noise import NoiseStudyRequest, noise_study
from quantum.vqe import VQERequest, vqe
from research.benchmark import depth_sweep, recommend
from research.landscape import LandscapeRequest, landscape
from research.reports import json_report, csv_report

router=APIRouter(prefix="/api")


def require_private_history():
    if os.getenv("QUANTUM_QUERY_PUBLIC_DEMO") == "1":
        raise HTTPException(403, "Server history is disabled in the public demo; save in your browser instead.")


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
    if save:
        require_private_history()
    result = qaoa(request)
    if save:
        result["id"] = repository.save(request.graph.nodes,request.depth,
                                       {"input":request.model_dump(),"result":result})
    return result


@router.post("/benchmark/sweep")
def sweep(request: Run, max_depth: int = Query(3, ge=1, le=3)):
    return depth_sweep(request,max_depth)


@router.get("/experiments")
def list_experiments():
    require_private_history()
    return repository.list_recent()


@router.get("/experiments/{entry_id}")
def get_experiment(entry_id: int):
    require_private_history()
    payload=repository.get(entry_id)
    if payload is None:
        raise HTTPException(404,"Experiment not found.")
    return payload


@router.delete("/experiments/{entry_id}",status_code=204)
def delete_experiment(entry_id: int):
    require_private_history()
    if not repository.delete(entry_id):
        raise HTTPException(404,"Experiment not found.")


@router.post("/hybrid/evaluate")
def hybrid_evaluate(request: HybridEvaluation):
    return evaluate_hybrid(request)


@router.post("/noise-study")
def run_noise_study(request: NoiseStudyRequest):
    return noise_study(request)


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
def export_experiment(entry_id: int, format: str = Query("json",pattern="^(json|csv)$")):
    payload=get_experiment(entry_id)
    content,media=(csv_report(payload),"text/csv") if format=="csv" else (json_report(payload),"application/json")
    return Response(content,media_type=media,headers={"Content-Disposition":f"attachment; filename=experiment-{entry_id}.{format}"})
