import React, { useRef, useState } from 'react';
import { UploadCloud, FileSpreadsheet, Database, AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { NavigationTab } from '../types';

export interface DatasetStatus {
  status: 'ready' | 'needs_target';
  file_name: string;
  rows: number;
  columns: number;
  column_names: string[];
  feature_columns?: string[];
  target_column?: string;
  preview: Array<Record<string, any>>;
  missing_values: number;
  duplicates: number;
  column_types: Record<string, string>;
  class_balance?: Record<string, number>;
  preprocessing_summary?: string[];
  message?: string;
}

interface Props {
  datasetStatus: DatasetStatus | null;
  onDatasetLoaded: (status: DatasetStatus) => void;
  onReset: () => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const UploadPage: React.FC<Props> = ({ datasetStatus, onDatasetLoaded, onReset, onNavigate }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const uploadFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      if (selectedTarget) form.append('target_column', selectedTarget);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      setPendingFile(file);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Upload failed');
      onDatasetLoaded(data);
      if (data.status === 'needs_target') setSelectedTarget(data.column_names?.[data.column_names.length - 1] || '');
    } catch (err: any) {
      setError(err.message || 'Could not upload dataset');
    } finally {
      setLoading(false);
    }
  };

  const reprocessTarget = async () => {
    if (!pendingFile || !selectedTarget) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', pendingFile);
      form.append('target_column', selectedTarget);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Target processing failed');
      onDatasetLoaded(data);
    } catch (err: any) {
      setError(err.message || 'Could not process target column');
    } finally {
      setLoading(false);
    }
  };

  const useSampleDataset = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/use-sample', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load sample dataset');
      onDatasetLoaded(data);
    } catch (err: any) {
      setError(err.message || 'Could not load sample dataset');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="text-xl font-black text-slate-900">Upload Dataset</h2>
        <p className="text-sm text-slate-500 mt-1">Start with a CSV or Excel file. The system will detect types, clean values and identify a binary target.</p>
      </div>

      {!datasetStatus ? (
        <div
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) uploadFile(file); }}
          className="bg-white border-2 border-dashed border-sky-300 rounded-3xl p-10 text-center cursor-pointer hover:bg-sky-50/40 transition-colors"
          onClick={() => inputRef.current?.click()}>
          <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) uploadFile(file); }} />
          <UploadCloud className="w-12 h-12 mx-auto text-sky-600 mb-3" />
          <p className="font-bold text-slate-900">Drag and drop a dataset here</p>
          <p className="text-xs text-slate-500 mt-1">CSV, XLSX or XLS • minimum 10 rows</p>
          {loading && <p className="text-sm text-sky-700 mt-4 font-semibold">Processing dataset...</p>}
        </div>
      ) : (
        <div className="flex gap-3 flex-wrap">
          <button onClick={onReset} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"><RotateCcw className="w-4 h-4" />Reset / upload new dataset</button>
          {datasetStatus.status === 'ready' && <button onClick={() => onNavigate('dataset-analysis')} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold">Analyze dataset</button>}
        </div>
      )}

      {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 flex gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

      {datasetStatus?.status === 'needs_target' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <p className="font-bold text-amber-900">Choose the target column</p>
          <p className="text-xs text-amber-700 mt-1">No standard target name was detected. The target must contain exactly two classes.</p>
          <select value={selectedTarget} onChange={(event) => setSelectedTarget(event.target.value)} className="mt-3 w-full max-w-sm rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm">
            {datasetStatus.column_names.map((column) => <option key={column} value={column}>{column}</option>)}
          </select>
          <button onClick={() => reprocessTarget()} className="mt-3 px-4 py-2 rounded-lg bg-amber-800 text-white text-sm font-bold">Use selected target</button>
        </div>
      )}

      {datasetStatus?.status === 'ready' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[['File', datasetStatus.file_name], ['Rows', datasetStatus.rows], ['Columns', datasetStatus.columns], ['Target', datasetStatus.target_column]].map(([label, value]) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-[10px] font-bold text-slate-400 uppercase">{label}</p><p className="text-sm font-black text-slate-900 mt-1 break-words">{value}</p></div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 overflow-auto">
              <div className="flex items-center gap-2 mb-3"><FileSpreadsheet className="w-4 h-4 text-sky-600"/><h3 className="font-bold text-slate-900">Preview — first 10 rows</h3></div>
              <table className="text-xs border-collapse min-w-full">
                <thead><tr>{datasetStatus.column_names.map((column) => <th key={column} className="border border-slate-200 px-2 py-1 text-left bg-slate-50">{column}</th>)}</tr></thead>
                <tbody>{datasetStatus.preview.map((row, index) => <tr key={index}>{datasetStatus.column_names.map((column) => <td key={column} className="border border-slate-200 px-2 py-1">{String(row[column] ?? '')}</td>)}</tr>)}</tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3"><CheckCircle2 className="w-4 h-4 text-emerald-600"/><h3 className="font-bold text-slate-900">Preprocessing summary</h3></div>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>Missing values: <b>{datasetStatus.missing_values}</b></li>
                <li>Duplicate rows removed: <b>{datasetStatus.duplicates}</b></li>
                <li>Class balance: <b>{JSON.stringify(datasetStatus.class_balance)}</b></li>
                {(datasetStatus.preprocessing_summary || []).map((item, index) => <li key={index} className="border-t border-slate-100 pt-2">• {item}</li>)}
              </ul>
            </div>
          </div>
        </>
      )}

      <div className="flex justify-center">
        <button
          onClick={() => useSampleDataset()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold hover:bg-sky-700 transition-colors"
          disabled={loading}>
          {loading ? <span className="loader"></span> : <Database className="w-4 h-4" />}
          Use sample dataset
        </button>
      </div>
    </div>
  );
};
