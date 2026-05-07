export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface ClarificationQuestion {
  id: string
  question: string
  context: string
  required: boolean
  suggested_options?: string[]
}

export interface JobResult {
  job_id: string
  status: JobStatus
  graph?: {
    nodes: Array<{
      id: string
      label: string
      service_type: string
      confidence: number
      inferred: boolean
      properties?: Record<string, unknown>
    }>
    edges: Array<{
      id: string
      source: string
      target: string
      relationship: string
      confidence: number
    }>
  }
  validation_report?: {
    findings: Array<{
      id: string
      severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
      title: string
      description: string
      affected_nodes: string[]
      remediation: string
    }>
  }
  questions?: ClarificationQuestion[]
  terraform?: {
    files: Array<{
      filename: string
      content: string
    }>
  }
}
