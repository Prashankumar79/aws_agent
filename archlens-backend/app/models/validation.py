from pydantic import BaseModel


class ValidationFinding(BaseModel):
    finding_id: str
    severity: str
    title: str
    description: str


class ValidationReport(BaseModel):
    critical_count: int
    high_count: int
    medium_count: int
    passed_count: int
    findings: list[ValidationFinding]
