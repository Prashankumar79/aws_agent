"""
AWS Pricing API client for real cost estimation.
Fetches on-demand pricing for detected AWS services.
"""

import boto3
import logging
from typing import Optional

logger = logging.getLogger(__name__)


class AWSPricingClient:
    """Fetches real AWS pricing data using the AWS Price List API."""

    # Service codes for AWS Price List API
    SERVICE_CODES = {
        "EC2": "AmazonEC2",
        "RDS": "AmazonRDS",
        "S3": "AmazonS3",
        "ELB": "AWSELB",  # Classic and Application Load Balancers
        "ALB": "AWSELB",
        "NLB": "AWSELB",
        "VPC": "AmazonVPC",  # NAT Gateway pricing
        "NATGateway": "AmazonVPC",
        "ElastiCache": "AmazonElastiCache",
        "DynamoDB": "AmazonDynamoDB",
        "CloudWatch": "AmazonCloudWatch",
        "EFS": "AmazonEFS",
        "ECS": "AmazonECS",
        "Fargate": "AmazonECS",
        "Route53": "AmazonRoute53",
        "CloudFront": "AmazonCloudFront",
        "SES": "AmazonSES",
    }

    # Default monthly estimates for common configurations (fallback if API fails)
    DEFAULT_ESTIMATES = {
        "EC2": {"monthly": 175.0, "unit": "t3.medium on-demand"},
        "RDS": {"monthly": 350.0, "unit": "db.t3.medium Multi-AZ"},
        "S3": {"monthly": 25.0, "unit": "50GB storage + requests"},
        "ALB": {"monthly": 22.0, "unit": "per ALB + LCU hours"},
        "ELB": {"monthly": 22.0, "unit": "per ALB"},
        "NATGateway": {"monthly": 90.0, "unit": "per NAT Gateway"},
        "ElastiCache": {"monthly": 150.0, "unit": "cache.t3.micro cluster"},
        "DynamoDB": {"monthly": 50.0, "unit": "on-demand capacity"},
        "CloudWatch": {"monthly": 30.0, "unit": "logs + metrics + alarms"},
        "EFS": {"monthly": 90.0, "unit": "10GB Standard storage"},
        "ECS": {"monthly": 0.0, "unit": "no additional charge"},
        "Fargate": {"monthly": 400.0, "unit": "2 vCPU 4GB RAM continuous"},
        "Route53": {"monthly": 11.0, "unit": "hosted zone + queries"},
        "CloudFront": {"monthly": 25.0, "unit": "100GB transfer"},
        "SES": {"monthly": 15.0, "unit": "10k emails"},
    }

    def __init__(self, region: str = "us-east-1"):
        # Pricing API is only available in us-east-1
        self.pricing = boto3.client("pricing", region_name="us-east-1")
        self.region = region

    def estimate_monthly_cost(self, service_type: str, quantity: int = 1) -> dict:
        """
        Get monthly cost estimate for a service.
        Returns dict with monthly cost, unit description, and source.
        """
        # Normalize service type
        service_key = self._normalize_service_type(service_type)

        # Try to get real pricing from AWS API
        try:
            price = self._fetch_price(service_key)
            if price:
                return {
                    "service": service_type,
                    "monthly": round(price * quantity, 2),
                    "unit": "AWS on-demand pricing",
                    "source": "aws_pricing_api",
                    "quantity": quantity,
                }
        except Exception as e:
            logger.warning(f"AWS Pricing API failed for {service_type}: {e}")

        # Fallback to default estimates
        default = self.DEFAULT_ESTIMATES.get(service_key, {"monthly": 50.0, "unit": "estimated"})
        return {
            "service": service_type,
            "monthly": round(default["monthly"] * quantity, 2),
            "unit": default["unit"],
            "source": "default_estimate",
            "quantity": quantity,
        }

    def _normalize_service_type(self, service_type: str) -> str:
        """Normalize various service type names to standard keys."""
        mapping = {
            "Application Load Balancer": "ALB",
            "ALB": "ALB",
            "Load Balancer": "ALB",
            "Elastic Load Balancing": "ALB",
            "Classic Load Balancer": "ELB",
            "Nat Gateway": "NATGateway",
            "NAT Gateway": "NATGateway",
            "PostgreSQL": "RDS",
            "MySQL": "RDS",
            "MariaDB": "RDS",
            "Oracle": "RDS",
            "SQL Server": "RDS",
        }
        return mapping.get(service_type, service_type)

    def _fetch_price(self, service_key: str) -> Optional[float]:
        """
        Fetch on-demand price from AWS Pricing API.
        Returns hourly rate for compute, per-unit rate for other services.
        """
        service_code = self.SERVICE_CODES.get(service_key)
        if not service_code:
            return None

        try:
            response = self.pricing.get_products(
                ServiceCode=service_code,
                Filters=[
                    {"Type": "TERM_MATCH", "Field": "location", "Value": self._get_location_name(self.region)},
                ],
                MaxResults=10,
            )

            # Parse pricing data (simplified - extract first on-demand price)
            for product in response.get("PriceList", []):
                import json
                price_data = json.loads(product)
                on_demand = price_data.get("terms", {}).get("OnDemand", {})
                for term_key, term_data in on_demand.items():
                    price_dimensions = term_data.get("priceDimensions", {})
                    for dim_key, dim_data in price_dimensions.items():
                        price_per_unit = dim_data.get("pricePerUnit", {})
                        usd_price = float(price_per_unit.get("USD", 0))
                        if usd_price > 0:
                            # Convert hourly to monthly (730 hours)
                            return usd_price * 730

            return None
        except Exception as e:
            logger.error(f"Error fetching price for {service_key}: {e}")
            return None

    def _get_location_name(self, region: str) -> str:
        """Convert region code to AWS location name for pricing API."""
        location_map = {
            "us-east-1": "US East (N. Virginia)",
            "us-east-2": "US East (Ohio)",
            "us-west-1": "US West (N. California)",
            "us-west-2": "US West (Oregon)",
            "eu-west-1": "EU (Ireland)",
            "eu-central-1": "EU (Frankfurt)",
            "ap-southeast-1": "Asia Pacific (Singapore)",
            "ap-northeast-1": "Asia Pacific (Tokyo)",
        }
        return location_map.get(region, "US East (N. Virginia)")


