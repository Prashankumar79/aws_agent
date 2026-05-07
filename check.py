import os
import json
import requests
import boto3
from dotenv import load_dotenv

load_dotenv()

def check_env():
    print("Checking environment variables...")
    print("GEMINI_API_KEY loaded:", bool(os.getenv("GEMINI_API_KEY")))
    print("GEMINI_MODEL:", os.getenv("GEMINI_MODEL"))
    print("AWS_ACCESS_KEY_ID loaded:", bool(os.getenv("AWS_ACCESS_KEY_ID")))
    print("AWS_SECRET_ACCESS_KEY loaded:", bool(os.getenv("AWS_SECRET_ACCESS_KEY")))
    print("AWS_DEFAULT_REGION:", os.getenv("AWS_DEFAULT_REGION"))
    print("AWS_BEDROCK_MODEL:", os.getenv("AWS_BEDROCK_MODEL"))
    print("-" * 60)


def check_gemini():
    print("Checking Gemini API...")

    api_key = os.getenv("GEMINI_API_KEY")
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    if not api_key:
        print("Gemini API key not found.")
        return

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": "Reply only with: Gemini API working"
                    }
                ]
            }
        ]
    }

    try:
        response = requests.post(
            url,
            params={"key": api_key},
            json=payload,
            timeout=30
        )

        print("Gemini status code:", response.status_code)

        if response.status_code == 200:
            data = response.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            print("Gemini response:", text)
        else:
            print("Gemini failed:")
            print(response.text)

    except Exception as e:
        print("Gemini test error:")
        print(type(e).__name__, e)

    print("-" * 60)


def get_aws_session():
    return boto3.Session(
        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
        region_name=os.getenv("AWS_DEFAULT_REGION", "us-east-1")
    )


def check_aws_sts():
    print("Checking AWS credentials using STS...")

    try:
        session = get_aws_session()
        sts = session.client("sts")
        identity = sts.get_caller_identity()

        print("AWS credentials working.")
        print("Account:", identity.get("Account"))
        print("Arn:", identity.get("Arn"))

    except Exception as e:
        print("AWS STS failed:")
        print(type(e).__name__, e)

    print("-" * 60)


def check_bedrock():
    print("Checking AWS Bedrock...")

    model_id = os.getenv("AWS_BEDROCK_MODEL")
    region = os.getenv("AWS_DEFAULT_REGION", "us-east-1")

    if not model_id:
        print("AWS_BEDROCK_MODEL not found.")
        return

    try:
        session = get_aws_session()
        bedrock = session.client("bedrock-runtime", region_name=region)

        body = {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 100,
            "messages": [
                {
                    "role": "user",
                    "content": "Reply only with: Bedrock API working"
                }
            ]
        }

        response = bedrock.invoke_model(
            modelId=model_id,
            body=json.dumps(body),
            contentType="application/json",
            accept="application/json"
        )

        result = json.loads(response["body"].read())
        print("Bedrock response:")
        print(json.dumps(result, indent=2))

    except Exception as e:
        print("Bedrock failed:")
        print(type(e).__name__, e)

    print("-" * 60)


if __name__ == "__main__":
    check_env()
    check_gemini()
    check_aws_sts()
    check_bedrock()