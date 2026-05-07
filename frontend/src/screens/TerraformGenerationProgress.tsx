import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';
import { isCompletionStage } from '../utils/pipelineMapping';

const POLLING_INTERVAL = 2000;

export function TerraformGenerationProgress() {
  const { state, actions } = useArchLens();
  const [pollingActive, setPollingActive] = useState(true);

  useEffect(() => {
    if (!state.jobId || !pollingActive) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    
    const poll = async () => {
      try {
        const data = await jobsApi.getJobStatus(state.jobId!);
        actions.setJobStatus(data);
        
        const stage = data.pipeline_stage;
        
        if (isCompletionStage(stage)) {
          setPollingActive(false);
          
          if (stage === 'GENERATED') {
            actions.setMaxUnlockedStep(6);
            actions.setCurrentStep(6);
          } else if (stage === 'FAILED') {
            actions.setGlobalError('Terraform generation failed. Please check the architecture summary and try again.');
          }
        } else {
          timeoutId = setTimeout(poll, POLLING_INTERVAL);
        }
      } catch (err: any) {
        actions.setGlobalError(err.response?.data?.message || err.message || 'Failed to fetch job status');
        setPollingActive(false);
      }
    };

    poll();
    return () => clearTimeout(timeoutId);
  }, [state.jobId, pollingActive, actions]);

  return (
    <div className="mx-auto max-w-3xl pt-8">
      <h1 className="text-2xl font-semibold text-[#111827]">Generating Terraform</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        Claude 3.5 Sonnet on AWS Bedrock is generating provider-aware Terraform HCL based on the reviewed architecture summary.
      </p>

      {/* Model Badge */}
      <div className="mt-6 flex flex-wrap gap-2">
        <span className="rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-3 py-1 text-[11px] font-medium text-[#92400E]">
          IaC model: Claude 3.5 Sonnet on AWS Bedrock
        </span>
      </div>

      {/* Progress Stages */}
      <div className="mt-8 space-y-3">
        {[
          { key: 'Loading architecture summary', desc: 'Reading the approved architecture summary', active: true, done: true },
          { key: 'Generating Terraform modules', desc: 'Creating provider-aware Terraform HCL', active: pollingActive, done: !pollingActive },
          { key: 'Validating syntax', desc: 'Checking Terraform configuration', active: !pollingActive, done: !pollingActive },
        ].map((stage, index) => {
          let containerClass = 'border border-[#E5E7EB] bg-white opacity-50';
          let circleClass = 'border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280]';
          let circleContent = <span className="text-xs">{index + 1}</span>;

          if (stage.done) {
            containerClass = 'border border-[#97C459] bg-[#EAF3DE]';
            circleClass = 'border border-[#97C459] bg-[#EAF3DE] text-[#27500A]';
            circleContent = (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            );
          } else if (stage.active) {
            containerClass = 'border border-[#AFA9EC] bg-[#EEEDFE]';
            circleClass = 'border border-[#AFA9EC] bg-[#EEEDFE] text-[#534AB7]';
            circleContent = (
              <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            );
          }

          return (
            <div key={stage.key} className={`flex items-center gap-4 rounded-lg p-4 transition-all ${containerClass}`}>
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${circleClass}`}>
                {circleContent}
              </div>
              <div>
                <h3 className="text-[14px] font-medium text-[#111827]">{stage.key}</h3>
                <p className="mt-0.5 text-[13px] text-[#6B7280]">{stage.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
