import json
import os

from jinja2 import Environment, FileSystemLoader

from app.config import settings

TEMPLATE_DIR = "app/templates/terraform"


class IaCAgent:
    def __init__(self):
        self.env = Environment(
            loader=FileSystemLoader(TEMPLATE_DIR),
            trim_blocks=True,
            lstrip_blocks=True,
        )

    def run(self, graph: dict, answers: dict, job_id: str) -> list[dict]:
        ctx = self._build_context(graph, answers, job_id)
        files: list[dict] = []

        template_order = [
            "variables.tf.j2",
            "vpc.tf.j2",
            "security.tf.j2",
            "iam.tf.j2",
            "alb.tf.j2",
            "ecs.tf.j2",
            "storage.tf.j2",
            "dns.tf.j2",
            "monitoring.tf.j2",
        ]

        out_dir = os.path.join(settings.output_dir, job_id)
        os.makedirs(out_dir, exist_ok=True)

        for tpl_name in template_order:
            try:
                tpl = self.env.get_template(tpl_name)
                content = tpl.render(**ctx)
                filename = tpl_name.replace(".j2", "")
                file_path = os.path.join(out_dir, filename)
                with open(file_path, "w", encoding="utf-8") as f:
                    f.write(content)
                files.append({"filename": filename, "content": content})
            except Exception as exc:
                print(f"Template render failed for {tpl_name}: {exc}")

        return files

    def _build_context(self, graph: dict, answers: dict, job_id: str) -> dict:
        nodes = graph["nodes"]
        answers = answers or {}

        def has(service_type: str) -> bool:
            return any(node.get("service_type") == service_type for node in nodes)

        fargate_size = answers.get("q_fargate_size", "Large - 2 vCPU / 8 GB")
        fargate_cpu = "2048"
        fargate_memory = "8192"
        if "Small" in fargate_size:
            fargate_cpu, fargate_memory = "512", "2048"
        elif "Medium" in fargate_size:
            fargate_cpu, fargate_memory = "1024", "4096"
        elif "X-Large" in fargate_size:
            fargate_cpu, fargate_memory = "4096", "16384"

        efs_choice = answers.get("q_efs_throughput", "Elastic")
        if "Elastic" in efs_choice:
            efs_throughput = "elastic"
        elif "Bursting" in efs_choice:
            efs_throughput = "bursting"
        else:
            efs_throughput = "provisioned"

        azs: list[str] = []
        if any("AZ-A" in str(node.get("availability_zone", "")) for node in nodes):
            azs.append("us-east-1a")
        if any("AZ-B" in str(node.get("availability_zone", "")) for node in nodes):
            azs.append("us-east-1b")
        if not azs:
            azs = ["us-east-1a", "us-east-1b"]

        _ = json

        return {
            "job_id": job_id,
            "has_vpc": has("VPC"),
            "has_alb": has("ALB"),
            "has_ecs": has("ECS"),
            "has_fargate": has("Fargate"),
            "has_efs": has("EFS"),
            "has_s3": has("S3"),
            "has_rds": has("RDS"),
            "has_waf": has("WAF"),
            "has_shield": has("Shield"),
            "has_guard_duty": has("GuardDuty"),
            "has_kms": has("KMS"),
            "has_transfer": has("TransferFamily"),
            "has_datasync": has("DataSync"),
            "has_athena": has("Athena"),
            "has_cloudwatch": has("CloudWatch"),
            "has_route53": has("Route53"),
            "has_acm": has("ACM"),
            "has_ecr": has("ECR"),
            "has_nat_gateway": has("NATGateway"),
            "has_igw": has("InternetGateway"),
            "availability_zones": azs,
            "fargate_cpu": fargate_cpu,
            "fargate_memory": fargate_memory,
            "efs_throughput": efs_throughput,
            "nodes": nodes,
        }
