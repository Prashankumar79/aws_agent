/**
 * Model-specific error handling for ArchLens
 * Provides actionable error messages based on which model/service failed
 */

export interface ErrorInfo {
  userMessage: string;
  modelSpecific: boolean;
  rawError: string;
}

export function getErrorMessage(error: any): ErrorInfo {
  const errorMessage = error?.response?.data?.message || error?.message || String(error);
  const errorLower = errorMessage.toLowerCase();

  // Gemini errors
  if (errorLower.includes('gemini')) {
    return {
      userMessage: 'Gemini 2.5 Pro failed. Check Gemini API key, model name, and model access.',
      modelSpecific: true,
      rawError: errorMessage,
    };
  }

  // Claude/Bedrock errors
  if (errorLower.includes('claude') || errorLower.includes('bedrock')) {
    return {
      userMessage: 'Claude 3.5 Sonnet on AWS Bedrock failed. Check AWS credentials, AWS region, and Bedrock model access.',
      modelSpecific: true,
      rawError: errorMessage,
    };
  }

  // Textract errors
  if (errorLower.includes('textract')) {
    return {
      userMessage: 'AWS Textract failed. Check AWS credentials, region, and Textract permissions.',
      modelSpecific: true,
      rawError: errorMessage,
    };
  }

  // OCR/EasyOCR errors
  if (errorLower.includes('ocr') || errorLower.includes('easyocr')) {
    return {
      userMessage: 'OCR failed. Check image quality and backend OCR dependencies.',
      modelSpecific: true,
      rawError: errorMessage,
    };
  }

  // Generic error
  return {
    userMessage: errorMessage,
    modelSpecific: false,
    rawError: errorMessage,
  };
}

export function getErrorIcon(error: ErrorInfo): string {
  if (error.modelSpecific) {
    return '⚠️';
  }
  return '❌';
}
