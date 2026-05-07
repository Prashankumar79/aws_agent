/**
 * Pipeline stage to UI step mapping for ArchLens
 * Maps backend pipeline stages to frontend UI steps
 */

export type UiStep = 
  | 'upload'
  | 'analyse'
  | 'reviewDetectedArchitecture'
  | 'summary'
  | 'terraformGeneration'
  | 'reviewDownload'
  | 'failed';

export const stageToUiStep: Record<string, UiStep> = {
  UPLOADED: 'upload',
  PREPROCESSING: 'analyse',
  OCR_RUNNING: 'analyse',
  VISION_RUNNING: 'analyse',
  GRAPH_BUILDING: 'analyse',
  GRAPH_BUILT: 'reviewDetectedArchitecture',
  VALIDATING: 'summary',
  VALIDATED: 'summary',
  GENERATING: 'terraformGeneration',
  GENERATED: 'reviewDownload',
  APPROVED: 'reviewDownload',
  REJECTED: 'failed',
  FAILED: 'failed',
};

export const stageToProgress: Record<string, number> = {
  UPLOADED: 5,
  PREPROCESSING: 15,
  OCR_RUNNING: 30,
  VISION_RUNNING: 45,
  GRAPH_BUILDING: 60,
  GRAPH_BUILT: 70,
  AWAITING_ANSWERS: 75,
  VALIDATING: 80,
  VALIDATED: 85,
  GENERATING: 95,
  GENERATED: 100,
  APPROVED: 100,
  REJECTED: 100,
  FAILED: 100,
};

export const stageToStatusText: Record<string, string> = {
  UPLOADED: 'Uploading...',
  PREPROCESSING: 'Preparing image tiles',
  OCR_RUNNING: 'Reading text with EasyOCR + AWS Textract',
  VISION_RUNNING: 'Analysing diagram with Gemini 2.5 Pro',
  GRAPH_BUILDING: 'Building architecture graph',
  GRAPH_BUILT: 'Architecture graph ready',
  AWAITING_ANSWERS: 'Awaiting clarifications',
  VALIDATING: 'Generating architecture summary with Claude 3.5 Sonnet',
  VALIDATED: 'Architecture summary ready for review',
  GENERATING: 'Generating Terraform with Claude 3.5 Sonnet',
  GENERATED: 'Terraform generated',
  APPROVED: 'Terraform approved',
  REJECTED: 'Terraform rejected',
  FAILED: 'Failed',
};

export const isActiveStage = (stage: string): boolean => {
  return [
    'UPLOADED',
    'PREPROCESSING',
    'OCR_RUNNING',
    'VISION_RUNNING',
    'GRAPH_BUILDING',
    'AWAITING_ANSWERS',
    'VALIDATING',
    'GENERATING',
  ].includes(stage);
};

export const isPauseStage = (stage: string): boolean => {
  return ['GRAPH_BUILT', 'VALIDATED'].includes(stage);
};

export const isCompletionStage = (stage: string): boolean => {
  return ['GENERATED', 'APPROVED', 'REJECTED', 'FAILED'].includes(stage);
};
