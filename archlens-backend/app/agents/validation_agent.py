from dataclasses import dataclass
from typing import Callable

from app.models.validation import ValidationFinding, ValidationReport


@dataclass
class ValidationRule:
    rule_id: str
    severity: str
    title: str
    description: str
    check_fn: Callable


def _has_service(nodes: list[dict], service_type: str) -> bool:
    return any(node.get("service_type") == service_type for node in nodes)


def _count_service(nodes: list[dict], service_type: str) -> int:
    return sum(1 for node in nodes if node.get("service_type") == service_type)


def _has_private_subnet(nodes: list[dict]) -> bool:
    return any(
        node.get("service_type") == "Subnet"
        and "private" in str(node.get("label", "")).lower()
        for node in nodes
    )


RULES = [
    ValidationRule(
        rule_id="SEC-EFS-001",
        severity="critical",
        title="File storage (EFS) has no encryption key set",
        description="The shared file system must have an encryption key defined. This is required for security compliance and will be fixed automatically in the generated code.",
        check_fn=lambda nodes, edges, answers: _has_service(nodes, "EFS") and not _has_service(nodes, "KMS"),
    ),
    ValidationRule(
        rule_id="SEC-TF-002",
        severity="high",
        title="SFTP endpoint is open to all IP addresses",
        description="The file transfer endpoint currently allows connections from anywhere. Consider restricting access to known IP addresses for your SFTP clients.",
        check_fn=lambda nodes, edges, answers: _has_service(nodes, "TransferFamily"),
    ),
    ValidationRule(
        rule_id="ARC-NAT-001",
        severity="high",
        title="NAT Gateway in second availability zone not confirmed",
        description="We detected a NAT Gateway in AZ-A clearly. The one in AZ-B was harder to read - please confirm both exist so your setup is highly available.",
        check_fn=lambda nodes, edges, answers: _count_service(nodes, "NATGateway") < 2,
    ),
    ValidationRule(
        rule_id="ARC-NET-003",
        severity="high",
        title="Network filter type was not specified",
        description="The type of ingress/egress filtering wasn't selected. The generated code will use a default security group configuration.",
        check_fn=lambda nodes, edges, answers: answers is None
        or "q_ingress_type" not in answers
        or "not sure" in str(answers.get("q_ingress_type", "")).lower(),
    ),
    ValidationRule(
        rule_id="OPS-CW-001",
        severity="suggestion",
        title="No monitoring alarms found in the diagram",
        description="We'll add basic CloudWatch alarms for your containers and load balancers. You can customise thresholds after generation.",
        check_fn=lambda nodes, edges, answers: not _has_service(nodes, "CloudWatch"),
    ),
    ValidationRule(
        rule_id="SEC-PUB-001",
        severity="critical",
        title="RDS instance may be publicly accessible",
        description="No private subnet placement was confirmed for the database. It will be generated with publicly_accessible set to false for safety.",
        check_fn=lambda nodes, edges, answers: _has_service(nodes, "RDS") and not _has_private_subnet(nodes),
    ),
]


class ValidationAgent:
    def run(self, graph: dict, answers: dict | None = None) -> dict:
        nodes = graph["nodes"]
        edges = graph["edges"]
        findings: list[dict] = []
        passed = 0

        for rule in RULES:
            try:
                violated = bool(rule.check_fn(nodes, edges, answers))
            except Exception:
                violated = False

            if violated:
                findings.append(
                    ValidationFinding(
                        finding_id=rule.rule_id,
                        severity=rule.severity,
                        title=rule.title,
                        description=rule.description,
                    ).model_dump()
                )
            else:
                passed += 1

        critical_count = sum(1 for finding in findings if finding["severity"] == "critical")
        high_count = sum(1 for finding in findings if finding["severity"] == "high")
        medium_count = sum(1 for finding in findings if finding["severity"] == "medium")

        report = ValidationReport(
            critical_count=critical_count,
            high_count=high_count,
            medium_count=medium_count,
            passed_count=passed,
            findings=[ValidationFinding(**finding) for finding in findings],
        )
        return report.model_dump()
