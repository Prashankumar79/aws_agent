import json
import uuid

import networkx as nx

from app.config import settings
from app.models.graph import ArchitectureGraph, GraphEdge, GraphNode, OCRResult


class GraphBuilderAgent:
    def run(self, vision_output: dict, ocr_result: OCRResult) -> dict:
        _ = json
        graph_nx = nx.DiGraph()
        ocr_texts = {region.text.lower() for region in ocr_result.regions}

        nodes: list[dict] = []
        edges: list[dict] = []

        for svc in vision_output.get("services", []):
            label = str(svc.get("label", "")).strip()
            if not label:
                continue

            node_id = str(uuid.uuid4())[:8]
            confidence = self._compute_confidence(svc, ocr_texts)
            node_model = GraphNode(
                node_id=node_id,
                label=label,
                service_type=str(svc.get("service_type", "Other")),
                category=str(svc.get("category", "Compute")),
                availability_zone=svc.get("availability_zone"),
                confidence=confidence,
                inferred=bool(svc.get("inferred", False)),
                tile_id=svc.get("tile_id"),
                configuration=dict(svc.get("configuration", {})),
            )
            node = node_model.model_dump()
            graph_nx.add_node(node_id, **node)
            nodes.append(node)

        label_map = {node["label"].lower(): node["node_id"] for node in nodes}

        for conn in vision_output.get("connections", []):
            source_label = str(conn.get("from_label", "")).lower().strip()
            target_label = str(conn.get("to_label", "")).lower().strip()
            source = label_map.get(source_label)
            target = label_map.get(target_label)

            if source and target:
                edge_model = GraphEdge(
                    edge_id=str(uuid.uuid4())[:8],
                    source=source,
                    target=target,
                    type=str(conn.get("connection_type", "CONNECTS_TO")),
                    confidence=float(conn.get("confidence", 0.7)),
                )
                edge = edge_model.model_dump()
                graph_nx.add_edge(source, target, **edge)
                edges.append(edge)

        low_confidence_nodes = [
            node["node_id"]
            for node in nodes
            if node["confidence"] < settings.confidence_threshold_low
        ]

        base_graph = ArchitectureGraph(
            nodes=[GraphNode(**node) for node in nodes],
            edges=[GraphEdge(**edge) for edge in edges],
            total_nodes=len(nodes),
            total_edges=len(edges),
            low_confidence_nodes=low_confidence_nodes,
            questions_pending=len(low_confidence_nodes),
        ).model_dump()
        base_graph["graph_nx"] = nx.node_link_data(graph_nx)

        return base_graph

    def _compute_confidence(self, svc: dict, ocr_texts: set) -> float:
        llm_conf = svc.get("confidence", 0.7)
        label_lower = svc["label"].lower()
        ocr_match = any(label_lower in txt or txt in label_lower for txt in ocr_texts)
        ocr_score = 0.95 if ocr_match else 0.5
        composite = (llm_conf * 0.6) + (ocr_score * 0.4)
        return round(composite, 3)
