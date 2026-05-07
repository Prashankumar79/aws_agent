export interface TerraformFile {
  filename: string
  content: string
}

export interface TerraformArtifact {
  files: TerraformFile[]
}
