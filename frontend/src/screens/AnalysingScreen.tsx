import { useEffect, useState, useRef, useCallback } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';
import { isPauseStage, isCompletionStage } from '../utils/pipelineMapping';

const INITIAL_POLLING_INTERVAL = 2000;
const MAX_POLLING_INTERVAL = 10000;
const MAX_RETRIES = 3;

const STAGE_CONFIG = [
  { key: 'Reading the image', desc: 'Diagram loaded and prepared for analysis', triggers: ['UPLOADED', 'PREPROCESSING'] },
  { key: 'Extracting text & labels', desc: '{ocr_text_count} labels and annotations found', triggers: ['OCR_RUNNING'] },
  { key: 'Understanding services & connections', desc: 'Identifying AWS services, regions, and relationships', triggers: ['VISION_RUNNING'] },
  { key: 'Building the architecture map', desc: 'Mapping all services, connections, and boundaries', triggers: ['GRAPH_BUILDING'] },
  { key: 'Generating clarification questions', desc: 'Identifying anything that needs your input', triggers: ['GRAPH_BUILT'] },
];

export function AnalysingScreen() {
  const { state, actions } = useArchLens();
  const [pollingActive, setPollingActive] = useState(true);
  const pollingActiveRef = useRef(true);
  const retryCountRef = useRef(0);
  const intervalRef = useRef(INITIAL_POLLING_INTERVAL);

  // Keep ref in sync with state
  useEffect(() => {
    pollingActiveRef.current = pollingActive;
  }, [pollingActive]);

  const stopPolling = useCallback(() => {
    pollingActiveRef.current = false;
    setPollingActive(false);
  }, []);

  useEffect(() => {
    if (!state.jobId) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    let isMounted = true;
    
    const poll = async () => {
      if (!isMounted || !pollingActiveRef.current) return;

      try {
        const data = await jobsApi.getJobStatus(state.jobId!);
        if (!isMounted) return;
        
        actions.setJobStatus(data);
        retryCountRef.current = 0;
        intervalRef.current = INITIAL_POLLING_INTERVAL;
        
        const stage = data.pipeline_stage;
        
        // Stop polling at pause points or completion
        if (isPauseStage(stage) || isCompletionStage(stage)) {
          stopPolling();
          
          if (stage === 'GRAPH_BUILT') {
            actions.setMaxUnlockedStep(3);
            actions.setCurrentStep(3);
          } else if (stage === 'VALIDATED') {
            actions.setMaxUnlockedStep(4);
            actions.setCurrentStep(4);
          } else if (stage === 'GENERATED') {
            actions.setMaxUnlockedStep(6);
            actions.setCurrentStep(6);
          } else if (stage === 'FAILED') {
            actions.setGlobalError('Analysis failed. Please check the diagram and try again.');
          }
        } else {
          // Continue polling with normal interval
          if (pollingActiveRef.current) {
            timeoutId = setTimeout(poll, intervalRef.current);
          }
        }
      } catch (err: any) {
        retryCountRef.current++;
        
        if (retryCountRef.current >= MAX_RETRIES) {
          if (isMounted) {
            actions.setGlobalError(err.response?.data?.message || err.message || 'Failed to fetch job status');
            stopPolling();
          }
          return;
        }
        
        // Exponential backoff
        intervalRef.current = Math.min(intervalRef.current * 2, MAX_POLLING_INTERVAL);
        
        if (pollingActiveRef.current && isMounted) {
          timeoutId = setTimeout(poll, intervalRef.current);
        }
      }
    };

    poll();
    
    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [state.jobId, actions, stopPolling]);

  const currentStageIndex = () => {
    if (!state.jobStatus) return 0;
    const stage = state.jobStatus.pipeline_stage;
    if (stage === 'UPLOADED') return 0;
    if (stage === 'PREPROCESSING') return 0;
    if (stage === 'OCR_RUNNING') return 1;
    if (stage === 'VISION_RUNNING') return 2;
    if (stage === 'GRAPH_BUILDING') return 3;
    if (stage === 'CHECKING_GAPS') return 4;
    return 5; // All done
  };

  const activeIdx = currentStageIndex();

  return (
    <div className="mx-auto max-w-3xl pt-8">
      <h1 className="text-2xl font-semibold text-[#111827]">Analysing your diagram</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        This usually takes 30–60 seconds depending on diagram complexity
      </p>

      <div className="mt-8 space-y-3">
        {STAGE_CONFIG.map((config, index) => {
          let status: 'DONE' | 'ACTIVE' | 'WAITING' = 'WAITING';
          if (index < activeIdx) status = 'DONE';
          if (index === activeIdx && pollingActive) status = 'ACTIVE';
          if (!pollingActive && activeIdx >= 5) status = 'DONE'; // Force all to done when fully complete

          let desc = config.desc;
          if (config.key === 'Extracting text & labels' && state.jobStatus) {
            desc = `${state.jobStatus.ocr_text_count || 0} labels and annotations found`;
          }

          let containerClass = 'border border-[#E5E7EB] bg-white opacity-50';
          let circleClass = 'border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280]';
          let circleContent = <span className="text-xs">{index + 1}</span>;

          if (status === 'DONE') {
            containerClass = 'border border-[#97C459] bg-[#EAF3DE]';
            circleClass = 'border border-[#97C459] bg-[#EAF3DE] text-[#27500A]';
            circleContent = (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            );
          } else if (status === 'ACTIVE') {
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
            <div key={config.key} className={`flex items-center gap-4 rounded-lg p-4 transition-all ${containerClass}`}>
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${circleClass}`}>
                {circleContent}
              </div>
              <div>
                <h3 className="text-[14px] font-medium text-[#111827]">{config.key}</h3>
                <p className="mt-0.5 text-[13px] text-[#6B7280]">{desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-4 gap-4">
        {[
          { label: 'Services found', value: state.jobStatus?.services_found || 0 },
          { label: 'Text labels', value: state.jobStatus?.ocr_text_count || 0 },
          { label: 'Tiles scanned', value: `${state.jobStatus?.tiles_done || 0} / ${state.jobStatus?.tiles_total || 0}` },
          { label: 'Pending questions', value: state.jobStatus?.questions_pending || 0 },
        ].map(stat => (
          <div key={stat.label} className="rounded-lg border border-[#E5E7EB] bg-white p-4">
            <p className="text-[24px] font-semibold text-[#111827]">{stat.value}</p>
            <p className="mt-1 text-[12px] text-[#6B7280]">{stat.label}</p>
          </div>
        ))}
      </div>

      {(!pollingActive && activeIdx >= 4) && (
        <div className="mt-8 flex justify-end border-t border-[#E5E7EB] pt-6">
          <button 
            onClick={() => actions.setCurrentStep(3)}
            className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
          >
            View results →
          </button>
        </div>
      )}
    </div>
  );
}
