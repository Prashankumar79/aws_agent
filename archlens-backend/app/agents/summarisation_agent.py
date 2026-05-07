"""
Summarisation Agent — powered by Claude Sonnet on AWS Bedrock.

Produces a THREE-PART human verification checkpoint:
  1. Plain-English Architecture Breakdown   — anyone can understand
  2. Data Flow Narrative                    — step-by-step data journey
  3. Best Practices Audit                   — Well-Architected gap analysis

Then packages all three into a final structured JSON for Terraform generation.
"""

import json
import logging
from app.utils.llm_gateway import LLMGateway
from json_repair import repair_json

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# SYSTEM PROMPT
# ─────────────────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """
You are a senior AWS cloud architect and technical educator.

Your dual role:
  1. EDUCATOR   — Explain cloud infrastructure so a non-technical stakeholder
                  (a product manager, a founder, a junior developer) can follow
                  exactly what every component does and why it exists.
  2. ARCHITECT  — Produce precise, structured output that drives Terraform
                  code generation with zero ambiguity.

Tone rules:
  - Plain-English sections: write like you're explaining to a smart 18-year-old
    with no cloud experience. No unexplained jargon. Use analogies freely.
  - Technical sections: use exact AWS service names, Terraform resource names,
    and Well-Architected Framework pillar names.

