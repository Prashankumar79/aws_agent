import { createContext, useContext, useState, ReactNode } from 'react';
import { 
  JobStatusResponse, GraphResponse, QuestionsResponse, ValidationResponse, 
  ArtifactsResponse, CommentsResponse 
} from '../api/jobsApi';
import { UiStep } from '../utils/pipelineMapping';

export type StepId = 1 | 2 | 3 | 4 | 5 | 6;

interface ArchLensState {
  jobId: string | null;
  filename: string | null;
  currentStep: StepId;
  maxUnlockedStep: StepId;
  uiStep: UiStep;
  
  // Job status
  jobStatus: JobStatusResponse | null;
  pipelineStage: string | null;
  
  // Data for screens
  graphData: GraphResponse | null;
  questionsData: QuestionsResponse | null;
  validationData: ValidationResponse | null; // This is now the architecture summary
  artifactsData: ArtifactsResponse | null;
  commentsData: CommentsResponse | null;

  // Local UI state
  answers: Record<string, string>; // question_id -> answer
  activeTerraformFile: string | null;
  globalError: string | null;
  summaryApproved: boolean;

  // Modal state
  summaryModalOpen: boolean;
  summaryModalLoading: boolean;
  summaryModalError: string | null;
  summaryModalIsDemo: boolean;
}

interface ArchLensContextValue {
  state: ArchLensState;
  actions: {
    setJobId: (id: string | null) => void;
    setFilename: (name: string | null) => void;
    setCurrentStep: (step: StepId) => void;
    setMaxUnlockedStep: (step: StepId) => void;
    setUiStep: (step: UiStep) => void;
    setPipelineStage: (stage: string | null) => void;
    
    setJobStatus: (status: JobStatusResponse | null) => void;
    setGraphData: (data: GraphResponse | null) => void;
    setQuestionsData: (data: QuestionsResponse | null) => void;
    setValidationData: (data: ValidationResponse | null) => void;
    setArtifactsData: (data: ArtifactsResponse | null) => void;
    setCommentsData: (data: CommentsResponse | null) => void;
    
    setAnswer: (questionId: string, answer: string) => void;
    setActiveTerraformFile: (filename: string | null) => void;
    setGlobalError: (msg: string | null) => void;
    setSummaryApproved: (approved: boolean) => void;
    
    // Modal actions
    openSummaryModal: () => void;
    closeSummaryModal: () => void;
    setSummaryModalLoading: (loading: boolean) => void;
    setSummaryModalError: (error: string | null) => void;
    setSummaryModalIsDemo: (isDemo: boolean) => void;
    
    resetFlow: () => void;
  };
}

const initialState: ArchLensState = {
  jobId: null,
  filename: null,
  currentStep: 1,
  maxUnlockedStep: 1,
  uiStep: 'upload',
  jobStatus: null,
  pipelineStage: null,
  graphData: null,
  questionsData: null,
  validationData: null,
  artifactsData: null,
  commentsData: null,
  answers: {},
  activeTerraformFile: null,
  globalError: null,
  summaryApproved: false,
  summaryModalOpen: false,
  summaryModalLoading: false,
  summaryModalError: null,
  summaryModalIsDemo: false,
};

const ArchLensContext = createContext<ArchLensContextValue | null>(null);

export function ArchLensProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ArchLensState>(initialState);

  const actions: ArchLensContextValue['actions'] = {
    setJobId: (id) => setState((prev) => ({ ...prev, jobId: id })),
    setFilename: (name) => setState((prev) => ({ ...prev, filename: name })),
    setCurrentStep: (step) => setState((prev) => ({ ...prev, currentStep: step })),
    setMaxUnlockedStep: (step) => setState((prev) => ({ ...prev, maxUnlockedStep: Math.max(prev.maxUnlockedStep, step) as StepId })),
    setUiStep: (step) => setState((prev) => ({ ...prev, uiStep: step })),
    setPipelineStage: (stage) => setState((prev) => ({ ...prev, pipelineStage: stage })),
    
    setJobStatus: (status) => setState((prev) => ({ 
      ...prev, 
      jobStatus: status,
      pipelineStage: status?.pipeline_stage || null
    })),
    setGraphData: (data) => setState((prev) => ({ ...prev, graphData: data })),
    setQuestionsData: (data) => setState((prev) => ({ ...prev, questionsData: data })),
    setValidationData: (data) => setState((prev) => ({ ...prev, validationData: data })),
    setArtifactsData: (data) => setState((prev) => ({ 
      ...prev, 
      artifactsData: data,
      activeTerraformFile: data?.files && data.files.length > 0 ? data.files[0].filename : null
    })),
    setCommentsData: (data) => setState((prev) => ({ ...prev, commentsData: data })),
    
    setAnswer: (questionId, answer) => setState((prev) => ({ 
      ...prev, 
      answers: { ...prev.answers, [questionId]: answer } 
    })),
    setActiveTerraformFile: (filename) => setState((prev) => ({ ...prev, activeTerraformFile: filename })),
    setGlobalError: (msg) => setState((prev) => ({ ...prev, globalError: msg })),
    setSummaryApproved: (approved) => setState((prev) => ({ ...prev, summaryApproved: approved })),
    
    // Modal actions
    openSummaryModal: () => setState((prev) => ({ ...prev, summaryModalOpen: true, summaryModalLoading: true, summaryModalError: null })),
    closeSummaryModal: () => setState((prev) => ({ ...prev, summaryModalOpen: false, summaryModalLoading: false, summaryModalError: null })),
    setSummaryModalLoading: (loading) => setState((prev) => ({ ...prev, summaryModalLoading: loading })),
    setSummaryModalError: (error) => setState((prev) => ({ ...prev, summaryModalError: error })),
    setSummaryModalIsDemo: (isDemo) => setState((prev) => ({ ...prev, summaryModalIsDemo: isDemo })),
    
    resetFlow: () => setState(initialState),
  };

  return <ArchLensContext.Provider value={{ state, actions }}>{children}</ArchLensContext.Provider>;
}

export function useArchLens() {
  const context = useContext(ArchLensContext);
  if (!context) {
    throw new Error('useArchLens must be used within ArchLensProvider');
  }
  return context;
}
