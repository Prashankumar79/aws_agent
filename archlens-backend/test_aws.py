#!/usr/bin/env python3
"""Test script to verify AWS credentials and services."""

import os
import sys
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

print("=" * 60)
print("AWS API Connectivity Test")
print("=" * 60)

# Check if AWS credentials are configured
aws_access_key = os.getenv('AWS_ACCESS_KEY_ID')
aws_secret_key = os.getenv('AWS_SECRET_ACCESS_KEY')
aws_region = os.getenv('AWS_DEFAULT_REGION', 'us-east-1')
textract_enabled = os.getenv('AWS_TEXTRACT_ENABLED', 'false').lower() == 'true'

print(f"\n1. AWS Region: {aws_region}")
print(f"2. AWS Access Key ID: {'✓ Set' if aws_access_key and aws_access_key != 'your-aws-access-key-id' else '✗ Not set or placeholder'}")
print(f"3. AWS Secret Key: {'✓ Set' if aws_secret_key and aws_secret_key != 'your-aws-secret-access-key' else '✗ Not set or placeholder'}")
print(f"4. Textract Enabled: {textract_enabled}")

# Test AWS connectivity
if aws_access_key and aws_secret_key:
    print("\n" + "=" * 60)
    print("Testing AWS Services...")
    print("=" * 60)
    
    try:
        import boto3
        from botocore.exceptions import ClientError, NoCredentialsError
        
        # Test STS (Security Token Service) - validates credentials
        print("\n→ Testing STS (credential validation)...")
        sts = boto3.client('sts', region_name=aws_region)
        identity = sts.get_caller_identity()
        print(f"  ✓ Credentials valid!")
        print(f"  Account ID: {identity['Account']}")
        print(f"  User/Role ARN: {identity['Arn']}")
        
        # Test Textract if enabled
        if textract_enabled:
            print("\n→ Testing Textract...")
            try:
                textract = boto3.client('textract', region_name=aws_region)
                # Just check if we can make a call (list operations don't exist for Textract)
                # We'll try to detect document text on a dummy request
                response = textract.detect_document_text(
                    Document={'Bytes': b'dummy'}
                )
            except ClientError as e:
                error_code = e.response['Error']['Code']
                if error_code == 'InvalidParameterException':
                    # Expected - means credentials work but document is invalid
                    print(f"  ✓ Textract accessible (invalid doc error is expected)")
                elif error_code == 'AccessDeniedException':
                    print(f"  ⚠ Textract access denied - check IAM permissions")
                else:
                    print(f"  ⚠ Textract error: {error_code}")
            except Exception as e:
                print(f"  ✗ Textract error: {str(e)}")
        
        # Test Bedrock
        print("\n→ Testing Bedrock...")
        try:
            bedrock = boto3.client('bedrock', region_name=aws_region)
            models = bedrock.list_foundation_models()
            print(f"  ✓ Bedrock accessible")
            print(f"  Available models: {len(models['modelSummaries'])}")
            
            # Check for Claude model
            claude_models = [m for m in models['modelSummaries'] if 'claude' in m['modelId'].lower()]
            if claude_models:
                print(f"  ✓ Claude models found: {len(claude_models)}")
                for m in claude_models[:3]:
                    print(f"    - {m['modelId']}")
            else:
                print(f"  ⚠ No Claude models found - may need model access in AWS Console")
                
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == 'AccessDeniedException':
                print(f"  ⚠ Bedrock access denied - check IAM permissions")
            else:
                print(f"  ✗ Bedrock error: {error_code}")
        
        print("\n" + "=" * 60)
        print("AWS API Test Complete - Credentials are working!")
        print("=" * 60)
        
    except ImportError:
        print("\n✗ boto3 not installed. Run: pip install boto3")
        sys.exit(1)
    except NoCredentialsError:
        print("\n✗ AWS credentials not found or invalid")
        sys.exit(1)
    except Exception as e:
        print(f"\n✗ AWS API Error: {str(e)}")
        sys.exit(1)
else:
    print("\n✗ AWS credentials not configured!")
    print("  Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env file")
    sys.exit(1)
