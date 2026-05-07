from uuid import uuid4

import aiosqlite
from fastapi import APIRouter
from pydantic import BaseModel

from app.config import settings
from app.models.job import now_iso

router = APIRouter(tags=["comments"])


class CommentPayload(BaseModel):
    body: str


@router.get("/jobs/{job_id}/comments")
async def get_comments(job_id: str):
    async with aiosqlite.connect(settings.database_path) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            """
            SELECT comment_id, job_id, author, initials, body, timestamp
            FROM comments
            WHERE job_id = ?
            ORDER BY timestamp ASC
            """,
            (job_id,),
        )
        rows = await cursor.fetchall()
        await cursor.close()

    return {"comments": [dict(row) for row in rows]}


@router.post("/jobs/{job_id}/comments")
async def post_comment(job_id: str, payload: CommentPayload):
    if not payload.body.strip():
        return {"status": "empty"}

    async with aiosqlite.connect(settings.database_path) as db:
        await db.execute(
            """
            INSERT INTO comments (comment_id, job_id, author, initials, body, timestamp)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid4())[:8],
                job_id,
                "Prashant K.",
                "PK",
                payload.body.strip(),
                await now_iso(),
            ),
        )
        await db.commit()

    return {"status": "posted"}
