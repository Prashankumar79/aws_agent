export interface ArchitectureNode {
  id: string
  label: string
  service_type: string
  confidence: number
  inferred: boolean
  properties?: Record<string, unknown>
}

export interface ArchitectureEdge {
  id: string
  source: string
  target: string
  relationship: string
  confidence: number
}

export interface ArchitectureGraph {
  nodes: ArchitectureNode[]
  edges: ArchitectureEdge[]
}
