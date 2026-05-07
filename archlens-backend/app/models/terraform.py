from pydantic import BaseModel


class TerraformFile(BaseModel):
    filename: str
    content: str


class ArtifactsResponse(BaseModel):
    files: list[TerraformFile]
    file_count: int
    node_count: int
    monthly_cost: float
    cost_breakdown: str
