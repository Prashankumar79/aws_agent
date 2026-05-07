import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';

export function ValidationScreen() {
  const { state, actions } = useArchLens();
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!state.jobId || state.validationData) return;
    let active = true;
    setLoading(true);

    const loadData = async () => {
      try {
        const data = await jobsApi.getValidation(state.jobId!);
        if (active) actions.setValidationData(data);
      } catch (err: any) {
        if (active) actions.setGlobalError(err.message || 'Failed to load validation results');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [state.jobId, state.validationData, actions]);

  const handleGenerate = async () => {
    if (!state.jobId) return;
    setGenerating(true);
    try {
      await jobsApi.generateTerraform(state.jobId);
      actions.setMaxUnlockedStep(6);
      actions.setCurrentStep(6);
    } catch (err: any) {
      actions.setGlobalError(err.message || 'Failed to generate Terraform code');
    } finally {
      setGenerating(false);
    }
  };

  if (loading || !state.validationData) {
    return (
      <div className="mx-auto max-w-4xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Loading validation results...</h1>
        <div className="mt-8 space-y-4">
          {[1, 2].map(i => <div key={i} className="h-24 w-full animate-pulse rounded-lg bg-[#F3F4F6]" />)}
        </div>
      </div>
    );
  }

  const { critical_count, high_count, medium_count, passed_count, findings } = state.validationData;

  const getSeverityStyles = (severity: string) => {
    const s = severity.toUpperCase();
    if (s === 'CRITICAL') return { border: 'border-l-[#A32D2D]', bg: 'bg-[#FCEBEB]', badgeBg: 'bg-[#F09595]', badgeText: 'text-[#501313]' };
    if (s === 'HIGH' || s === 'WARNING') return { border: 'border-l-[#BA7517]', bg: 'bg-[#FAEEDA]', badgeBg: 'bg-[#FAC775]', badgeText: 'text-[#412402]' };
    return { border: 'border-l-[#185FA5]', bg: 'bg-[#E6F1FB]', badgeBg: 'bg-[#B5D4F4]', badgeText: 'text-[#042C53]' }; // Medium / Suggestion
  };

  return (
    <div className="mx-auto max-w-4xl pt-8 pb-16">
      <h1 className="text-2xl font-semibold text-[#111827]">Architecture checks</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        We checked your architecture against AWS security and reliability best practices.
      </p>

      <div className="mt-8 grid grid-cols-4 gap-4">
        {[
          { label: 'Critical', value: critical_count, color: 'text-[#A32D2D]' },
          { label: 'High / Warning', value: high_count, color: 'text-[#BA7517]' },
          { label: 'Medium / Suggestion', value: medium_count, color: 'text-[#185FA5]' },
          { label: 'Passed checks', value: passed_count, color: 'text-[#27500A]' },
        ].map(stat => (
          <div key={stat.label} className="rounded-lg border border-[#E5E7EB] bg-white p-4">
            <p className={`text-[24px] font-semibold ${stat.color}`}>{stat.value}</p>
            <p className="mt-1 text-[12px] text-[#6B7280]">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Issues to review</h2>
        <div className="space-y-4">
          {findings.map(finding => {
            const styles = getSeverityStyles(finding.severity);
            return (
              <div key={finding.finding_id} className={`border-l-[3px] p-4 rounded-r-lg ${styles.border} ${styles.bg}`}>
                <div className="flex items-center gap-3">
                  <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${styles.badgeBg} ${styles.badgeText}`}>
                    {finding.severity}
                  </span>
                  <span className="text-[14px] font-medium text-[#111827]">
                    {finding.title}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-[#111827] opacity-90">
                  {finding.description}
                </p>
              </div>
            );
          })}
          {findings.length === 0 && (
            <p className="text-[13px] text-[#6B7280]">No issues found. Great job!</p>
          )}
        </div>
      </div>

      {critical_count > 0 && (
        <div className="mt-6 rounded-lg border border-[#F59E0B] bg-[#FEF3C7] p-4 text-[#92400E]">
          <p className="text-[13px]">
            <span className="font-semibold">The critical issue will be fixed automatically.</span> You can proceed or go back and update your diagram first.
          </p>
        </div>
      )}

      <div className="mt-8 flex justify-end gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          Go back and fix
        </button>
        <button 
          onClick={handleGenerate}
          disabled={generating}
          className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D] disabled:opacity-50"
        >
          {generating ? 'Generating...' : 'Generate Terraform code →'}
        </button>
      </div>
    </div>
  );
}
