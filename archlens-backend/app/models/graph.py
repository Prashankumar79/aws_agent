from pydantic import BaseModel


class TextRegion(BaseModel):
    text:       str
    confidence: float
    source:     str = "easyocr"   # "easyocr" | "textract"
    bbox:       dict = {}


class OCRResult(BaseModel):
    regions: list[TextRegion]
    total_count: int


class GraphNode(BaseModel):
    node_id: str
    label: str
    service_type: str
    category: str
    availability_zone: str | None = None
    confidence: float
    inferred: bool = False
    tile_id: str | None = None
    configuration: dict = {}


class GraphEdge(BaseModel):
    edge_id: str
    source: str
    target: str
    type: str
    confidence: float


class ArchitectureGraph(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    total_nodes: int
    total_edges: int
    low_confidence_nodes: list[str]
    questions_pending: int
