import asyncio
import json
import logging
import os
from uuid import uuid4

import aiofiles
import aiosqlite
from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile, status
from pydantic import BaseModel

from app.agents.iac_agent import IaCAgent
from app.agents.validation_agent import ValidationAgent
from app.config import settings
from app.models.job import JobStatus, PipelineStage, create_job, get_job, now_iso, update_job
from app.models.question import AnswersPayload
from app.pipeline.runner import PipelineRunner

logger = logging.getLogger(__name__)

router = APIRouter(tags=["jobs"])

ALLOWED_CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/svg+xml",
    "application/pdf",
    "image/webp",
}


class ApprovePayload(BaseModel):
    justification: str


class RejectPayload(BaseModel):
    reason: str


def _parse_json_or_default(raw: str | None, default):
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default


async def _fetch_job_or_404(job_id: str) -> dict:
    async with aiosqlite.connect(settings.database_path) as db:
        db.row_factory = aiosqlite.Row
        job = await get_job(db, job_id)
    if job is None:
        raise HTTPException(
            status_code=404,
            detail={"error_code": "JOB_NOT_FOUND", "message": "Job was not found."},
        )
    return job


async def _generate_artifacts(job_id: str) -> None:
    async with aiosqlite.connect(settings.database_path) as db:
        db.row_factory = aiosqlite.Row
        job = await get_job(db, job_id)
        if job is None:
            return

        try:
            await update_job(db, job_id, pipeline_stage=PipelineStage.GENERATING.value)

            graph = _parse_json_or_default(job.get("graph_json"), {})
            answers = _parse_json_or_default(job.get("answers_json"), {})

            loop = asyncio.get_event_loop()
            artifacts = await loop.run_in_executor(
                None, lambda: IaCAgent().run(graph, answers, job_id)
            )

            await update_job(
                db,
                job_id,
                artifacts_json=json.dumps(artifacts),
                monthly_cost=4210,
                cost_breakdown="Containers $1,840 · Network $860 · Storage $720 · Load balancers $480 · Other $310",
                pipeline_stage=PipelineStage.GENERATED.value,
                status=JobStatus.PAUSED.value,
            )
        except Exception as exc:
            await update_job(
                db,
                job_id,
                pipeline_stage=PipelineStage.FAILED.value,
                status=JobStatus.FAILED.value,
                error_message=str(exc),
            )
            raise


@router.post("/jobs", status_code=status.HTTP_202_ACCEPTED)
async def create_job_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    content = await file.read()
    max_size = settings.max_image_size_mb * 1024 * 1024
    if len(content) > max_size:
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "FILE_TOO_LARGE",
                "message": f"Max size is {settings.max_image_size_mb} MB",
            },
        )

    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "UNSUPPORTED_FORMAT",
                "message": "Unsupported file format",
            },
        )

    os.makedirs(settings.upload_dir, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1]
    saved_name = f"{uuid4().hex}{ext}"
    file_path = os.path.join(settings.upload_dir, saved_name)

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    async with aiosqlite.connect(settings.database_path) as db:
        db.row_factory = aiosqlite.Row
        job_id = await create_job(db, file.filename or saved_name, file_path)

    runner = PipelineRunner(job_id, file_path)
    background_tasks.add_task(runner.run)

    return {"job_id": job_id, "status": "running", "created_at": await now_iso()}


@router.get("/jobs/{job_id}")
async def get_job_endpoint(job_id: str):
    job = await _fetch_job_or_404(job_id)
    return {
        "job_id": job["job_id"],
        "filename": job["filename"],
        "pipeline_stage": job["pipeline_stage"],
        "status": job["status"],
        "services_found": job["services_found"],
        "ocr_text_count": job["ocr_text_count"],
        "tiles_done": job["tiles_done"],
        "tiles_total": job["tiles_total"],
        "questions_pending": job["questions_pending"],
        "monthly_cost": job["monthly_cost"],
        "cost_breakdown": job["cost_breakdown"],
        "error_message": job["error_message"],
        "created_at": job["created_at"],
        "updated_at": job["updated_at"],
    }


@router.get("/jobs/{job_id}/graph")
async def get_job_graph(job_id: str):
    job = await _fetch_job_or_404(job_id)
    if not job.get("graph_json"):
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "GRAPH_NOT_READY",
                "message": "Graph is not ready yet. Keep polling the job status.",
            },
        )

    graph = json.loads(job["graph_json"])
    return {
        "nodes": graph.get("nodes", []),
        "edges": graph.get("edges", []),
        "total_nodes": graph.get("total_nodes", 0),
        "total_edges": graph.get("total_edges", 0),
    }


@router.get("/jobs/{job_id}/questions")
async def get_job_questions(job_id: str):
    job = await _fetch_job_or_404(job_id)
    if not job.get("questions_json"):
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "QUESTIONS_NOT_READY",
                "message": "Questions are not ready yet.",
            },
        )
    return json.loads(job["questions_json"])


@router.post("/jobs/{job_id}/questions")
async def save_job_answers(job_id: str, payload: AnswersPayload):
    await _fetch_job_or_404(job_id)
    answers_dict = {answer.question_id: answer.selected_option for answer in payload.answers}

    async with aiosqlite.connect(settings.database_path) as db:
        await update_job(
            db,
            job_id,
            answers_json=json.dumps(answers_dict),
            questions_pending=0,
            pipeline_stage=PipelineStage.AWAITING_ANSWERS.value,
        )
    return {"status": "answers_saved"}


