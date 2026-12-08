import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell
} from 'recharts';
import {
  Lightbulb,
  ShieldCheck,
  Award,
  Sparkles,
  Info,
  HelpCircle,
  FileText,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { ModelMetadata, PredictionResult, NavigationTab } from '../types';

interface Props {
  modelMetadata: ModelMetadata | null;
  lastPrediction: PredictionResult | null;
  onNavigate: (tab: NavigationTab) => void;
}

export const ExplainableAIPage: React.FC<Props> = ({
  modelMetadata,
  lastPrediction,
  onNavigate,
}) => {
  const [selectedModel, setSelectedModel] = useState<string>(
    modelMetadata?.selected_model || 'Random Forest'
  );

  if (!modelMetadata || modelMetadata.status !== 'trained') {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-xs">
        <Lightbulb className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-900 mb-1">Explainability Artifacts Not Generated</h3>
        <p className="text-xs text-slate-500 mb-4">
          Please run model training first to compute global SHAP values and feature importances.
        </p>
        <button
          onClick={() => onNavigate('model-training')}
          className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
        >
          Train Models First
        </button>
      </div>
    );
  }

  // Global feature importances for selected model
  const importances = modelMetadata.feature_importances[selectedModel] || [];
  const chartData = importances.slice(0, 12).map((item) => ({
    feature: item.feature,
    importance: Number((item.importance * 100).toFixed(2)),
  }));

  // TreeSHAP global summary
  const shapData = (modelMetadata.shap_summary || []).slice(0, 12).map((item) => ({
    feature: item.feature,
    mean_abs_shap: Number((item.mean_abs_shap * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-rose-600 uppercase tracking-wider">
              IEEE Extension Component
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold border border-rose-200">
              SHAP & Feature Importance
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900">Explainable AI (XAI) for Lung Cancer Risk</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Interpreting machine learning predictions with global SHAP summary and local sample factor contributions.
          </p>
        </div>
      </div>

      {/* Critical Scientific Disclaimer Notice (Required in STEP 10) */}
      <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl text-xs text-sky-950 flex items-start gap-3">
        <div className="p-1.5 bg-sky-100 text-sky-700 rounded-lg shrink-0 mt-0.5">
          <Info className="w-4 h-4" />
        </div>
        <div className="leading-relaxed">
          <h4 className="font-bold text-sky-900 mb-0.5">
            Important Scientific Distinction: Statistical Association vs. Medical Causation
          </h4>
          <p className="text-sky-800">
            Explainable AI describes how heavily the mathematical model relied on a feature to formulate its statistical output. For example, the system will state:{' '}
            <strong>"Smoking was an important feature in this model's prediction"</strong> rather than making clinical claims such as{' '}
            <em>"Smoking caused the cancer"</em>. High model importance reflects correlation in the survey data, not individual etiology.
          </p>
        </div>
      </div>

      {/* Grid: Global Explanations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SHAP Summary (TreeSHAP) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Global SHAP (TreeExplainer)</h3>
              <p className="text-xs text-slate-500">Mean absolute SHAP impact across the test cohort</p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-mono font-bold">
              TreeSHAP
            </span>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shapData} layout="vertical" margin={{ top: 5, right: 30, left: 90, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="feature" type="category" tick={{ fontSize: 10 }} interval={0} />
                <Tooltip
                  formatter={(val: any) => [`${val}`, 'Mean |SHAP| Score']}
                  contentStyle={{ backgroundColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="mean_abs_shap" name="Mean |SHAP|" fill="#e11d48" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Algorithm Specific Feature Importance */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Model Feature Importance</h3>
              <p className="text-xs text-slate-500">
                {selectedModel === 'Logistic Regression'
                  ? 'Normalized |coefficients|'
                  : 'Gini / Gain Impurity Reduction'}
              </p>
            </div>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold focus:outline-none"
            >
              {modelMetadata.models_trained.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 90, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" unit="%" tick={{ fontSize: 10 }} />
                <YAxis dataKey="feature" type="category" tick={{ fontSize: 10 }} interval={0} />
                <Tooltip
                  formatter={(val: any) => [`${val}%`, 'Relative Importance']}
                  contentStyle={{ backgroundColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="importance" name="Importance %" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Individual Explanation (Local SHAP Contribution for Latest Sample) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Individual Sample Explanation (Local Attribution)</h3>
            <p className="text-xs text-slate-500">
              Feature-by-feature contribution indicating risk elevation (+) or protective attenuation (-)
            </p>
          </div>

          {lastPrediction ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-mono">
                Sample #{lastPrediction.id ?? 'Active'}:
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  lastPrediction.prediction === 'YES'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {lastPrediction.prediction === 'YES' ? 'High Risk' : 'Low Risk'} (
                {(lastPrediction.probability * 100).toFixed(1)}%)
              </span>
            </div>
          ) : (
            <button
              onClick={() => onNavigate('prediction')}
              className="text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              Generate a Prediction to view individual breakdown →
            </button>
          )}
        </div>

        {lastPrediction && lastPrediction.feature_contributions.length > 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lastPrediction.feature_contributions.slice(0, 9).map((factor, idx) => {
                const isRisk = factor.direction === 'increases_risk';
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border ${
                      isRisk ? 'bg-rose-50/50 border-rose-200' : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-bold text-slate-900">{factor.feature}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          isRisk ? 'bg-rose-200 text-rose-900' : 'bg-emerald-200 text-emerald-900'
                        }`}
                      >
                        {isRisk ? `+${factor.impact}` : `${factor.impact}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {factor.feature} was an important feature in this model's prediction.
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-xs text-slate-500 mb-2">
              No recent prediction in current session. Enter symptoms in the Prediction page to inspect individual SHAP contributions.
            </p>
            <button
              onClick={() => onNavigate('prediction')}
              className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Go to Prediction Page
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
