import json

from app.config import settings
from app.utils.llm_gateway import LLMGateway

BUILTIN_QUESTIONS = {
    "ingress": {
        "question_id": "q_ingress_type",
        "service_label": "Ingress/Egress Filter",
        "context": "Network filtering",
        "text": "What type are the filtering components shown at the subnet edges?",
        "options": [
            "Network access control list",
            "Security group rules",
            "AWS Network Firewall",
            "I'm not sure",
        ],
        "required": True,
    },
    "efs": {
        "question_id": "q_efs_throughput",
        "service_label": "Amazon EFS",
        "context": "File storage",
        "text": "What throughput mode should the shared file system use?",
        "options": [
            "Elastic - adjusts automatically",
            "Bursting - standard",
            "Provisioned - I'll specify the amount",
        ],
        "required": True,
    },
    "fargate": {
        "question_id": "q_fargate_size",
        "service_label": "Fargate Tasks",
        "context": "Container sizing",
        "text": "How much CPU and memory should each container task be allocated?",
        "options": [
            "Small - 0.5 vCPU / 2 GB",
            "Medium - 1 vCPU / 4 GB",
            "Large - 2 vCPU / 8 GB",
            "X-Large - 4 vCPU / 16 GB",
        ],
        "required": True,
    },
    "rds": {
        "question_id": "q_rds_size",
        "service_label": "Amazon RDS",
        "context": "Database sizing",
        "text": "What instance size should the database use?",
        "options": [
            "Small - db.t3.small",
            "Medium - db.t3.medium",
            "Large - db.r6g.large",
            "X-Large - db.r6g.xlarge",
        ],
        "required": True,
    },
    "nat": {
        "question_id": "q_nat_ha",
        "service_label": "NAT Gateway",
        "context": "High availability",
        "text": "Should there be a NAT Gateway in each availability zone for high availability?",
        "options": [
            "Yes - one per AZ (recommended)",
            "No - single NAT Gateway to save cost",
        ],
        "required": True,
    },
}

LLM_QUESTION_PROMPT = """
You are an AWS infrastructure expert.
Given these incomplete service nodes from an architecture diagram,
generate questions a user must answer to complete the Terraform code.

Nodes:
{nodes_json}

Return ONLY valid JSON. No markdown. Start with {

{
  "questions": [
    {
      "question_id": "q_unique_id",
      "service_label": "service name",
      "context": "short label under 5 words",
      "text": "clear question in plain language under 25 words",
      "options": ["option 1", "option 2", "option 3"],
      "required": true
    }
  ]
}
"""


class QuestionAgent:
    def __init__(self):
        self.gateway = LLMGateway()

    def run(self, graph: dict) -> list[dict]:
        questions: list[dict] = []
        node_labels = [node["label"].lower() for node in graph["nodes"]]
        builtin_keys_matched: set[str] = set()

        for keyword, question in BUILTIN_QUESTIONS.items():
            if any(keyword in label for label in node_labels):
                questions.append(dict(question))
                builtin_keys_matched.add(keyword)

        low_conf_nodes = [
            node
            for node in graph["nodes"]
            if node["confidence"] < settings.confidence_threshold_low
            and not any(k in node["label"].lower() for k in builtin_keys_matched)
        ]

        if low_conf_nodes:
            result = self.gateway.text_call(
                LLM_QUESTION_PROMPT.format(nodes_json=json.dumps(low_conf_nodes[:5], indent=2))
            )
            if result and "questions" in result:
                questions.extend(result["questions"])

        deduped: list[dict] = []
        seen_question_ids: set[str] = set()
        for question in questions:
            question_id = question.get("question_id")
            if not question_id or question_id in seen_question_ids:
                continue
            seen_question_ids.add(question_id)
            deduped.append(question)

        return deduped
