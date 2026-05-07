from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import artifacts, comments, jobs
from app.config import settings
from app.database import init_db


app = FastAPI(title="ArchLens API", version="1.0.0")


def _parse_allowed_origins() -> list[str]:
    origins = [origin.strip() for origin in settings.allowed_origins.split(",") if origin.strip()]
    if origins:
        return origins
    return [settings.cors_origin]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_parse_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs.router, prefix="/api/v1")
app.include_router(comments.router, prefix="/api/v1")
app.include_router(artifacts.router, prefix="/api/v1")


@app.on_event("startup")
async def on_startup() -> None:
    await init_db()


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "version": "1.0.0"}


@app.get("/")
async def root() -> dict[str, str]:
    return {"message": "ArchLens API", "docs": "/docs"}


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    _ = request
    if isinstance(exc.detail, dict):
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"error_code": "HTTP_ERROR", "message": str(exc.detail)},
    )


@app.exception_handler(Exception)
async def global_error_handler(request: Request, exc: Exception):
    _ = request
    return JSONResponse(
        status_code=500,
        content={
            "error_code": "INTERNAL_ERROR",
            "message": "An unexpected error occurred.",
            "detail": str(exc),
        },
    )
