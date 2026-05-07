import { useEffect } from 'react';
import { useArchLens, StepId } from '../context/ArchLensContext';
import { stageToStatusText, stageToProgress } from '../utils/pipelineMapping';

import { UploadScreen } from '../screens/UploadScreen';
import { AnalysingScreen } from '../screens/AnalysingScreen';
import { DetectedArchitectureReview } from '../screens/DetectedArchitectureReview';
import { ArchitectureSummaryReview } from '../screens/ArchitectureSummaryReview';
import { TerraformGenerationProgress } from '../screens/TerraformGenerationProgress';
import { TerraformArtifactsViewer } from '../screens/TerraformArtifactsViewer';

const STEPS = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Analyse Diagram' },
  { id: 3, label: 'Review Detected Architecture' },
  { id: 4, label: 'Review Architecture Summary' },
  { id: 5, label: 'Generate Terraform' },
  { id: 6, label: 'Review & Download' },
] as const;

export function ArchLensPage() {
  const { state, actions } = useArchLens();

  useEffect(() => {
    if (state.globalError) {
      const timer = setTimeout(() => actions.setGlobalError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [state.globalError, actions]);

  const getProgress = () => {
    if (state.pipelineStage) {
      return stageToProgress[state.pipelineStage] || 5;
    }
    const percentages: Record<number, number> = { 1: 5, 2: 20, 3: 40, 4: 60, 5: 80, 6: 100 };
    return percentages[state.currentStep] || 5;
  };

  const getStatusText = () => {
    if (state.pipelineStage) {
      return stageToStatusText[state.pipelineStage] || 'Ready for upload';
    }
    switch(state.currentStep) {
      case 1: return 'Ready for upload';
      case 2: return 'Analysing with Gemini 2.5 Pro, EasyOCR and AWS Textract...';
      case 3: return 'Review detected architecture before reviewing summary';
      case 4: return 'Review architecture summary before Terraform generation';
      case 5: return 'Generating Terraform with Claude 3.5 Sonnet';
      case 6: return 'Review generated Terraform files and estimated cost';
      default: return 'Ready for upload';
    }
  };

  const renderScreen = () => {
    switch (state.currentStep) {
      case 1: return <UploadScreen />;
      case 2: return <AnalysingScreen />;
      case 3: return <DetectedArchitectureReview />;
      case 4: return <ArchitectureSummaryReview />;
      case 5: return <TerraformGenerationProgress />;
      case 6: return <TerraformArtifactsViewer />;
      default: return <UploadScreen />;
    }
  };

  return (
    <div className="flex h-screen w-full flex-col bg-[#F9FAFB] font-sans text-[#111827]">
      {/* TOP BAR */}
      <header className="flex h-[48px] shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {/* Hexagon logo mark */}
            <div className="flex h-6 w-6 items-center justify-center rounded bg-[#534AB7]">
              <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2l8 4.5v9L12 22l-8-4.5v-9L12 2z" />
              </svg>
            </div>
            <span className="font-semibold text-[#111827]">ArchLens</span>
          </div>
          <div className="h-4 w-px bg-[#E5E7EB]"></div>
          <span className="text-[13px] text-[#6B7280]">
            {state.filename || 'New analysis'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-[13px] text-[#6B7280]">{getStatusText()}</span>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEEDFE] text-[11px] font-semibold text-[#534AB7]">
            PK
          </div>
        </div>
      </header>

      {/* BODY */}
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside className="flex w-[200px] shrink-0 flex-col border-r border-[#E5E7EB] bg-white pt-6">
          <div className="px-4">
            <h2 className="mb-4 text-[10px] font-medium uppercase tracking-wider text-[#6B7280] font-mono">
              Pipeline
            </h2>
            <nav className="space-y-1.5">
              {STEPS.map((step) => {
                const isActive = step.id === state.currentStep;
                const isDone = step.id < state.currentStep;
                const isLocked = step.id > state.maxUnlockedStep;

                let buttonClass = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ";
                let circleClass = "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border text-[11px] font-medium ";
                let labelClass = "text-[13px] ";
                let circleContent = <span>{step.id}</span>;

                if (isDone) {
                  circleClass += "border-[#97C459] bg-[#EAF3DE] text-[#27500A]";
                  labelClass += "text-[#111827]";
                  buttonClass += "hover:bg-[#F9FAFB]";
                  circleContent = <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>;
                } else if (isActive) {
                  circleClass += "border-[#AFA9EC] bg-[#EEEDFE] text-[#534AB7]";
                  labelClass += "text-[#534AB7] font-medium";
                  buttonClass += "bg-[#EEEDFE]";
                } else {
                  circleClass += "border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280]";
                  labelClass += "text-[#6B7280]";
                  buttonClass += isLocked ? "opacity-60 cursor-not-allowed" : "hover:bg-[#F9FAFB]";
                }

                return (
                  <button
                    key={step.id}
                    disabled={isLocked}
                    onClick={() => actions.setCurrentStep(step.id as StepId)}
                    className={buttonClass}
                  >
                    <div className={circleClass}>
                      {circleContent}
                    </div>
                    <span className={labelClass}>{step.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto border-t border-[#E5E7EB] bg-white p-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#6B7280]">Overall progress</span>
              <span className="font-medium text-[#111827]">{getProgress()}%</span>
            </div>
            <div className="mt-2 h-[6px] w-full overflow-hidden rounded-full bg-[#F3F4F6]">
              <div 
                className="h-full bg-[#534AB7] transition-all duration-500 ease-in-out"
                style={{ width: `${getProgress()}%` }}
              />
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="relative flex-1 overflow-y-auto bg-[#F9FAFB] px-8 pb-12">
          {renderScreen()}
        </main>
      </div>

      {/* GLOBAL ERROR BANNER */}
      {state.globalError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-[#FEE2E2] px-4 py-3 text-sm text-[#991B1B] shadow-lg border border-[#FCA5A5]">
          <div className="flex items-center gap-3">
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
            </svg>
            <span>{state.globalError}</span>
          </div>
        </div>
      )}
    </div>
  );
}
