from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings

# Locate the .env in the project root (two levels above this file)
_ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    gemini_api_key: str
    upload_dir: str = "storage/uploads"
    processed_dir: str = "storage/processed"
    output_dir: str = "storage/outputs"
    database_path: str = "archlens.db"
    max_image_size_mb: int = 50
    tile_size: int = 1024
    tile_overlap: int = 128
    gemini_model: str = "gemini-1.5-flash"
    gemini_rpm_limit: int = 15
    confidence_threshold_low: float = 0.65
    confidence_threshold_high: float = 0.85
    cors_origin: str = "http://localhost:3000"

    # AWS Bedrock
    aws_region: str = Field(default="us-east-1", alias="AWS_DEFAULT_REGION", validation_alias="AWS_DEFAULT_REGION")
    aws_bedrock_model: str = "anthropic.claude-3-5-sonnet-20240620-v1:0"
    aws_textract_enabled: bool = True

    # CORS
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Gemini 2.5 Pro
    gemini_vision_model: str = "gemini-2.5-pro-preview-06-05"
    gemini_text_model: str = "gemini-2.5-pro-preview-06-05"

    # LangChain
    langchain_verbose: bool = False

    class Config:
        env_file = str(_ENV_FILE)
        populate_by_name = True
        extra = "ignore"


settings = Settings()
