import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';

export function TerraformArtifactsViewer() {
  const { state, actions } = useArchLens();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!state.jobId || state.artifactsData) return;
    let active = true;
    setLoading(true);

    const loadData = async () => {
      try {
        const data = await jobsApi.getArtifacts(state.jobId!);
        if (active) actions.setArtifactsData(data);
      } catch (err: any) {
        if (active) actions.setGlobalError(err.message || 'Failed to load Terraform artifacts');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [state.jobId, state.artifactsData, actions]);

  const handleCopyFile = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleDownloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleStartNew = () => {
    actions.resetFlow();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Loading Terraform files...</h1>
        <div className="mt-8 space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-32 w-full animate-pulse rounded-lg bg-[#F3F4F6]" />)}
        </div>
      </div>
    );
  }

  const artifacts = state.artifactsData;
  const files = artifacts?.files || [];

  if (!artifacts || files.length === 0) {
    return (
      <div className="mx-auto max-w-3xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">No Terraform artifacts</h1>
        <p className="mt-2 text-[15px] text-[#6B7280]">
          No Terraform artifacts returned by backend.
        </p>
        <button 
          onClick={handleStartNew}
          className="mt-6 rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
        >
          Start New Analysis
        </button>
      </div>
    );
  }

  const activeFile = files.find(f => f.filename === state.activeTerraformFile) || files[0];
  const fileContent = activeFile?.content || '';

  return (
    <div className="mx-auto max-w-6xl pt-8 pb-16">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[#111827]">Review & Download Terraform</h1>
        <p className="mt-2 text-[15px] text-[#6B7280]">
          Review the generated Terraform files and estimated monthly cost.
        </p>
      </div>

      {/* Cost Estimate */}
      <div className="mb-8 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h3 className="mb-2 text-[14px] font-semibold text-[#111827]">Estimated Monthly Cost</h3>
          <p className="text-[32px] font-semibold text-[#111827]">
            ${artifacts.monthly_cost?.toFixed(2) || '0.00'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h3 className="mb-2 text-[14px] font-semibold text-[#111827]">Cost Breakdown</h3>
          <p className="text-[13px] text-[#6B7280]">
            {artifacts.cost_breakdown || 'Not specified'}
          </p>
        </div>
      </div>

      {/* File Viewer */}
      <div className="mb-8 flex h-[600px] gap-4 rounded-xl border border-[#E5E7EB] bg-white">
        {/* File List */}
        <div className="w-64 border-r border-[#E5E7EB] p-4">
          <h3 className="mb-3 text-[14px] font-semibold text-[#111827]">Files ({files.length})</h3>
          <div className="space-y-1">
            {files.map((file) => (
              <button
                key={file.filename}
                onClick={() => actions.setActiveTerraformFile(file.filename)}
                className={`w-full rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                  state.activeTerraformFile === file.filename
                    ? 'bg-[#EEEDFE] text-[#534AB7] font-medium'
                    : 'text-[#6B7280] hover:bg-[#F9FAFB]'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>
        </div>

        {/* Code Viewer */}
        <div className="flex-1 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#111827]">{activeFile.filename}</h3>
            <div className="flex gap-2">
              <button
                onClick={() => handleCopyFile(fileContent)}
                className="rounded border border-[#E5E7EB] px-3 py-1 text-[12px] font-medium text-[#6B7280] hover:bg-[#F9FAFB]"
              >
                Copy
              </button>
              <button
                onClick={() => handleDownloadFile(activeFile.filename, fileContent)}
                className="rounded border border-[#E5E7EB] px-3 py-1 text-[12px] font-medium text-[#6B7280] hover:bg-[#F9FAFB]"
              >
                Download
              </button>
            </div>
          </div>
          <pre className="h-[calc(100%-2.5rem)] overflow-auto rounded-lg bg-[#1F2937] p-4 text-[12px] text-[#F9FAFB]">
            <code>{fileContent || '// No content'}</code>
          </pre>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-between gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          onClick={handleStartNew}
          className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          Start New Analysis
        </button>
        <div className="flex gap-3">
          {files.map((file) => (
            <button
              key={file.filename}
              onClick={() => handleDownloadFile(file.filename, file.content)}
              className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
            >
              Download {file.filename}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
