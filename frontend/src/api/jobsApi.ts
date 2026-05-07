import axios from 'axios';

const configuredApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
const API_BASE_URL = configuredApiBase.replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 30000,
});

export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`Expected API path to start with '/': ${path}`);
  }
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
};

export interface JobResponse {
  job_id: string;
  status: string;
  created_at: string;
}

export interface JobStatusResponse {
  job_id: string;
  pipeline_stage: string;
  status: string;
  services_found: number;
  ocr_text_count: number;
  tiles_done: number;
  tiles_total: number;
  questions_pending: number;
  created_at: string;
  updated_at: string;
}

export interface NodeItem {
  node_id: string;
  label: string;
  name?: string;
  category: string;
  service_type?: string;
  aws_service?: string;
  az: string;
  confidence: number;
}

export interface EdgeItem {
  source: string;
  target: string;
  type: string;
}

export interface GraphResponse {
  nodes: NodeItem[];
  edges: EdgeItem[];
}

export interface QuestionItem {
  question_id: string;
  text: string;
  context: string;
  options: string[];
  required: boolean;
}

export interface QuestionsResponse {
  questions: QuestionItem[];
}

export interface FindingItem {
  finding_id: string;
  severity: string;
  title: string;
  description: string;
}

export interface ValidationResponse {
  critical_count: number;
  high_count: number;
  medium_count: number;
  passed_count: number;
  findings: FindingItem[];
}

export interface ArtifactFile {
  filename: string;
  content: string;
}

export interface ArtifactsResponse {
  files: ArtifactFile[];
  file_count: number;
  node_count: number;
  monthly_cost: number;
  cost_breakdown: string;
}

export interface CommentItem {
  author: string;
  initials: string;
  body: string;
  timestamp: string;
}

export interface CommentsResponse {
  comments: CommentItem[];
}

export const jobsApi = {
  uploadJob: async (file: File): Promise<JobResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post<JobResponse>('/api/v1/jobs', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getJobStatus: async (jobId: string): Promise<JobStatusResponse> => {
    const res = await apiClient.get<JobStatusResponse>(`/api/v1/jobs/${jobId}`);
    return res.data;
  },

  getJobGraph: async (jobId: string): Promise<GraphResponse> => {
    const res = await apiClient.get<GraphResponse>(`/api/v1/jobs/${jobId}/graph`);
    return res.data;
  },

  getJobQuestions: async (jobId: string): Promise<QuestionsResponse> => {
    const res = await apiClient.get<QuestionsResponse>(`/api/v1/jobs/${jobId}/questions`);
    return res.data;
  },

  submitAnswers: async (jobId: string, answers: { question_id: string; selected_option: string }[]): Promise<{ status: string }> => {
    const res = await apiClient.post<{ status: string }>(`/api/v1/jobs/${jobId}/questions`, { answers });
    return res.data;
  },

  getValidation: async (jobId: string): Promise<ValidationResponse> => {
    const res = await apiClient.get<ValidationResponse>(`/api/v1/jobs/${jobId}/validation`);
    return res.data;
  },

  generateTerraform: async (jobId: string): Promise<{ status: string }> => {
    const res = await apiClient.post<{ status: string }>(`/api/v1/jobs/${jobId}/generate`, {});
    return res.data;
  },

  getArtifacts: async (jobId: string): Promise<ArtifactsResponse> => {
    const res = await apiClient.get<ArtifactsResponse>(`/api/v1/jobs/${jobId}/artifacts`);
    return res.data;
  },

  getComments: async (jobId: string): Promise<CommentsResponse> => {
    const res = await apiClient.get<CommentsResponse>(`/api/v1/jobs/${jobId}/comments`);
    return res.data;
  },

  postComment: async (jobId: string, body: string): Promise<{ status: string }> => {
    const res = await apiClient.post<{ status: string }>(`/api/v1/jobs/${jobId}/comments`, { body });
    return res.data;
  },

  approveJob: async (jobId: string, justification: string): Promise<{ status: string }> => {
    const res = await apiClient.post<{ status: string }>(`/api/v1/jobs/${jobId}/approve`, { justification });
    return res.data;
  },

  rejectJob: async (jobId: string, reason: string): Promise<{ status: string }> => {
    const res = await apiClient.post<{ status: string }>(`/api/v1/jobs/${jobId}/reject`, { reason });
    return res.data;
  },
};
