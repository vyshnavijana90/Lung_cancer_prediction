import React, { useState } from 'react';
import {
  History,
  Search,
  Filter,
  Eye,
  Calendar,
  User,
  Activity,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { PredictionHistoryItem } from '../types';

interface Props {
  predictions: PredictionHistoryItem[];
  onRefresh?: () => void;
}

export const PredictionHistoryPage: React.FC<Props> = ({ predictions }) => {
  const [filterClass, setFilterClass] = useState<'ALL' | 'YES' | 'NO'>('ALL');
  const [selectedRecord, setSelectedRecord] = useState<PredictionHistoryItem | null>(null);

  const filtered = predictions.filter((p) => {
    if (filterClass !== 'ALL' && p.predicted_class !== filterClass) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">
              Persistence Engine (SQLite)
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
              {predictions.length} Total Logs
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900">Prediction & Inference History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit trail of patient risk evaluations performed by trained models.
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Filter Risk:</span>
          <div className="inline-flex rounded-lg p-0.5 bg-slate-100 border border-slate-200 text-xs">
            <button
              onClick={() => setFilterClass('ALL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                filterClass === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterClass('YES')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                filterClass === 'YES' ? 'bg-rose-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              High Risk
            </button>
            <button
              onClick={() => setFilterClass('NO')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                filterClass === 'NO' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Low Risk
            </button>
          </div>
        </div>
      </div>

      {/* Predictions Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <History className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-700">No prediction history found</h4>
            <p className="text-xs text-slate-500">Run an evaluation in the Prediction tab to log records here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-100 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Demographics</th>
                  <th className="py-2.5 px-3 text-right">Probability</th>
                  <th className="py-2.5 px-3 text-center">Prediction</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono text-slate-500 font-bold">#{item.id}</td>
                    <td className="py-3 px-3 font-mono text-slate-600 text-[11px]">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{item.model_used}</td>
                    <td className="py-3 px-3 text-slate-700">
                      {item.user_input.GENDER === 'M' ? 'Male' : 'Female'}, Age {item.user_input.AGE}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      {(item.probability * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.predicted_class === 'YES'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {item.predicted_class === 'YES' ? 'High Risk' : 'Low Risk'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => setSelectedRecord(item)}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1 text-[11px]"
                      >
                        <Eye className="w-3 h-3" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <span className="text-xs font-bold text-sky-600 uppercase">Inference Audit Record</span>
                <h3 className="text-lg font-black text-slate-900">Patient Record #{selectedRecord.id}</h3>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs mb-4">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Evaluated Timestamp</span>
                <span className="font-mono font-medium text-slate-800">
                  {new Date(selectedRecord.timestamp).toLocaleString()}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Algorithm Deployed</span>
                <span className="font-bold text-slate-800">{selectedRecord.model_used}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Model Probability</span>
                <span className="font-mono font-bold text-slate-800 text-base">
                  {(selectedRecord.probability * 100).toFixed(1)}%
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Classification</span>
                <span
                  className={`inline-block mt-0.5 px-2 py-0.5 rounded text-xs font-bold ${
                    selectedRecord.predicted_class === 'YES'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {selectedRecord.predicted_class === 'YES' ? 'High Risk' : 'Low Risk'}
                </span>
              </div>
            </div>

            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Full Input Feature Payload:
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {Object.entries(selectedRecord.user_input).map(([key, val]) => (
                <div key={key} className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-[10px] text-slate-400 block truncate" title={key}>
                    {key}
                  </span>
                  <span className="font-bold text-slate-800">
                    {val === 2 ? 'Yes' : val === 1 ? 'No' : String(val)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
