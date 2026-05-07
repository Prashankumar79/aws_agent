"""
LLM Providers for ArchLens.

TWO PRIMARY MODELS — neither is a fallback for the other:

  Gemini 2.5 Pro    → vision analysis, OCR corroboration, graph extraction
  Claude 3.5 Sonnet → summarisation, Terraform generation, structured output

If a model is unavailable, raise an exception with a clear message.
Do NOT silently swap one model for the other.
"""

import logging
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_aws import ChatBedrock
from app.config import settings

logger = logging.getLogger(__name__)


# ── GEMINI 2.5 PRO ────────────────────────────────────────────────────────────
# Responsibility: Everything visual — reading the diagram, understanding
# spatial layout, identifying services, extracting connections.
# ─────────────────────────────────────────────────────────────────────────────

def get_gemini_vision() -> ChatGoogleGenerativeAI:
    """
    Gemini 2.5 Pro for image analysis.
    Used by: VisionAgent, GraphBuilderAgent (visual corroboration).
    """
    return ChatGoogleGenerativeAI(
        model=settings.gemini_vision_model,         # gemini-2.5-pro-preview-06-05
        google_api_key=settings.gemini_api_key,
        temperature=0.1,        # Low — we want precise extraction, not creativity
        max_output_tokens=8192,
        convert_system_message_to_human=True,
    )


def get_gemini_text() -> ChatGoogleGenerativeAI:
    """
    Gemini 2.5 Pro for text tasks that need diagram context.
    Used by: QuestionAgent (questions are grounded in what Gemini saw).
    NOTE: Summarisation and IaC use Claude, NOT this function.
    """
    return ChatGoogleGenerativeAI(
        model=settings.gemini_text_model,           # gemini-2.5-pro-preview-06-05
        google_api_key=settings.gemini_api_key,
        temperature=0.2,
        max_output_tokens=8192,
        convert_system_message_to_human=True,
    )


# ── CLAUDE 3.5 SONNET ON BEDROCK ─────────────────────────────────────────────
# Responsibility: Everything textual — summarising the architecture in
# precise language, generating valid Terraform HCL, structured JSON output.
# ─────────────────────────────────────────────────────────────────────────────

def get_claude_sonnet() -> ChatBedrock:
    """
    Claude 3.5 Sonnet via AWS Bedrock.
    Used by: SummarisationAgent, IaCAgent.

    Why Claude for Terraform:
    - Best-in-class structured output (valid HCL on first try)
    - Understands Terraform provider versions and module patterns
    - Produces readable, commented code without extra prompting
    """
    return ChatBedrock(
        model_id=settings.aws_bedrock_model,        # claude-3-5-sonnet-20240620-v1:0
        region_name=settings.aws_region,
        model_kwargs={
            "max_tokens":   8192,
            "temperature":  0.1,    # Low — IaC must be deterministic
            "top_p":        0.9,
        },
    )


def get_claude_sonnet_for_iac() -> ChatBedrock:
    """
    Claude 3.5 Sonnet with higher token limit for Terraform generation.
    IaC files can be long — bump max_tokens to avoid truncation.
    """
    return ChatBedrock(
        model_id=settings.aws_bedrock_model,
        region_name=settings.aws_region,
        model_kwargs={
            "max_tokens":   16000,  # Terraform output can be large
            "temperature":  0.05,   # Almost deterministic for code
            "top_p":        0.95,
        },
    )
