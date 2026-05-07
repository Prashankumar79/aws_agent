# ArchLens Backend Skill

## Purpose
ArchLens backend accepts an AWS architecture diagram, extracts architecture info with OCR + vision, builds an architecture graph, asks clarification questions, validates design, and generates Terraform files for human review. It never deploys infrastructure automatically.

## Tech Stack
- FastAPI + BackgroundTasks
- SQLite (aiosqlite)
- Pydantic v2
- EasyOCR
- Gemini via `google-generativeai`
- Jinja2 templates for Terraform generation

## Source Structure (Codebase Map)

```text
archlens-backend/
|-- app/
|   |-- __init__.py
|   |-- main.py                     # FastAPI app, CORS, startup DB init, global error handlers
|   |-- config.py                   # pydantic-settings singleton: `settings`
|   |-- database.py                 # init_db(), get_db()
|   |
|   |-- api/
|   |   |-- __init__.py
|   |   `-- v1/
|   |       |-- __init__.py
|   |       |-- jobs.py             # all job lifecycle endpoints
|   |       |-- comments.py         # comments endpoints
|   |       `-- artifacts.py        # zip download endpoint
|   |
|   |-- agents/
|   |   |-- __init__.py
|   |   |-- supervisor.py           # placeholder
|   |   |-- ocr_agent.py            # EasyOCR tile text extraction
|   |   |-- vision_agent.py         # LLM tile analysis + dedupe
|   |   |-- graph_agent.py          # graph build + confidence scoring
|   |   |-- question_agent.py       # builtin + LLM follow-up questions
|   |   |-- validation_agent.py     # pure Python rule engine
|   |   `-- iac_agent.py            # Jinja2 render Terraform files
|   |
|   |-- models/
|   |   |-- __init__.py
|   |   |-- job.py                  # enums + job CRUD helpers
|   |   |-- graph.py                # OCR/graph Pydantic models
|   |   |-- question.py             # question payload models
|   |   |-- validation.py           # validation report models
|   |   `-- terraform.py            # artifacts response models
|   |
|   |-- pipeline/
|   |   |-- __init__.py
|   |   |-- image_processor.py      # normalize + tile image
|   |   `-- runner.py               # pipeline orchestration
|   |
|   |-- templates/
|   |   `-- terraform/
|   |       |-- variables.tf.j2
|   |       |-- vpc.tf.j2
|   |       |-- security.tf.j2
|   |       |-- iam.tf.j2
|   |       |-- alb.tf.j2
|   |       |-- ecs.tf.j2
|   |       |-- storage.tf.j2
|   |       |-- dns.tf.j2
|   |       `-- monitoring.tf.j2
|   |
|   `-- utils/
|       |-- __init__.py
|       |-- llm_gateway.py          # Gemini call wrapper + rate limit + JSON repair
|       |-- json_repair_helper.py   # placeholder
|       |-- json_repair.py          # helper utility copy
|       `-- cost_estimator.py       # placeholder
|
|-- storage/
|   |-- uploads/                    # raw uploaded files
|   |-- processed/                  # tiled images per job
|   |-- outputs/                    # generated Terraform output per job
|   `-- test-it/                    # local integration test artifacts
|
|-- .env
|-- .env.example
|-- .gitignore
|-- requirements.txt
|-- run.py                          # local app launcher
|-- scaffold.py
`-- SKILL.md
```

## Runtime Data Model (SQLite)
### `jobs` table
Tracks full workflow state:
- identity: `job_id`, `filename`, `file_path`
- stage/status: `pipeline_stage`, `status`
- metrics: `services_found`, `ocr_text_count`, `tiles_done`, `tiles_total`, `questions_pending`
- artifacts/cost: `monthly_cost`, `cost_breakdown`, `artifacts_json`
- pipeline payloads: `graph_json`, `questions_json`, `answers_json`, `validation_json`
- failure + timestamps: `error_message`, `created_at`, `updated_at`

### `comments` table
Stores user comments keyed by `job_id`.

## End-to-End Pipeline Flow
1. Upload file -> create job -> start `PipelineRunner` in FastAPI `BackgroundTasks`.
2. `PipelineRunner` stages:
   - PREPROCESSING: tile image
   - OCR_RUNNING: OCRAgent
   - VISION_RUNNING: VisionAgent
   - GRAPH_BUILDING: GraphBuilderAgent + QuestionAgent
   - GRAPH_BUILT + `status=paused`: store graph/questions and wait for human answers
3. User submits answers.
4. Validation endpoint runs `ValidationAgent` (or returns cached validation).
5. Generate endpoint runs `IaCAgent` in background:
   - GENERATING -> GENERATED + `status=paused`
   - stores `artifacts_json` and cost fields
6. User approves/rejects.

## API Surface (v1)
Base prefix: `/api/v1`

### Jobs
- `POST /jobs`
- `GET /jobs/{job_id}`
- `GET /jobs/{job_id}/graph`
- `GET /jobs/{job_id}/questions`
- `POST /jobs/{job_id}/questions`
- `GET /jobs/{job_id}/validation`
- `POST /jobs/{job_id}/generate`
- `GET /jobs/{job_id}/artifacts`
- `POST /jobs/{job_id}/approve`
- `POST /jobs/{job_id}/reject`

### Comments
- `GET /jobs/{job_id}/comments`
- `POST /jobs/{job_id}/comments`

### Artifact Download
- `GET /jobs/{job_id}/artifacts/download`

## Error Contract
- `HTTPException` is returned as dict body with `error_code` and `message`.
- Global handler returns:
  - `error_code: INTERNAL_ERROR`
  - `message`
  - `detail`

## CORS
Configured in `app/main.py`:
- `allow_origins=[settings.cors_origin]` (default `http://localhost:3000`)
- `allow_credentials=True`
- `allow_methods=["*"]`
- `allow_headers=["*"]`

## Key Entry Points for Future LLM Edits
- API behavior: `app/api/v1/jobs.py`
- Orchestration/stages: `app/pipeline/runner.py`
- Agent logic: `app/agents/*.py`
- Terraform output behavior: `app/templates/terraform/*.j2`
- Shared config: `app/config.py`
- DB schema: `app/database.py`

## Local Run
```bash
python run.py
```
Docs:
- `http://localhost:8000/docs`
- Health: `http://localhost:8000/health`
