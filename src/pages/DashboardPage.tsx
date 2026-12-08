import React from 'react';
import {
  FileText,
  Layers,
  Cpu,
  Award,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Stethoscope,
  BarChart3,
  GitCompare,
  Lightbulb,
  CheckCircle2,
  Clock,
  ExternalLink
} from 'lucide-react';
import { DatasetStats, ModelMetadata, ModelMetrics, NavigationTab, PredictionHistoryItem } from '../types';
import { WorkflowPipeline } from '../components/WorkflowPipeline';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

interface Props {
  datasetStats: DatasetStats | null;
  modelMetadata: ModelMetadata | null;
  recentPredictions: PredictionHistoryItem[];
  onNavigate: (tab: NavigationTab) => void;
}

export const DashboardPage: React.FC<Props> = ({
  datasetStats,
  modelMetadata,
  recentPredictions,
  onNavigate,
}) => {
  const isTrained = !!modelMetadata && modelMetadata.status === 'trained';
  const selectedModel = modelMetadata?.selected_model;
  const bestMetrics = selectedModel && modelMetadata?.evaluation_results ? modelMetadata.evaluation_results[selectedModel] : null;

  return (
    <div className="space-y-6">
      {/* Hero / Header */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-sky-400 via-transparent to-transparent" />
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Machine Learning Intelligence Platform
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
            Lung Cancer Prediction Using Machine Learning
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
            An end-to-end machine learning system for lung cancer risk prediction and model analysis. Rigorously trained on genuine survey data with scikit-learn, XGBoost, and SHAP explainability.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('prediction')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors shadow-sm"
            >
              <Stethoscope className="w-4 h-4" />
              Make Prediction
            </button>
            <button
              onClick={() => onNavigate('model-training')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm transition-colors border border-white/15"
            >
              <Cpu className="w-4 h-4" />
              Train Models
            </button>
            <button
              onClick={() => onNavigate('model-comparison')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm transition-colors border border-white/15"
            >
              <GitCompare className="w-4 h-4" />
              Compare Models
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards (All Real Metrics) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Dataset Records</span>
            <FileText className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-black text-slate-900">{datasetStats?.total_records ?? 309}</p>
          <span className="text-[10px] font-semibold text-emerald-600">All 309 rows (100%)</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Features</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900">{datasetStats?.total_features ?? 15}</p>
          <span className="text-[11px] text-slate-500">15 features + 1 target</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Models Trained</span>
            <Cpu className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-2xl font-black text-slate-900">{isTrained ? modelMetadata.models_trained.length : 0}</p>
          <span className="text-[11px] text-slate-500">LogReg, RF, XGB</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Selected Model</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-sm font-black text-slate-900 truncate" title={selectedModel || 'Pending'}>
            {selectedModel || 'Pending'}
          </p>
          <span className="text-[11px] text-slate-500">Based on F1 & Recall</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Best F1-Score</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600">
            {bestMetrics ? `${(bestMetrics.f1 * 100).toFixed(1)}%` : '—'}
          </p>
          <span className="text-[11px] text-slate-500">Unseen test data</span>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Training Status</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`w-2 h-2 rounded-full ${isTrained ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <p className="text-base font-bold text-slate-900">{isTrained ? 'Trained' : 'Not trained'}</p>
          </div>
          <span className="text-[11px] text-slate-500">Artifacts on disk</span>
        </div>
      </div>

      {/* Visual ML Pipeline */}
      <WorkflowPipeline
        onSelectTab={onNavigate}
        modelsTrained={isTrained}
      />

      {/* Grid: Quick Actions & Model Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Model Performance Snapshot */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Model Performance Summary</h3>
                <p className="text-xs text-slate-500">Evaluated on real held-out test split (Stratified, random state 42)</p>
              </div>
              <button
                onClick={() => onNavigate('model-comparison')}
                className="text-xs font-semibold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1"
              >
                View Comparison <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isTrained && modelMetadata?.evaluation_results ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Algorithm</th>
                      <th className="py-2.5 px-3 text-right">Accuracy</th>
                      <th className="py-2.5 px-3 text-right">Precision</th>
                      <th className="py-2.5 px-3 text-right">Recall</th>
                      <th className="py-2.5 px-3 text-right">F1-Score</th>
                      <th className="py-2.5 px-3 text-right">ROC-AUC</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(Object.entries(modelMetadata.evaluation_results) as [string, ModelMetrics][]).map(([name, metrics]) => {
                      const isSelected = name === modelMetadata.selected_model;
                      return (
                        <tr key={name} className={isSelected ? 'bg-sky-50/50 font-medium' : 'hover:bg-slate-50/60'}>
                          <td className="py-3 px-3 font-semibold text-slate-900 flex items-center gap-1.5">
                            {name}
                            {isSelected && (
                              <span className="text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-bold uppercase">
                                Selected
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">{(metrics.accuracy * 100).toFixed(2)}%</td>
                          <td className="py-3 px-3 text-right font-mono">{(metrics.precision * 100).toFixed(2)}%</td>
                          <td className="py-3 px-3 text-right font-mono">{(metrics.recall * 100).toFixed(2)}%</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                            {(metrics.f1 * 100).toFixed(2)}%
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {metrics.roc_auc ? `${(metrics.roc_auc * 100).toFixed(2)}%` : '—'}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              Saved
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <p className="font-semibold text-slate-800 mb-0.5">Model Selection Criteria:</p>
                  <p>{modelMetadata.selection_rationale}</p>
                </div>
              </div>
            ) : (
              <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <Cpu className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">Models have not been trained yet</p>
                <p className="text-xs text-slate-500 mb-3">Execute training on the survey dataset to generate metrics</p>
                <button
                  onClick={() => onNavigate('model-training')}
                  className="px-3.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                >
                  Go to Training Page
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions & Dataset Insights */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button
                onClick={() => onNavigate('prediction')}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 transition-all text-left text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-sky-100 text-sky-700 rounded-lg">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Make New Prediction</p>
                    <p className="text-slate-500">Enter survey symptoms for risk inference</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => onNavigate('model-training')}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all text-left text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Retrain / Tune Models</p>
                    <p className="text-slate-500">Adjust test-split & random state</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => onNavigate('explainable-ai')}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/50 transition-all text-left text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
                    <Lightbulb className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Explain Predictions (SHAP)</p>
                    <p className="text-slate-500">IEEE extension feature importance</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          {/* Dataset Breakdown preview */}
          {datasetStats && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-slate-900">Dataset Distribution</h3>
                <button
                  onClick={() => onNavigate('dataset-analysis')}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
                >
                  Full Analysis <ExternalLink className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Cancer Positive (YES):</span>
                  <span className="font-bold text-rose-600 font-mono">
                    {datasetStats.target_distribution.YES} ({((datasetStats.target_distribution.YES / datasetStats.total_records) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Cancer Negative (NO):</span>
                  <span className="font-bold text-emerald-600 font-mono">
                    {datasetStats.target_distribution.NO} ({((datasetStats.target_distribution.NO / datasetStats.total_records) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Male / Female Ratio:</span>
                  <span className="font-mono text-slate-800">
                    {datasetStats.gender_distribution.M} M / {datasetStats.gender_distribution.F} F
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-600">Age Range:</span>
                  <span className="font-mono text-slate-800">
                    {datasetStats.age_statistics.min} – {datasetStats.age_statistics.max} yrs (Mean: {datasetStats.age_statistics.mean})
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Predictions table if any exist */}
      {recentPredictions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent User Inferences</h3>
              <p className="text-xs text-slate-500">Logged directly into SQLite database</p>
            </div>
            <button
              onClick={() => onNavigate('prediction-history')}
              className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
            >
              All Predictions <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Patient Profile</th>
                  <th className="py-2.5 px-3 text-right">Probability</th>
                  <th className="py-2.5 px-3 text-center">Prediction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPredictions.slice(0, 5).map((pred) => (
                  <tr key={pred.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3 font-mono text-slate-500">#{pred.id}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                      {new Date(pred.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{pred.model_used}</td>
                    <td className="py-3 px-3 text-slate-600">
                      {pred.user_input.GENDER === 'M' ? 'Male' : 'Female'}, Age {pred.user_input.AGE}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      {(pred.probability * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          pred.predicted_class === 'YES'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {pred.predicted_class === 'YES' ? 'High Risk' : 'Low Risk'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Academic Disclaimer */}
      <MedicalDisclaimer />
    </div>
  );
};
