import json
import os
import tempfile
import zipfile

import aiosqlite
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.config import settings
from app.models.job import get_job

router = APIRouter(tags=["artifacts"])


@router.get("/jobs/{job_id}/artifacts/download")
async def download_artifacts(job_id: str):
    async with aiosqlite.connect(settings.database_path) as db:
        db.row_factory = aiosqlite.Row
        job = await get_job(db, job_id)

    if job is None:
        raise HTTPException(
            status_code=404,
            detail={"error_code": "JOB_NOT_FOUND", "message": "Job was not found."},
        )
    if not job.get("artifacts_json"):
        raise HTTPException(
            status_code=404,
            detail={
                "error_code": "ARTIFACTS_NOT_READY",
                "message": "Artifacts are not ready yet.",
            },
        )

    artifacts = json.loads(job["artifacts_json"])
    fd, temp_zip_path = tempfile.mkstemp(prefix=f"archlens-{job_id}-", suffix=".zip")
    os.close(fd)

    with zipfile.ZipFile(temp_zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for artifact in artifacts:
            zf.writestr(artifact["filename"], artifact["content"])

    return FileResponse(
        path=temp_zip_path,
        media_type="application/zip",
        filename=f"archlens-{job_id}-terraform.zip",
        background=BackgroundTask(lambda: os.path.exists(temp_zip_path) and os.remove(temp_zip_path)),
    )