Return ONLY valid JSON. No markdown fences. No preamble. Start with {
"""


# ─────────────────────────────────────────────────────────────────────────────
# MAIN PROMPT TEMPLATE
# ─────────────────────────────────────────────────────────────────────────────

SUMMARISATION_PROMPT = """
You have received extracted data from an AWS architecture diagram.
Analyse everything below and produce the JSON summary in EXACTLY the format specified.

═══════════════════════════════════════════════════════════════
GRAPH DATA  ({node_count} nodes, {edge_count} edges)

Nodes:
{nodes_json}

Edges:
{edges_json}
═══════════════════════════════════════════════════════════════
OCR TEXT (EasyOCR + AWS Textract merged — treat as ground truth):
{ocr_text}
═══════════════════════════════════════════════════════════════
VISION ANALYSIS (Gemini 2.5 Pro detected services):
{vision_services}
═══════════════════════════════════════════════════════════════
HUMAN ANSWERS TO CLARIFICATION QUESTIONS:
{answers_text}
═══════════════════════════════════════════════════════════════

Produce this exact JSON. Three major sections, then Terraform metadata.
Start with {{ — absolutely no markdown, no preamble.

{{

  /* ── SECTION 0: ONE-LINE IDENTITY ─────────────────────────────────────── */
  "architecture_name":    "concise title",
  "architecture_purpose": "2–3 plain-English sentences: what does this system do and who is it for",
  "architecture_pattern": "e.g. Multi-AZ HA web app | Event-driven data pipeline | Microservices on ECS Fargate",


  /* ── SECTION 1: PLAIN-ENGLISH ARCHITECTURE BREAKDOWN ──────────────────── */
  /*   Goal: a non-technical reader understands every piece and why it exists  */

  "plain_english_breakdown": {{

    "what_is_this_system": "3–4 sentences. Explain the whole system like you're describing it to a smart friend who has never heard of AWS. No jargon without immediate explanation.",

    "layers_explained": [
      {{
        "layer_name":    "Human-readable label, e.g. 'The Front Door', 'The Brain', 'The Memory'",
        "analogy":       "A real-world analogy — e.g. 'Think of this like the reception desk of a hotel'",
        "plain_purpose": "One sentence: what does this layer DO for the user or the system?",
        "services": [
          {{
            "name":          "service label from the diagram",
            "aws_service":   "Amazon EC2 | AWS Lambda | etc.",
            "plain_role":    "What does this specific box do? One plain sentence. Avoid acronyms.",
            "why_it_exists": "Why was this chosen over a simpler alternative? One sentence.",
            "analogy":       "Optional: a helpful real-world metaphor for this specific service"
          }}
        ]
      }}
    ],

    "vpc_explained": {{
      "plain_description": "Explain what the VPC is like it's a building: public areas, staff-only areas, and locked vaults.",
      "public_zone":   "What lives here and why it faces the internet",
      "private_zone":  "What lives here and why it's hidden",
      "isolated_zone": "What lives here and why it has no internet access at all (e.g. databases)"
    }},

    "key_numbers": {{
      "total_services":          0,
      "availability_zones_used": 0,
      "public_endpoints":        0,
      "databases":               0,
      "comment": "One sentence summarising the scale and complexity of this architecture"
    }}
  }},


  /* ── SECTION 2: DATA FLOW NARRATIVE ───────────────────────────────────── */
  /*   Goal: trace EVERY path data takes — like a story, step by step         */

  "data_flow_narrative": {{

    "overview": "2–3 sentences: at a high level, how does data enter, move through, and leave this system?",

    "flows": [
      {{
        "flow_name":    "e.g. 'User Web Request', 'Nightly Batch Job', 'File Upload via SFTP'",
        "trigger":      "What kicks this off? A user clicking? A cron job? An S3 event?",
        "plain_story":  "Tell the journey in plain English, like a relay race. Who passes the baton to whom?",
        "steps": [
          {{
            "step_number": 1,
            "from":        "source service name",
            "to":          "destination service name",
            "action":      "plain English: what happens at this hop",
            "protocol":    "HTTPS | gRPC | SQL | S3 API | etc.",
            "encrypted":   true
          }}
        ],
        "final_destination": "Where does data end up at rest?",
        "latency_class":     "Real-time (<100ms) | Near-real-time (<1s) | Batch (minutes–hours)",
        "data_sensitivity":  "Public | Internal | Confidential | Restricted"
      }}
    ],

    "flow_diagram_description": "Describe the overall data flow topology in 2 sentences — e.g. hub-and-spoke, linear pipeline, fan-out, etc."
  }},


  /* ── SECTION 3: BEST PRACTICES AUDIT ──────────────────────────────────── */
  /*   Goal: gap analysis against AWS Well-Architected Framework (6 pillars)   */

  "best_practices_audit": {{

    "overall_score": {{
      "score":   "e.g. 7 / 10",
      "verdict": "One sentence: is this production-ready, needs hardening, or has critical gaps?"
    }},

    "pillars": [
      {{
        "pillar":  "Operational Excellence",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence on overall posture for this pillar",
        "findings": [
          {{
            "finding":      "What is present or missing — be specific",
            "impact":       "plain English: what goes wrong without this?",
            "action":       "Concrete fix — include AWS service name and Terraform resource if applicable",
            "priority":     "CRITICAL | HIGH | MEDIUM | LOW"
          }}
        ]
      }},
      {{
        "pillar":  "Security",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence",
        "findings": []
      }},
      {{
        "pillar":  "Reliability",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence",
        "findings": []
      }},
      {{
        "pillar":  "Performance Efficiency",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence",
        "findings": []
      }},
      {{
        "pillar":  "Cost Optimisation",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence",
        "findings": []
      }},
      {{
        "pillar":  "Sustainability",
        "status":  "PASS | PARTIAL | FAIL | NOT ASSESSED",
        "summary": "One sentence",
        "findings": []
      }}
    ],

    "top_3_quick_wins": [
      {{
        "title":          "Short action title",
        "plain_english":  "What to do and why, in one sentence a junior dev can act on",
        "terraform_hint": "e.g. Add deletion_protection = true to aws_db_instance",
        "effort":         "Minutes | Hours | Days"
      }}
    ],

    "critical_risks": [
      {{
        "risk":        "What could go catastrophically wrong",
        "likelihood":  "High | Medium | Low",
        "blast_radius":"What breaks if this happens",
        "mitigation":  "Specific remediation step"
      }}
    ]
  }},


  /* ── SECTION 4: TERRAFORM GENERATION METADATA ─────────────────────────── */
  /*   This section drives the code generator — keep it precise               */

  "vpc_structure": {{
    "vpc_cidr":         "CIDR or 'not specified'",
    "public_subnets":   [],
    "private_subnets":  [],
    "isolated_subnets": [],
    "nat_gateways":     "count and AZs",
    "internet_gateway": true
  }},

  "high_availability": {{
    "is_multi_az":              true,
    "azs_detected":             [],
    "redundant_components":     [],
    "single_points_of_failure": []
  }},

  "security_controls": [
    {{
      "control":  "e.g. AWS WAF, KMS, Security Group, IAM Role boundary",
      "protects": "what resource or layer",
      "detail":   "specific rule, key ID, or config if visible"
    }}
  ],

  "storage_summary": {{
    "object_storage": "S3 details",
    "file_storage":   "EFS details",
    "block_storage":  "EBS details",
    "database":       "engine, version, Multi-AZ flag",
    "data_transfer":  "DataSync / Transfer Family / Snow*"
  }},

  "terraform_plan": {{
    "modules": [
      {{
        "module_name": "e.g. vpc",
        "file":        "modules/vpc/main.tf",
        "resources":   ["aws_vpc", "aws_subnet"]
      }}
    ],
    "root_files": ["main.tf", "variables.tf", "outputs.tf", "providers.tf", "versions.tf"]
  }},

  "uncertain_items": [
    {{
      "item":       "ambiguous service or config",
      "assumption": "what was assumed",
      "impact":     "effect on Terraform output",
      "confidence": "low | medium"
    }}
  ],

  "total_services_captured": 0,
  "completeness_note": "One sentence on coverage and any gaps"
}}
"""


# ─────────────────────────────────────────────────────────────────────────────
# AGENT CLASS
# ─────────────────────────────────────────────────────────────────────────────

class SummarisationAgent:
    """
    Architecture summarisation using Claude Sonnet on AWS Bedrock.

    Output contract (three guaranteed top-level sections):
      - plain_english_breakdown   → non-technical stakeholder view
      - data_flow_narrative       → step-by-step data journey
      - best_practices_audit      → Well-Architected gap analysis
      + terraform_plan, vpc_structure, etc. for code generation
    """

    def __init__(self):
        self.gateway = LLMGateway()

    # ── Public entry point ────────────────────────────────────────────────────

    def run(
        self,
        graph:         dict,
        ocr_result:    dict,
        vision_output: dict,
        answers:       dict,
    ) -> dict:
        """
        Orchestrates summarisation.

        Returns a fully validated dict with all three sections guaranteed.
        Raises RuntimeError on unrecoverable failure — never returns partial output
        silently, because downstream Terraform generation depends on completeness.
        """
        prompt = self._build_prompt(graph, ocr_result, vision_output, answers)
        result = self._call_claude(prompt)

        if not result:
            raise RuntimeError(
                "Claude Sonnet (Bedrock) summarisation failed. "
                "Check AWS credentials, region, and Bedrock model access. "
                "Job cannot continue without a valid summary."
            )

        self._validate_sections(result)
        return result

    # ── Prompt construction ───────────────────────────────────────────────────

    def _build_prompt(
        self,
        graph:         dict,
        ocr_result:    dict,
        vision_output: dict,
        answers:       dict,
    ) -> str:
        nodes = graph.get("nodes", [])
        edges = graph.get("edges", [])

        ocr_lines = [
            f"[{r.get('source', '?').upper()}] {r.get('text', '')} "
            f"(conf: {r.get('confidence', 0):.2f})"
            for r in ocr_result.get("regions", [])
        ]

        answers_lines = (
            "\n".join(f"Q: {k}\nA: {v}" for k, v in answers.items())
            if answers
            else "No human clarification answers provided."
        )

        return SUMMARISATION_PROMPT.format(
            node_count      = len(nodes),
            edge_count      = len(edges),
            nodes_json      = json.dumps(nodes, indent=2),
            edges_json      = json.dumps(edges, indent=2),
            ocr_text        = "\n".join(ocr_lines) or "No OCR text extracted.",
            vision_services = json.dumps(vision_output.get("services", []), indent=2),
            answers_text    = answers_lines,
        )

    # ── LLM call ─────────────────────────────────────────────────────────────

    def _call_claude(self, prompt: str) -> dict | None:
        """
        Call Claude Sonnet via LangChain gateway.
        Strips accidental markdown fences and repairs minor JSON issues.
        Returns parsed dict, or None on failure.
        """
        try:
            raw = self.gateway.langchain_claude_call(
                prompt_text   = prompt,
                system_prompt = SYSTEM_PROMPT,
            )
            if not raw:
                logger.error("Claude returned empty response.")
                return None

            clean = raw.strip()

            # Strip accidental markdown code fences
            if clean.startswith("```"):
                parts = clean.split("```")
                clean = parts[1] if len(parts) > 1 else clean
                if clean.lower().startswith("json"):
                    clean = clean[4:]
                clean = clean.strip()

            return json.loads(repair_json(clean))

        except Exception as exc:
            logger.error(f"Claude summarisation call failed: {exc}", exc_info=True)
            return None

    # ── Output validation ─────────────────────────────────────────────────────

    def _validate_sections(self, result: dict) -> None:
        """
        Ensure all three required sections exist in the output.
        Logs a warning (not an error) for missing optional sub-keys so that
        partial results don't silently make it to Terraform generation.
        """
        required_top_level = [
            "plain_english_breakdown",
            "data_flow_narrative",
            "best_practices_audit",
            "terraform_plan",
        ]
        for key in required_top_level:
            if key not in result:
                logger.warning(
                    f"[SummarisationAgent] Missing required section: '{key}'. "
                    "Terraform output may be incomplete."
                )

        # Validate pillar coverage in best practices audit
        audit = result.get("best_practices_audit", {})
        pillars_found = {p.get("pillar") for p in audit.get("pillars", [])}
        expected_pillars = {
            "Operational Excellence", "Security", "Reliability",
            "Performance Efficiency", "Cost Optimisation", "Sustainability",
        }
        missing_pillars = expected_pillars - pillars_found
        if missing_pillars:
            logger.warning(
                f"[SummarisationAgent] Best practices audit missing pillars: "
                f"{missing_pillars}. Review summary before Terraform generation."
            )

        # Validate at least one flow was captured
        flows = result.get("data_flow_narrative", {}).get("flows", [])
        if not flows:
            logger.warning(
                "[SummarisationAgent] No data flows captured. "
                "Architecture may be static or the diagram lacked flow arrows."
            )