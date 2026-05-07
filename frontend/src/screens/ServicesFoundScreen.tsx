import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi, NodeItem } from '../api/jobsApi';

export function ServicesFoundScreen() {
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

  if (loading || !state.graphData) {
    return (
      <div className="mx-auto max-w-4xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Loading services...</h1>
        <div className="mt-8 space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-12 w-full animate-pulse rounded-lg bg-[#F3F4F6]" />)}
        </div>
      </div>
    );
  }

  const nodes = state.graphData.nodes || [];
  const totalNodes = nodes.length;

  const countCategory = (categories: string[]) => nodes.filter(n => categories.some(c => n.category.toUpperCase().includes(c))).length;
  
  const secCount = countCategory(['SEC', 'SECURITY', 'IAM']);
  const netCount = countCategory(['NET', 'NETWORK', 'VPC']);
  const cmpCount = countCategory(['CMP', 'COMPUTE', 'EC2', 'LAMBDA']);
  const datCount = countCategory(['DAT', 'DATA', 'DB', 'RDS', 'S3', 'STORAGE']);

  const getCategoryColor = (category: string, confidence: number) => {
    if (confidence < 0.65) return 'bg-[#FEF3C7] text-[#92400E]'; // Amber for low confidence
    const upper = category.toUpperCase();
    if (upper.includes('SEC')) return 'bg-[#FCEBEB] text-[#791F1F]';
    if (upper.includes('NET')) return 'bg-[#E6F1FB] text-[#0C447C]';
    if (upper.includes('CMP')) return 'bg-[#FAEEDA] text-[#412402]';
    if (upper.includes('DAT') || upper.includes('STORAGE') || upper.includes('DB')) return 'bg-[#E1F5EE] text-[#085041]';
    return 'bg-[#EEEDFE] text-[#26215C]'; // Default / Monitor
  };

  const isSecOrNet = (category: string) => {
    const upper = category.toUpperCase();
    return upper.includes('SEC') || upper.includes('NET');
  };

  const secNetNodes = nodes.filter(n => isSecOrNet(n.category));
  const otherNodes = nodes.filter(n => !isSecOrNet(n.category));

  const questionsPending = state.jobStatus?.questions_pending || 0;

  const handleNext = () => {
    if (questionsPending > 0) {
      actions.setMaxUnlockedStep(4);
      actions.setCurrentStep(4);
    } else {
      actions.setMaxUnlockedStep(5);
      actions.setCurrentStep(5);
    }
  };

  const NodeList = ({ items }: { items: NodeItem[] }) => (
    <div className="space-y-2">
      {items.map(node => {
        const isUnclear = node.confidence < 0.65;
        const colorClass = getCategoryColor(node.category, node.confidence);
        return (
          <div key={node.node_id} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <div className="flex items-center gap-3">
              <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${colorClass}`}>
                {node.category}
              </span>
              <span className={`text-[13px] ${isUnclear ? 'text-[#6B7280]' : 'font-medium text-[#111827]'}`}>
                {node.label}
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
      <h1 className="text-2xl font-semibold text-[#111827]">{totalNodes} services found</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        Review the services extracted from your diagram. Edit or remove anything that looks wrong before continuing.
      </p>

      <div className="mt-8 grid grid-cols-4 gap-4">
        {[
          { label: 'Security', value: secCount },
          { label: 'Networking', value: netCount },
          { label: 'Compute', value: cmpCount },
          { label: 'Data', value: datCount },
        ].map(stat => (
          <div key={stat.label} className="rounded-lg border border-[#E5E7EB] bg-white p-4">
            <p className="text-[24px] font-semibold text-[#111827]">{stat.value}</p>
            <p className="mt-1 text-[12px] text-[#6B7280]">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Security & networking</h2>
          <NodeList items={secNetNodes} />
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">Compute & data</h2>
          <NodeList items={otherNodes} />
        </div>
      </div>

      {questionsPending > 0 && (
        <div className="mt-8 rounded-lg border border-[#F59E0B] bg-[#FEF3C7] p-4 text-[#92400E]">
          <div className="flex items-start gap-3">
            <svg className="mt-0.5 h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <p className="text-[13px]">
              <span className="font-semibold">{questionsPending} services</span> have details we couldn't read from the diagram. 
              Answer a few quick questions before we continue.
            </p>
          </div>
        </div>
      )}

      <div className="mt-8 flex justify-end gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          Something looks wrong
        </button>
        <button 
          onClick={handleNext}
          className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D]"
        >
          {questionsPending > 0 ? 'Looks good — answer questions →' : 'Confirm & run validation →'}
        </button>
      </div>
    </div>
  );
}
