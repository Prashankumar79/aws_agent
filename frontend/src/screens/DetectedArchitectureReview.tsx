import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi, NodeItem } from '../api/jobsApi';
import { ArchitectureSummaryModal } from '../components/ArchitectureSummaryModal';

export function DetectedArchitectureReview() {
  const { state, actions } = useArchLens();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!state.jobId || state.graphData) return;
    let active = true;
    setLoading(true);

    const loadData = async () => {
      try {
        const data = await jobsApi.getJobGraph(state.jobId!);
        if (active) actions.setGraphData(data);
      } catch (err: any) {
        if (active) actions.setGlobalError(err.message || 'Failed to load services');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [state.jobId, state.graphData, actions]);

  const handleReviewSummary = async () => {
    if (!state.jobId) return;
    
    // Open modal with loading state
    actions.openSummaryModal();
    
    // Simulate a brief loading delay for UX, then show demo fallback
    // TODO: Replace with actual backend summary generation when endpoint is ready
    setTimeout(() => {
      actions.setSummaryModalIsDemo(true);
      actions.setSummaryModalLoading(false);
    }, 800);
  };

  const handleApproveSummary = async () => {
    if (!state.jobId) return;
    
    try {
      await jobsApi.generateTerraform(state.jobId);
      actions.closeSummaryModal();
      actions.setSummaryApproved(true);
      actions.setMaxUnlockedStep(5);
      actions.setCurrentStep(5);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Failed to start Terraform generation';
      actions.setGlobalError(errorMessage);
      actions.setSummaryModalError(errorMessage);
    }
  };

  if (loading || !state.graphData) {
    return (
      <div className="mx-auto max-w-4xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Loading detected architecture...</h1>
        <div className="mt-8 space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-12 w-full animate-pulse rounded-lg bg-[#F3F4F6]" />)}
        </div>
      </div>
    );
  }

  const nodes = state.graphData.nodes || [];
  const edges = state.graphData.edges || [];
  const totalNodes = nodes.length;
  const totalEdges = edges.length;

  const getCategoryColor = (category: string, confidence: number) => {
    if (confidence < 0.65) return 'bg-[#FEF3C7] text-[#92400E]';
    const upper = category?.toUpperCase() || '';
    if (upper.includes('SEC')) return 'bg-[#FCEBEB] text-[#791F1F]';
    if (upper.includes('NET')) return 'bg-[#E6F1FB] text-[#0C447C]';
    if (upper.includes('CMP')) return 'bg-[#FAEEDA] text-[#412402]';
    if (upper.includes('DAT') || upper.includes('STORAGE') || upper.includes('DB')) return 'bg-[#E1F5EE] text-[#085041]';
    return 'bg-[#EEEDFE] text-[#26215C]';
  };

  const isSecOrNet = (category: string) => {
    const upper = category?.toUpperCase() || '';
    return upper.includes('SEC') || upper.includes('NET');
  };

  const secNetNodes = nodes.filter(n => isSecOrNet(n.category));
  const otherNodes = nodes.filter(n => !isSecOrNet(n.category));

  const NodeList = ({ items }: { items: NodeItem[] }) => (
    <div className="space-y-2">
      {items.map(node => {
        const nodeName = node.name || node.label || node.node_id || 'Unnamed service';
        const serviceType = node.service_type || node.aws_service || node.category || 'Unknown service';
        const isUnclear = node.confidence < 0.65;
        const colorClass = getCategoryColor(node.category || '', node.confidence || 0);
        return (
          <div key={node.node_id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <div className="flex items-center gap-3">
              <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${colorClass}`}>
                {serviceType}
              </span>
              <span className={`text-[13px] ${isUnclear ? 'text-[#6B7280]' : 'font-medium text-[#111827]'}`}>
                {nodeName}
              </span>
            </div>
            <span className="text-[11px] text-[#6B7280]">
              {isUnclear ? 'unclear' : (node.az || 'Regional')}
            </span>
          </div>
        );
      })}
      {items.length === 0 && <p className="text-sm text-[#6B7280]">No services found in this category.</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl pt-8 pb-16">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[#111827]">Review Detected Architecture</h1>
        <p className="mt-2 text-[15px] text-[#6B7280]">
          Review the services extracted from your diagram before reviewing the architecture summary.
        </p>
      </div>

      {/* Model Provenance Badges */}
      <div className="mb-6 flex flex-wrap gap-2">
        <span className="rounded-full border border-[#AFA9EC] bg-[#EEEDFE] px-3 py-1 text-[11px] font-medium text-[#534AB7]">
          Vision: Gemini 2.5 Pro
        </span>
        <span className="rounded-full border border-[#97C459] bg-[#EAF3DE] px-3 py-1 text-[11px] font-medium text-[#27500A]">
          OCR: EasyOCR + AWS Textract
        </span>
      </div>

      {/* Summary Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4">
        {[
          { label: 'Services found', value: totalNodes },
          { label: 'Connections found', value: totalEdges },
        ].map(stat => (
          <div key={stat.label} className="rounded-lg border border-[#E5E7EB] bg-white p-4">
            <p className="text-[24px] font-semibold text-[#111827]">{stat.value}</p>
            <p className="mt-1 text-[12px] text-[#6B7280]">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Services */}
      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Security & networking</h2>
          <NodeList items={secNetNodes} />
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Compute & data</h2>
          <NodeList items={otherNodes} />
        </div>
      </div>

      {/* Connections */}
      {edges.length > 0 && (
        <div className="mb-8 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Detected connections</h2>
          <div className="space-y-2">
            {edges.slice(0, 10).map((edge, idx) => (
              <div key={idx} className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
                <span className="text-[13px] font-medium text-[#111827]">{edge.source}</span>
                <svg className="h-4 w-4 text-[#6B7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
                <span className="text-[13px] font-medium text-[#111827]">{edge.target}</span>
                {edge.type && <span className="ml-auto text-[11px] text-[#6B7280]">{edge.type}</span>}
              </div>
            ))}
            {edges.length > 10 && <p className="text-sm text-[#6B7280]">+{edges.length - 10} more connections</p>}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-between gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          onClick={() => actions.setCurrentStep(2)}
          className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          Something looks wrong
        </button>
        <button 
          onClick={handleReviewSummary}
          className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
        >
          Review Architecture Summary →
        </button>
      </div>

      {/* Architecture Summary Modal */}
      <ArchitectureSummaryModal
        open={state.summaryModalOpen}
        onClose={actions.closeSummaryModal}
        summary={state.validationData}
        loading={state.summaryModalLoading}
        error={state.summaryModalError}
        isDemoFallback={state.summaryModalIsDemo}
        onApprove={handleApproveSummary}
      />
    </div>
  );
}
