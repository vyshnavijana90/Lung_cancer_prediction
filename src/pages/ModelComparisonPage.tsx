import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  LineChart,
  Line
} from 'recharts';
import {
  GitCompare,
  Award,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  HelpCircle,
  Cpu
} from 'lucide-react';
import { ModelMetadata, ModelMetrics, NavigationTab } from '../types';

interface Props {
  modelMetadata: ModelMetadata | null;
  onNavigate: (tab: NavigationTab) => void;
}

export const ModelComparisonPage: React.FC<Props> = ({ modelMetadata, onNavigate }) => {
  const [selectedConfusionModel, setSelectedConfusionModel] = useState<string>('Random Forest');

  if (!modelMetadata || modelMetadata.status !== 'trained') {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-xs">
        <Cpu className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-900 mb-1">Models Not Evaluated Yet</h3>
        <p className="text-xs text-slate-500 mb-4">
          Please run the training pipeline first to compute test-set evaluation metrics and confusion matrices.
        </p>
        <button
          onClick={() => onNavigate('model-training')}
          className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
        >
          Go to Training
        </button>
      </div>
    );
  }

  const results = modelMetadata.evaluation_results;

  // Comparison Bar Chart Data
  const comparisonData = (Object.entries(results) as [string, ModelMetrics][]).map(([model, m]) => ({
    model,
    Accuracy: Number((m.accuracy * 100).toFixed(1)),
    Precision: Number((m.precision * 100).toFixed(1)),
    Recall: Number((m.recall * 100).toFixed(1)),
    F1: Number((m.f1 * 100).toFixed(1)),
    ROCAUC: m.roc_auc ? Number((m.roc_auc * 100).toFixed(1)) : 0,
  }));

  const activeConfusion = results[selectedConfusionModel] || results['Random Forest'];
  const breakdown = activeConfusion?.confusion_breakdown;

  // Aggregate ROC curves for all models into single dataset for plotting
  // Find longest roc_curve
  const rocPlotData = [];
  const maxPoints = 25;
  for (let i = 0; i < maxPoints; i++) {
    const point: any = { step: i };
    for (const [name, metrics] of Object.entries(results) as [string, ModelMetrics][]) {
      if (metrics.roc_curve && metrics.roc_curve.length > 0) {
        const idx = Math.min(Math.floor((i / (maxPoints - 1)) * (metrics.roc_curve.length - 1)), metrics.roc_curve.length - 1);
        point[`${name}_fpr`] = metrics.roc_curve[idx].fpr;
        point[`${name}_tpr`] = metrics.roc_curve[idx].tpr;
      }
    }
    rocPlotData.push(point);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">Model Evaluation & Benchmark</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
              Stratified Test Set (n={modelMetadata.test_records})
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900">Multi-Model Comparative Analysis</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Empirical comparison across Logistic Regression, Random Forest, and XGBoost using genuine evaluation metrics.
          </p>
        </div>

        <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
          <Award className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Selected Model: <strong>{modelMetadata.selected_model}</strong>
          </span>
        </div>
      </div>

      {/* Primary Benchmark Table (Required in STEP 12) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900">Comprehensive Performance Benchmark</h3>
          <span className="text-xs text-slate-400">Strictly computed from unseen test data</span>
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Model Architecture</th>
                <th className="py-3 px-4 text-right">Accuracy</th>
                <th className="py-3 px-4 text-right">Precision</th>
                <th className="py-3 px-4 text-right">Recall (Sensitivity)</th>
                <th className="py-3 px-4 text-right">F1-Score</th>
                <th className="py-3 px-4 text-right">ROC-AUC</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Object.entries(results) as [string, ModelMetrics][]).map(([name, m]) => {
                const isSelected = name === modelMetadata.selected_model;
                return (
                  <tr key={name} className={isSelected ? 'bg-sky-50/60 font-semibold' : 'hover:bg-slate-50/60'}>
                    <td className="py-3.5 px-4 text-slate-900 flex items-center gap-2">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          name === 'Logistic Regression'
                            ? 'bg-sky-500'
                            : name === 'Random Forest'
                            ? 'bg-indigo-500'
                            : 'bg-violet-500'
                        }`}
                      />
                      <span>{name}</span>
                      {isSelected && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold uppercase">
                          Selected Model
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">{(m.accuracy * 100).toFixed(2)}%</td>
                    <td className="py-3.5 px-4 text-right font-mono">{(m.precision * 100).toFixed(2)}%</td>
                    <td className="py-3.5 px-4 text-right font-mono">{(m.recall * 100).toFixed(2)}%</td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-slate-950 text-sm">
                      {(m.f1 * 100).toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      {m.roc_auc ? `${(m.roc_auc * 100).toFixed(2)}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                        Trained & Verified
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selection Explanation Box */}
        <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed">
          <p className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" />
            Model Selection Criterion & Decision Logic:
          </p>
          <p>{modelMetadata.selection_rationale}</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Metric Bar Comparison */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Multi-Metric Side-by-Side Comparison</h3>
          <p className="text-xs text-slate-500 mb-4">Metrics normalized to 0–100% scale</p>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="model" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Accuracy" fill="#0284c7" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Precision" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Recall" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="F1" fill="#6366f1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ROCAUC" fill="#ec4899" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Confusion Matrix Visualizer */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Confusion Matrix Analysis</h3>
              <p className="text-xs text-slate-500">Test sample classification breakdown</p>
            </div>
            <select
              value={selectedConfusionModel}
              onChange={(e) => setSelectedConfusionModel(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold focus:outline-none"
            >
              {Object.keys(results).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {breakdown && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto my-3 text-center">
                {/* True Negatives */}
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                    True Negatives (TN)
                  </span>
                  <p className="text-2xl font-black text-emerald-900 font-mono mt-0.5">
                    {breakdown.true_negatives}
                  </p>
                  <span className="text-[10px] text-emerald-700">Correctly predicted NO</span>
                </div>

                {/* False Positives */}
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                  <span className="text-[10px] font-bold text-amber-800 uppercase block">
                    False Positives (FP)
                  </span>
                  <p className="text-2xl font-black text-amber-900 font-mono mt-0.5">
                    {breakdown.false_positives}
                  </p>
                  <span className="text-[10px] text-amber-700">Type I Error (False Alarm)</span>
                </div>

                {/* False Negatives */}
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl">
                  <span className="text-[10px] font-bold text-rose-800 uppercase block">
                    False Negatives (FN)
                  </span>
                  <p className="text-2xl font-black text-rose-900 font-mono mt-0.5">
                    {breakdown.false_negatives}
                  </p>
                  <span className="text-[10px] text-rose-700">Type II Error (Missed Risk)</span>
                </div>

                {/* True Positives */}
                <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl">
                  <span className="text-[10px] font-bold text-sky-800 uppercase block">
                    True Positives (TP)
                  </span>
                  <p className="text-2xl font-black text-sky-900 font-mono mt-0.5">
                    {breakdown.true_positives}
                  </p>
                  <span className="text-[10px] text-sky-700">Correctly predicted YES</span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-600 flex justify-between">
                <span>Total Test Instances: <strong>{modelMetadata.test_records}</strong></span>
                <span>Accuracy: <strong>{((activeConfusion.accuracy) * 100).toFixed(2)}%</strong></span>
                <span>Sensitivity (Recall): <strong>{((activeConfusion.recall) * 100).toFixed(2)}%</strong></span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
