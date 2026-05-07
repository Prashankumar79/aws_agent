from contextlib import asynccontextmanager

import aiosqlite

from app.config import settings


async def init_db() -> None:
    async with aiosqlite.connect(settings.database_path) as db:
        await db.executescript(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                job_id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                pipeline_stage TEXT NOT NULL DEFAULT 'UPLOADED',
                status TEXT NOT NULL DEFAULT 'running',
                services_found INTEGER DEFAULT 0,
                ocr_text_count INTEGER DEFAULT 0,
                tiles_done INTEGER DEFAULT 0,
                tiles_total INTEGER DEFAULT 0,
                questions_pending INTEGER DEFAULT 0,
                monthly_cost REAL DEFAULT 0,
                cost_breakdown TEXT DEFAULT '',
                error_message TEXT,
                graph_json TEXT,
                questions_json TEXT,
                answers_json TEXT,
                validation_json TEXT,
                artifacts_json TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS comments (
                comment_id TEXT PRIMARY KEY,
                job_id TEXT NOT NULL,
                author TEXT NOT NULL,
                initials TEXT NOT NULL,
                body TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (job_id) REFERENCES jobs(job_id)
            );
            """
        )
        await db.commit()


@asynccontextmanager
async def get_db():
    db = await aiosqlite.connect(settings.database_path)
    db.row_factory = aiosqlite.Row
    try:
        yield db
    finally:
        await db.close()
