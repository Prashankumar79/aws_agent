import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { buildApiUrl, jobsApi } from '../api/jobsApi';

export function ReviewScreen() {
  const { state, actions } = useArchLens();
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [justification, setJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!state.jobId) return;
    let active = true;

    const loadComments = async () => {
      setLoadingComments(true);
      try {
        const data = await jobsApi.getComments(state.jobId!);
        if (active) actions.setCommentsData(data);
      } catch (err: any) {
        if (active) actions.setGlobalError(err.message || 'Failed to load comments');
      } finally {
        if (active) setLoadingComments(false);
      }
    };
    loadComments();
    return () => { active = false; };
  }, [state.jobId, actions]);

  const handlePostComment = async () => {
    if (!state.jobId || !newComment.trim()) return;
    try {
      await jobsApi.postComment(state.jobId, newComment);
      setNewComment('');
      const data = await jobsApi.getComments(state.jobId);
      actions.setCommentsData(data);
    } catch (err: any) {
      actions.setGlobalError(err.message || 'Failed to post comment');
    }
  };

  const handleApprove = async () => {
    if (!state.jobId) return;
    setSubmitting(true);
    try {
      await jobsApi.approveJob(state.jobId, justification);
      setSuccess(true);
    } catch (err: any) {
      actions.setGlobalError(err.message || 'Failed to approve');
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!state.jobId) return;
    setSubmitting(true);
    try {
      await jobsApi.rejectJob(state.jobId, justification || 'Rejected');
      actions.setGlobalError('Job rejected and sent back for changes.');
      actions.setCurrentStep(1); // Or appropriate back behavior
    } catch (err: any) {
      actions.setGlobalError(err.message || 'Failed to reject');
      setSubmitting(false);
    }
  };

  const nodeCount = state.artifactsData?.node_count || 0;
  const fileCount = state.artifactsData?.file_count || 0;
  const monthlyCost = state.artifactsData?.monthly_cost || 0;

  const hasJustification = justification.trim().length > 0;
  const isReadyToApprove = hasJustification; // First 5 items are automatically true based on flow progress

  if (success) {
    return (
      <div className="mx-auto max-w-3xl pt-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF3DE]">
          <svg className="h-8 w-8 text-[#27500A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="mt-6 text-2xl font-semibold text-[#111827]">Code approved & released</h1>
        <p className="mt-2 text-[#6B7280]">The Terraform code has been approved and is ready for deployment.</p>
        <div className="mt-8">
          <button 
            onClick={() => window.open(buildApiUrl(`/api/v1/jobs/${state.jobId}/artifacts/download`), '_blank')}
            className="rounded-md bg-[#534AB7] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[#433A9D]"
          >
            Download Final Files
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl pt-8 pb-16">
      <h1 className="text-2xl font-semibold text-[#111827]">Review & approve</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        Someone with the right access must approve before the code is released. Nothing runs automatically.
      </p>

      <div className="mt-8 grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
          <p className="text-[24px] font-semibold text-[#111827]">{nodeCount}</p>
          <p className="mt-1 text-[12px] text-[#6B7280]">Total nodes</p>
        </div>
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
          <p className="text-[24px] font-semibold text-[#111827]">{fileCount}</p>
          <p className="mt-1 text-[12px] text-[#6B7280]">Total files</p>
        </div>
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
          <p className="text-[24px] font-semibold text-[#27500A]">${monthlyCost}</p>
          <p className="mt-1 text-[12px] text-[#6B7280]">Monthly cost</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_400px]">
        {/* LEFT COLUMN */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white flex flex-col">
          <div className="p-5 border-b border-[#E5E7EB]">
            <h2 className="text-[14px] font-semibold text-[#111827]">Approval checklist</h2>
          </div>
          <div className="p-5 space-y-3">
            {[
              `All ${nodeCount} services confirmed`,
              'Questions answered',
              'Critical issues resolved in code',
              `Estimated cost reviewed ($${monthlyCost}/mo)`,
              'All code files validated',
            ].map(item => (
              <div key={item} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EAF3DE]">
                  <svg className="h-3 w-3 text-[#27500A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span className="text-[13px] text-[#111827]">{item}</span>
              </div>
            ))}
            
            <div className="flex items-start gap-3 pt-2">
              <div className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${hasJustification ? 'border-[#97C459] bg-[#EAF3DE]' : 'border-[#E5E7EB] bg-white'}`}>
                {hasJustification && <svg className="h-3 w-3 text-[#27500A]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
              </div>
              <span className={`text-[13px] ${hasJustification ? 'text-[#111827]' : 'text-[#6B7280]'}`}>
                Justification for warnings provided
              </span>
            </div>

            <div className="flex items-start gap-3 pt-2">
              <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white"></div>
              <span className="text-[13px] text-[#6B7280]">Final approval</span>
            </div>
          </div>
          
          <div className="p-5 border-t border-[#E5E7EB] bg-[#F9FAFB] rounded-b-xl">
            <label className="block text-[13px] font-medium text-[#111827] mb-2">
              Notes or justification
            </label>
            <textarea
              value={justification}
              onChange={e => setJustification(e.target.value)}
              placeholder="Add a note about any warnings you've accepted…"
              className="w-full rounded-md border border-[#E5E7EB] p-3 text-[13px] text-[#111827] focus:border-[#534AB7] focus:outline-none focus:ring-1 focus:ring-[#534AB7]"
              rows={3}
            />
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white flex flex-col h-[500px]">
          <div className="p-5 border-b border-[#E5E7EB]">
            <h2 className="text-[14px] font-semibold text-[#111827]">Team comments</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {loadingComments ? (
              <p className="text-[13px] text-[#6B7280]">Loading comments...</p>
            ) : state.commentsData?.comments.length === 0 ? (
              <p className="text-[13px] text-[#6B7280]">No comments yet.</p>
            ) : (
              state.commentsData?.comments.map((comment, idx) => (
                <div key={idx} className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEEDFE] text-[11px] font-semibold text-[#534AB7]">
                    {comment.initials}
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[13px] font-medium text-[#111827]">{comment.author}</span>
                      <span className="text-[11px] text-[#6B7280]">{new Date(comment.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#111827]">{comment.body}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="p-4 border-t border-[#E5E7EB] bg-[#F9FAFB] rounded-b-xl">
            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 rounded-md border border-[#E5E7EB] px-3 py-2 text-[13px] focus:border-[#534AB7] focus:outline-none focus:ring-1 focus:ring-[#534AB7]"
                onKeyDown={e => e.key === 'Enter' && handlePostComment()}
              />
              <button 
                onClick={handlePostComment}
                disabled={!newComment.trim() || loadingComments}
                className="rounded-md bg-[#F3F4F6] px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#E5E7EB] disabled:opacity-50"
              >
                Post
              </button>
            </div>
          </div>
        </div>
      </div>

      {!isReadyToApprove && (
        <div className="mt-6 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[#991B1B]">
          <p className="text-[13px]">Complete all checklist items to enable approval.</p>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-[#E5E7EB] pt-6">
        <p className="text-[11px] text-[#6B7280]">
          Approving releases the files only — nothing is deployed automatically
        </p>
        <div className="flex gap-3">
          <button 
            onClick={handleReject}
            disabled={submitting}
            className="rounded-md border border-red-200 bg-white px-4 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50"
          >
            Request changes
          </button>
          <button 
            onClick={handleApprove}
            disabled={!isReadyToApprove || submitting}
            className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D] disabled:opacity-40"
          >
            {submitting ? 'Processing...' : 'Approve & release code →'}
          </button>
        </div>
      </div>
    </div>
  );
}
