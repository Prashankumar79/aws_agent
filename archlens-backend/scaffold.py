import os

base_dir = r"c:\Users\prash\OneDrive\Desktop\Agentic_Ai_Alll_Projects\aws_agent\backend"

directories = [
    "app/api/v1",
    "app/agents",
    "app/models",
    "app/pipeline",
    "app/templates/terraform",
    "app/utils",
    "storage/uploads",
    "storage/processed",
    "storage/outputs"
]

init_files = [
    "app/__init__.py",
    "app/api/__init__.py",
    "app/api/v1/__init__.py",
    "app/agents/__init__.py",
    "app/models/__init__.py",
    "app/pipeline/__init__.py",
    "app/utils/__init__.py"
]

placeholder_files = [
    "app/database.py",
    "app/api/v1/jobs.py",
    "app/api/v1/comments.py",
    "app/api/v1/artifacts.py",
    "app/agents/supervisor.py",
    "app/agents/vision_agent.py",
    "app/agents/ocr_agent.py",
    "app/agents/graph_agent.py",
    "app/agents/question_agent.py",
    "app/agents/validation_agent.py",
    "app/agents/iac_agent.py",
    "app/models/job.py",
    "app/models/graph.py",
    "app/models/question.py",
    "app/models/validation.py",
    "app/models/terraform.py",
    "app/pipeline/runner.py",
    "app/pipeline/image_processor.py",
    "app/templates/terraform/vpc.tf.j2",
    "app/templates/terraform/ecs.tf.j2",
    "app/templates/terraform/alb.tf.j2",
    "app/templates/terraform/storage.tf.j2",
    "app/templates/terraform/security.tf.j2",
    "app/templates/terraform/iam.tf.j2",
    "app/templates/terraform/dns.tf.j2",
    "app/templates/terraform/monitoring.tf.j2",
    "app/templates/terraform/variables.tf.j2",
    "app/utils/llm_gateway.py",
    "app/utils/json_repair.py",
    "app/utils/cost_estimator.py",
    "run.py"
]

for d in directories:
    os.makedirs(os.path.join(base_dir, d), exist_ok=True)

for f in init_files + placeholder_files:
    open(os.path.join(base_dir, f), 'a').close()
