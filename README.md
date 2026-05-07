# ArchLens - AI-Powered AWS Architecture to Terraform

An AI-powered system that converts AWS architecture diagrams into structured data, validates against AWS best practices, and generates Terraform infrastructure code.

## Project Overview

This system demonstrates an agentic AI pipeline that:
1. **Extracts** architecture diagrams using dual OCR (EasyOCR + AWS Textract) + Gemini 2.5 Pro Vision
2. **Builds** a structured architecture graph with NetworkX
3. **Generates** clarification questions for ambiguous components
4. **Summarizes** the architecture using Claude 3.5 Sonnet (Bedrock)
5. **Validates** against AWS best practices
6. **Generates** Terraform infrastructure code

## Architecture

**Two Primary LLMs:**
- **Gemini 2.5 Pro** → Vision analysis, OCR corroboration, graph extraction, question generation
- **Claude 3.5 Sonnet (Bedrock)** → Summarisation, Terraform generation

## Quick Start

```bash
# Windows - Run both frontend and backend
.\start.bat
# or
.\start.ps1

# Or run components separately

# Backend (requires Python 3.11+)
cd archlens-backend
pip install -r requirements.txt
python run.py

# Frontend (requires Node.js 18+)
cd frontend
npm install
npm run dev
```

## Project Structure

```
.
├── archlens-backend/    # FastAPI Python backend
│   ├── app/
│   │   ├── agents/      # AI agents (OCR, Vision, Graph, Question, Summarisation, IaC)
│   │   ├── api/v1/      # REST API endpoints
│   │   ├── models/      # Pydantic models
│   │   ├── pipeline/    # LangGraph orchestrator
│   │   └── utils/       # LLM providers, helpers
│   ├── storage/         # File storage (uploads, processed, outputs)
│   └── requirements.txt # Python dependencies
├── frontend/            # React + TypeScript + Vite frontend
│   ├── src/
│   │   ├── api/         # API client
│   │   ├── screens/     # UI screens
│   │   └── types/       # TypeScript types
│   └── package.json
└── README.md
```

## Prerequisites

- Python 3.11+
- Node.js 18+
- Google Gemini API key
- AWS credentials (for Bedrock and Textract - optional)

## Configuration

Copy `archlens-backend/.env.example` to `archlens-backend/.env` and configure:

**Required:**
- `GEMINI_API_KEY` - Google Gemini API key

**Optional (for AWS features):**
- `AWS_ACCESS_KEY_ID` - AWS access key
- `AWS_SECRET_ACCESS_KEY` - AWS secret key
- `AWS_DEFAULT_REGION` - AWS region (default: us-east-1)
- `AWS_BEDROCK_MODEL` - Claude model (default: claude-3-5-sonnet-20240620-v1:0)
- `AWS_TEXTRACT_ENABLED` - Enable Textract OCR (default: true)

## Environment Variables

**Backend (.env):**
- `GEMINI_API_KEY` - Required for Gemini LLM
- `GEMINI_VISION_MODEL` - Gemini 2.5 Pro for vision (default: gemini-2.5-pro-preview-06-05)
- `GEMINI_TEXT_MODEL` - Gemini 2.5 Pro for text (default: gemini-2.5-pro-preview-06-05)
- `CORS_ORIGIN` - Frontend URL (default: http://localhost:3000)

**Frontend (.env):**
- `VITE_API_BASE_URL` - Backend URL (default: http://localhost:8000)

## License

MIT
