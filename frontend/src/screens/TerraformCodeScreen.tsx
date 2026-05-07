import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { useArchLens } from '../context/ArchLensContext';
import { buildApiUrl, jobsApi } from '../api/jobsApi';

export function TerraformCodeScreen() {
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
        if (active) actions.setGlobalError(err.message || 'Failed to load artifacts');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [state.jobId, state.artifactsData, actions]);

  const handleDownload = () => {
    if (!state.jobId) return;
    window.open(buildApiUrl(`/api/v1/jobs/${state.jobId}/artifacts/download`), '_blank');
  };

  const handleNext = () => {
    actions.setMaxUnlockedStep(6);
    actions.setCurrentStep(6);
  };

  if (loading || !state.artifactsData) {
    return (
      <div className="mx-auto max-w-5xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Generating Terraform code...</h1>
        <div className="mt-8 grid grid-cols-[250px_1fr] gap-6">
          <div className="h-64 animate-pulse rounded-lg bg-[#F3F4F6]" />
          <div className="h-64 animate-pulse rounded-lg bg-[#F3F4F6]" />
        </div>
      </div>
    );
  }

  const { files, file_count, node_count, monthly_cost, cost_breakdown } = state.artifactsData;
  const activeFileContent = files.find(f => f.filename === state.activeTerraformFile)?.content || '';

  return (
    <div className="mx-auto max-w-5xl pt-8 pb-16">
      <h1 className="text-2xl font-semibold text-[#111827]">Terraform code generated</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        {file_count} files covering all {node_count} services. Review before sending for approval.
      </p>

      <div className="mt-8 grid grid-cols-[250px_1fr] gap-6">
        {/* LEFT COLUMN */}
        <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white">
          <div className="p-4 border-b border-[#E5E7EB]">
            <h2 className="text-[14px] font-semibold text-[#111827]">Files</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[300px]">
            {files.map(file => {
              const isActive = state.activeTerraformFile === file.filename;
              return (
                <button
                  key={file.filename}
                  onClick={() => actions.setActiveTerraformFile(file.filename)}
                  className={`w-full text-left rounded-md px-3 py-2 text-[13px] transition-colors ${
                    isActive 
                      ? 'bg-[#EEEDFE] text-[#534AB7] font-medium' 
                      : 'text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#111827]'
                  }`}
                >
                  <span className="font-mono">{file.filename}</span>
                </button>
              );
            })}
          </div>
          <div className="p-4 border-t border-[#E5E7EB] bg-[#F9FAFB] rounded-b-xl">
            <p className="text-[12px] font-medium text-[#6B7280]">Estimated monthly cost</p>
            <p className="mt-1 text-[24px] font-semibold text-[#27500A]">~${monthly_cost}</p>
            <p className="mt-1 text-[10px] text-[#6B7280] uppercase tracking-wide">
              {cost_breakdown}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white flex flex-col overflow-hidden">
          <div className="p-4 border-b border-[#E5E7EB] bg-[#F9FAFB]">
            <h2 className="text-[13px] font-mono font-medium text-[#111827]">
              {state.activeTerraformFile || 'Select a file'}
            </h2>
          </div>
          <div className="h-[400px]">
            <Editor
              height="100%"
              language="hcl"
              theme="vs"
              value={activeFileContent}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: 'monospace',
                scrollBeyondLastLine: false,
                wordWrap: 'on',
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-8 flex justify-end gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          onClick={handleDownload}
          className="rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F9FAFB]"
        >
          Download all files
        </button>
        <button 
          onClick={handleNext}
          className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
        >
          Send for review →
        </button>
      </div>
    </div>
  );
}