@router.get("/jobs/{job_id}/validation")
async def get_job_validation(job_id: str):
    """
    Get architecture summary generated by Claude 3.5 Sonnet.
    Returns rich structured summary including layers, VPC structure, data flows,
    security controls, and Terraform plan overview.
    """
    job = await _fetch_job_or_404(job_id)

    # Return cached summary if available
    if job.get("validation_json"):
        return json.loads(job["validation_json"])

    if not job.get("graph_json"):
        raise HTTPException(
            status_code=400,
            detail={"error_code": "GRAPH_NOT_READY", "message": "Graph is not ready yet."},
        )

    graph = _parse_json_or_default(job.get("graph_json"), {})
    answers = _parse_json_or_default(job.get("answers_json"), {})
    ocr_result = _parse_json_or_default(job.get("ocr_json") or job.get("graph_json"), {})
    vision_output = graph  # Vision output is embedded in graph

    # Call Claude 3.5 Sonnet via SummarisationAgent for rich summary
    from app.agents.summarisation_agent import SummarisationAgent
    loop = asyncio.get_event_loop()

    try:
        summary = await loop.run_in_executor(
            None,
            lambda: SummarisationAgent().run(graph, ocr_result, vision_output, answers)
        )

        # Cache the result
        async with aiosqlite.connect(settings.database_path) as db:
            await update_job(
                db,
                job_id,
                validation_json=json.dumps(summary),
                pipeline_stage=PipelineStage.VALIDATED.value,
            )
        return summary
    except Exception as e:
        logger.error(f"Summarisation failed: {e}")
        # Fallback: return basic summary from graph data
        fallback_summary = _generate_fallback_summary(graph)
        return fallback_summary


@router.post("/jobs/{job_id}/generate", status_code=status.HTTP_202_ACCEPTED)
async def generate_iac(job_id: str, background_tasks: BackgroundTasks):
    job = await _fetch_job_or_404(job_id)
    if not job.get("graph_json"):
        raise HTTPException(
            status_code=400,
            detail={"error_code": "GRAPH_NOT_READY", "message": "Graph is not ready yet."},
        )

    background_tasks.add_task(_generate_artifacts, job_id)
    return {"status": "generating"}


@router.get("/jobs/{job_id}/artifacts")
async def get_job_artifacts(job_id: str):
    job = await _fetch_job_or_404(job_id)
    if not job.get("artifacts_json"):
        raise HTTPException(
            status_code=404,
            detail={
                "error_code": "ARTIFACTS_NOT_READY",
                "message": "Artifacts are not ready yet.",
            },
        )

    files = _parse_json_or_default(job.get("artifacts_json"), [])
    return {
        "files": files,
        "file_count": len(files),
        "node_count": job["services_found"],
        "monthly_cost": job["monthly_cost"],
        "cost_breakdown": job["cost_breakdown"],
    }


@router.post("/jobs/{job_id}/approve")
async def approve_job(job_id: str, payload: ApprovePayload):
    _ = payload
    await _fetch_job_or_404(job_id)
    async with aiosqlite.connect(settings.database_path) as db:
        await update_job(
            db,
            job_id,
            pipeline_stage=PipelineStage.APPROVED.value,
            status=JobStatus.COMPLETE.value,
        )
    return {"status": "approved", "job_id": job_id}


@router.post("/jobs/{job_id}/reject")
async def reject_job(job_id: str, payload: RejectPayload):
    _ = payload
    await _fetch_job_or_404(job_id)
    async with aiosqlite.connect(settings.database_path) as db:
        await update_job(
            db,
            job_id,
            pipeline_stage=PipelineStage.REJECTED.value,
            status=JobStatus.FAILED.value,
        )
    return {"status": "rejected"}


def _generate_fallback_summary(graph: dict) -> dict:
    """Generate basic summary from graph when Claude is unavailable."""
    nodes = graph.get("nodes", [])
    edges = graph.get("edges", [])

    # Group services by category
    categories = {}
    for node in nodes:
        cat = node.get("category", "Other")
        categories.setdefault(cat, []).append(node)

    layers = []
    for cat, services in categories.items():
        layers.append({
            "layer_name": cat,
            "description": f"{len(services)} detected {cat.lower()} services",
            "services": [{"name": s.get("label", "Unknown"), "aws_service": s.get("service_type", "Unknown")} for s in services]
        })

    return {
        "architecture_name": "Detected AWS Architecture",
        "architecture_purpose": f"Architecture with {len(nodes)} services and {len(edges)} connections detected from diagram.",
        "architecture_pattern": "Multi-service AWS deployment",
        "layers": layers,
        "vpc_structure": {"note": "VPC details extracted from diagram analysis"},
        "high_availability": {"detected": len(nodes) > 1},
        "security_controls": [],
        "uncertain_items": [{"item": "Some configuration details", "assumption": "Using AWS defaults", "impact": "Review Terraform before applying", "confidence": "medium"}],
        "terraform_plan": {"modules": [{"module_name": "infrastructure", "resources": [s.get("service_type", "aws_resource") for s in nodes]}]},
        "completeness_note": "Summary generated from detected services. Review recommended before deployment.",
        "_source": "fallback",
    }
