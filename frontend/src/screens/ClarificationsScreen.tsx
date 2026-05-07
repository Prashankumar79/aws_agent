import { useEffect, useState } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';

export function ClarificationsScreen() {
  const { state, actions } = useArchLens();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!state.jobId || state.questionsData) return;
    let active = true;
    setLoading(true);

    const loadData = async () => {
      try {
        const data = await jobsApi.getJobQuestions(state.jobId!);
        if (active) actions.setQuestionsData(data);
      } catch (err: any) {
        if (active) actions.setGlobalError(err.message || 'Failed to load questions');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [state.jobId, state.questionsData, actions]);

  // Normalize questions to handle different backend formats
  const normalizeQuestions = (questions: any[]) => {
    return questions.map((q, idx) => {
      // Handle string format
      if (typeof q === 'string') {
        return {
          question_id: `q${idx}`,
          text: q,
          options: [],
          required: true,
          context: '',
        };
      }
      // Handle object format
      return {
        question_id: q.id || q.question_id || `q${idx}`,
        text: q.text || q.question || q,
        options: q.options || [],
        required: q.required !== false, // default to true
        context: q.context || '',
      };
    });
  };

  const questions = state.questionsData?.questions ? normalizeQuestions(state.questionsData.questions) : [];
  const total = questions.length;
  
  const allRequiredAnswered = questions.every(q => !q.required || !!state.answers[q.question_id]);

  const handleSubmit = async () => {
    if (!state.jobId) return;
    setSubmitting(true);
    try {
      // Submit answers
      const answersList = Object.entries(state.answers).map(([qId, ans]) => ({
        question_id: qId,
        selected_option: ans
      }));
      await jobsApi.submitAnswers(state.jobId, answersList);
      
      // Move to summary review screen which will trigger summarisation
      actions.setMaxUnlockedStep(5);
      actions.setCurrentStep(5);
    } catch (err: any) {
      actions.setGlobalError(err.response?.data?.message || err.message || 'Failed to submit answers');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl pt-8">
        <h1 className="text-2xl font-semibold text-[#111827]">Loading questions...</h1>
        <div className="mt-8 space-y-4">
          {[1, 2].map(i => <div key={i} className="h-32 w-full animate-pulse rounded-lg bg-[#F3F4F6]" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pt-8 pb-16">
      <h1 className="text-2xl font-semibold text-[#111827]">Answer Clarification Questions</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        Answer clarification questions to improve Terraform accuracy. Claude 3.5 Sonnet will generate the architecture summary based on your answers.
      </p>

      <div className="mt-8 space-y-6">
        {questions.map((q, idx) => (
          <div key={q.question_id} className="rounded-lg border-[0.5px] border-[#E5E7EB] bg-white p-5">
            <p className="font-mono text-[10px] text-[#6B7280] uppercase tracking-wide">
              Question {idx + 1} of {total} {q.context && `— ${q.context}`}
            </p>
            <p className="mt-3 text-[13px] font-bold leading-[1.55] text-[#111827]">
              {q.text} {q.required && <span className="text-[#F59E0B]">*</span>}
            </p>
            
            {q.options && q.options.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {q.options.map((opt: string) => {
                  const isSelected = state.answers[q.question_id] === opt;
                  
                  let baseClasses = "rounded-full border px-4 py-1.5 text-[12px] transition-colors ";
                  if (isSelected) {
                    baseClasses += "border-[#534AB7] bg-[#EEEDFE] text-[#534AB7] font-medium";
                  } else {
                    baseClasses += "border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280] hover:border-[#7F77DD] hover:bg-[#EEEDFE] hover:text-[#534AB7]";
                  }

                  return (
                    <button
                      key={opt}
                      onClick={() => actions.setAnswer(q.question_id, opt)}
                      className={baseClasses}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                className="mt-4 w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[13px] text-[#111827] focus:border-[#534AB7] focus:outline-none"
                placeholder="Type your answer..."
                rows={3}
                value={state.answers[q.question_id] || ''}
                onChange={(e) => actions.setAnswer(q.question_id, e.target.value)}
              />
            )}
          </div>
        ))}

        {questions.length === 0 && (
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-8 text-center text-[13px] text-[#6B7280]">
            No questions pending. You can proceed to the architecture summary.
          </div>
        )}
      </div>

      <div className="mt-8 flex justify-end gap-3 border-t border-[#E5E7EB] pt-6">
        <button 
          onClick={() => actions.setCurrentStep(3)}
          className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
        >
          Back to Architecture Review
        </button>
        <button 
          onClick={handleSubmit}
          disabled={submitting || !allRequiredAnswered}
          className="rounded-md bg-[#534AB7] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D] disabled:opacity-50"
        >
          {submitting ? 'Submitting...' : 'Submit Answers & Generate Summary →'}
        </button>
      </div>
    </div>
  );
}
