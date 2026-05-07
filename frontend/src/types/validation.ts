export type ValidationSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'

export interface ValidationFinding {
  id: string
  severity: ValidationSeverity
  title: string
  description: string
  affected_nodes: string[]
  remediation: string
}

export interface ValidationReport {
  findings: ValidationFinding[]
}
