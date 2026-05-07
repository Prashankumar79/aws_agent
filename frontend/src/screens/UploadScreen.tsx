import { useState, useRef } from 'react';
import { useArchLens } from '../context/ArchLensContext';
import { jobsApi } from '../api/jobsApi';

export function UploadScreen() {
  const { actions } = useArchLens();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allowedTypes = ['image/png', 'image/jpeg', 'image/svg+xml', 'application/pdf'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
      actions.setGlobalError('Unsupported file type. Please upload PNG, JPG, PDF, or SVG.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      actions.setGlobalError('File size exceeds 50 MB limit.');
      return;
    }

    setSelectedFile(file);
    actions.setGlobalError(null);
  };

  const handleClear = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStart = async () => {
    if (!selectedFile) return;
    setLoading(true);
    actions.setGlobalError(null);
    try {
      const res = await jobsApi.uploadJob(selectedFile);
      actions.setJobId(res.job_id);
      actions.setFilename(selectedFile.name);
      actions.setMaxUnlockedStep(2);
      actions.setCurrentStep(2);
    } catch (err: any) {
      actions.setGlobalError(err.response?.data?.message || err.message || 'Failed to upload diagram');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl pt-8">
      <h1 className="text-2xl font-semibold text-[#111827]">Upload your architecture diagram</h1>
      <p className="mt-2 text-[15px] text-[#6B7280]">
        Supports any AWS architecture diagram exported from Lucidchart, Draw.io, Visio or similar tools
      </p>

      <div 
        className="mt-8 rounded-xl border-2 border-dashed border-[#D1D5DB] bg-[#F9FAFB] p-12 text-center transition-colors hover:border-[#7F77DD] hover:bg-[#EEEDFE]"
        onClick={() => !selectedFile && fileInputRef.current?.click()}
        style={{ cursor: selectedFile ? 'default' : 'pointer' }}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEEDFE]">
          <svg className="h-6 w-6 text-[#534AB7]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>
        <h3 className="mt-4 text-[15px] font-medium text-[#111827]">Drop your diagram here</h3>
        <p className="mt-1 text-sm text-[#6B7280]">PNG, JPG, PDF, SVG or Draw.io export — up to 50 MB</p>
        
        {!selectedFile && (
          <button 
            className="mt-6 rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#433A9D]"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            Choose file
          </button>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {['PNG', 'JPG', 'PDF', 'SVG', 'DRAWIO', 'LUCIDCHART'].map((fmt) => (
            <span key={fmt} className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-medium text-[#6B7280]">
              {fmt}
            </span>
          ))}
        </div>

        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept=".png,.jpg,.jpeg,.pdf,.svg"
          onChange={handleFileChange}
        />
      </div>

      {selectedFile && (
        <div className="mt-6 flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-[#F3F4F6]">
              <svg className="h-5 w-5 text-[#6B7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-[13px] font-medium text-[#111827]">{selectedFile.name}</p>
              <p className="text-[11px] text-[#6B7280]">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="rounded bg-[#EAF3DE] px-2 py-1 text-[11px] font-medium text-[#27500A] border border-[#97C459]">
              Ready
            </span>
            <button onClick={handleClear} className="text-[13px] text-[#6B7280] hover:text-[#111827]">
              Clear
            </button>
          </div>
        </div>
      )}

      {selectedFile && (
        <div className="mt-8 flex justify-end gap-3 border-t border-[#E5E7EB] pt-6">
          <button 
            onClick={handleClear}
            className="rounded-md border border-transparent px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:bg-[#F3F4F6]"
          >
            Clear
          </button>
          <button 
            onClick={handleStart}
            disabled={loading}
            className="rounded-md bg-[#534AB7] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#433A9D] disabled:opacity-70"
          >
            {loading ? 'Starting...' : 'Start analysis →'}
          </button>
        </div>
      )}
    </div>
  );
}
