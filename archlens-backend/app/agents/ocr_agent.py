"""
OCR Agent — Dual OCR: EasyOCR + AWS Textract

Both engines run on every tile. Results are merged and deduplicated
by position. The merged output is richer than either engine alone:

  EasyOCR    → strong on dense diagrams, tilted text, icons with labels
  Textract   → strong on clean printed text, tables, structured labels

Confidence threshold: 0.4 (discard low-confidence detections from either)
Deduplication: bounding-box overlap IoU > 0.5 → keep higher confidence
"""

import asyncio
import logging
import boto3
from app.config import settings
from app.models.graph import OCRResult, TextRegion

logger = logging.getLogger(__name__)


class OCRAgent:

    CONFIDENCE_THRESHOLD = 0.4
    DEDUP_IOU_THRESHOLD  = 0.5

    def __init__(self):
        # EasyOCR — lazy-loaded to avoid slow import at startup
        self._easyocr_reader = None

        # Textract client — only created if enabled in settings
        self._textract = None
        if settings.aws_textract_enabled:
            self._textract = boto3.client(
                "textract", region_name=settings.aws_region
            )

    def _get_easyocr(self):
        if self._easyocr_reader is None:
            import easyocr
            self._easyocr_reader = easyocr.Reader(
                ["en"], gpu=False, verbose=False
            )
        return self._easyocr_reader

    def run(self, tiles: list) -> OCRResult:
        """
        Run both OCR engines on all tiles and merge results.
        Returns a single OCRResult with deduplicated TextRegions.
        """
        all_regions: list[TextRegion] = []

        for tile_path in tiles:
            easyocr_regions  = self._run_easyocr(tile_path)
            textract_regions = self._run_textract(tile_path) if self._textract else []
            merged = self._merge_regions(easyocr_regions, textract_regions)
            all_regions.extend(merged)

        return OCRResult(regions=all_regions, total_count=len(all_regions))

    def _run_easyocr(self, image_path: str) -> list[TextRegion]:
        try:
            reader  = self._get_easyocr()
            results = reader.readtext(image_path)
            regions = []
            for bbox, text, conf in results:
                if conf < self.CONFIDENCE_THRESHOLD:
                    continue
                regions.append(TextRegion(
                    text=text.strip(),
                    confidence=round(conf, 3),
                    source="easyocr",
                    bbox=self._normalise_bbox(bbox),
                ))
            return regions
        except Exception as e:
            logger.warning(f"EasyOCR failed on {image_path}: {e}")
            return []

    def _run_textract(self, image_path: str) -> list[TextRegion]:
        try:
            with open(image_path, "rb") as f:
                image_bytes = f.read()

            response = self._textract.detect_document_text(
                Document={"Bytes": image_bytes}
            )
            regions = []
            for block in response.get("Blocks", []):
                if block["BlockType"] != "WORD":
                    continue
                conf = block.get("Confidence", 0) / 100.0
                if conf < self.CONFIDENCE_THRESHOLD:
                    continue
                bbox_raw = block.get("Geometry", {}).get("BoundingBox", {})
                regions.append(TextRegion(
                    text=block.get("Text", "").strip(),
                    confidence=round(conf, 3),
                    source="textract",
                    bbox={
                        "x": bbox_raw.get("Left", 0),
                        "y": bbox_raw.get("Top",  0),
                        "w": bbox_raw.get("Width", 0),
                        "h": bbox_raw.get("Height", 0),
                    },
                ))
            return regions
        except Exception as e:
            logger.warning(f"Textract failed on {image_path}: {e}")
            return []

    def _merge_regions(
        self,
        easyocr_regions:  list[TextRegion],
        textract_regions: list[TextRegion],
    ) -> list[TextRegion]:
        """
        Merge two lists of TextRegions. Deduplicate by bounding-box IoU.
        When two detections overlap significantly, keep the higher-confidence one.
        Regions that don't overlap with anything from the other engine are kept as-is.
        """
        merged = list(easyocr_regions)
        for tr in textract_regions:
            is_duplicate = False
            for i, er in enumerate(merged):
                if self._iou(er.bbox, tr.bbox) > self.DEDUP_IOU_THRESHOLD:
                    # Keep whichever has higher confidence
                    if tr.confidence > er.confidence:
                        merged[i] = tr
                    is_duplicate = True
                    break
            if not is_duplicate:
                merged.append(tr)
        return merged

    @staticmethod
    def _iou(a: dict, b: dict) -> float:
        """Compute Intersection over Union for two bounding boxes."""
        ax1, ay1 = a.get("x", 0), a.get("y", 0)
        ax2, ay2 = ax1 + a.get("w", 0), ay1 + a.get("h", 0)
        bx1, by1 = b.get("x", 0), b.get("y", 0)
        bx2, by2 = bx1 + b.get("w", 0), by1 + b.get("h", 0)

        inter_w = max(0, min(ax2, bx2) - max(ax1, bx1))
        inter_h = max(0, min(ay2, by2) - max(ay1, by1))
        inter   = inter_w * inter_h
        union   = (ax2-ax1)*(ay2-ay1) + (bx2-bx1)*(by2-by1) - inter
        return inter / union if union > 0 else 0.0

    @staticmethod
    def _normalise_bbox(bbox) -> dict:
        """Convert EasyOCR's [[x,y],[x,y],[x,y],[x,y]] to {x,y,w,h}."""
        xs = [p[0] for p in bbox]
        ys = [p[1] for p in bbox]
        x, y = min(xs), min(ys)
        return {"x": x, "y": y, "w": max(xs)-x, "h": max(ys)-y}
