from datetime import datetime, timezone
from enum import Enum
from uuid import uuid4

import aiosqlite


class PipelineStage(str, Enum):
    UPLOADED = "UPLOADED"
    PREPROCESSING = "PREPROCESSING"
    OCR_RUNNING = "OCR_RUNNING"
    VISION_RUNNING = "VISION_RUNNING"
    GRAPH_BUILDING = "GRAPH_BUILDING"
    GRAPH_BUILT = "GRAPH_BUILT"
    AWAITING_ANSWERS = "AWAITING_ANSWERS"
    VALIDATING = "VALIDATING"
    VALIDATED = "VALIDATED"
    GENERATING = "GENERATING"
    GENERATED = "GENERATED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    FAILED = "FAILED"


class JobStatus(str, Enum):
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETE = "complete"
    FAILED = "failed"


async def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def create_job(db: aiosqlite.Connection, filename: str, file_path: str) -> str:
    job_id = uuid4().hex[:8]
    timestamp = await now_iso()
    await db.execute(
        """
        INSERT INTO jobs (
            job_id,
            filename,
            file_path,
            pipeline_stage,
            status,
            created_at,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            job_id,
            filename,
            file_path,
            PipelineStage.UPLOADED.value,
            JobStatus.RUNNING.value,
            timestamp,
            timestamp,
        ),
    )
    await db.commit()
    return job_id


async def update_job(db: aiosqlite.Connection, job_id: str, **kwargs) -> None:
    updates = dict(kwargs)
    updates["updated_at"] = await now_iso()

    set_clause = ", ".join([f"{key} = ?" for key in updates.keys()])
    values = list(updates.values())
    values.append(job_id)

    query = f"UPDATE jobs SET {set_clause} WHERE job_id = ?"
    await db.execute(query, values)
    await db.commit()


async def get_job(db: aiosqlite.Connection, job_id: str) -> dict | None:
    cursor = await db.execute("SELECT * FROM jobs WHERE job_id = ?", (job_id,))
    row = await cursor.fetchone()
    await cursor.close()

    if row is None:
        return None

    return dict(row)
