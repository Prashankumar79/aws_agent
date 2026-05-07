export type AgentStatus = 'completed' | 'warning' | 'pending' | 'failed' | 'running'

export interface AgentStep {
  id: string
  name: string
  description: string
  status: AgentStatus
  icon: string
  summary: string
  output?: string
}

export interface AgentPipeline {
  steps: AgentStep[]
  overallStatus: 'running' | 'completed' | 'failed'
}