def estimate_architecture_cost(nodes: list[dict], region: str = "us-east-1") -> dict:
    """
    Calculate total estimated monthly cost for detected architecture.

    Args:
        nodes: List of detected service nodes from graph
        region: AWS region for pricing

    Returns:
        Dict with total cost, breakdown by service, and metadata
    """
    pricing = AWSPricingClient(region)

    # Count services by type
    service_counts = {}
    for node in nodes:
        service_type = node.get("service_type", "Unknown")
        service_counts[service_type] = service_counts.get(service_type, 0) + 1

    # Calculate costs
    breakdown = []
    total = 0.0

    for service_type, count in service_counts.items():
        estimate = pricing.estimate_monthly_cost(service_type, count)
        if estimate["monthly"] > 0:
            breakdown.append({
                "service": service_type,
                "count": count,
                "monthly": estimate["monthly"],
                "unit": estimate["unit"],
                "source": estimate["source"],
            })
            total += estimate["monthly"]

    # Sort by cost descending
    breakdown.sort(key=lambda x: x["monthly"], reverse=True)

    # Format breakdown string
    breakdown_str = " · ".join(
        f"{item['service']} ${item['monthly']:,.0f}"
        for item in breakdown[:5]  # Top 5 items
    ) if breakdown else "Estimated from detected services"

    return {
        "total": round(total, 2),
        "breakdown": breakdown_str,
        "details": breakdown,
        "region": region,
        "service_count": len(service_counts),
    }
