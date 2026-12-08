import React, { useState } from 'react';
import {
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Activity,
  Cpu,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Info
} from 'lucide-react';
import { ModelMetadata, PredictionResult, NavigationTab } from '../types';
import { predictSample } from '../api';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

interface Props {
  modelMetadata: ModelMetadata | null;
  onPredictionSuccess?: (res: PredictionResult) => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const PredictionPage: React.FC<Props> = ({
  modelMetadata,
  onPredictionSuccess,
  onNavigate,
}) => {
  const isTrained = !!modelMetadata && modelMetadata.status === 'trained';
  const defaultModel = modelMetadata?.selected_model || 'Random Forest';

  const [selectedModel, setSelectedModel] = useState<string>(defaultModel);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);

  // 15 Actual features from Kaggle survey dataset
  const [formData, setFormData] = useState({
    GENDER: 'M',
    AGE: 62,
    SMOKING: 2, // 2=YES, 1=NO
    YELLOW_FINGERS: 2,
    ANXIETY: 1,
    PEER_PRESSURE: 1,
    'CHRONIC DISEASE': 2,
    FATIGUE: 2,
    ALLERGY: 1,
    WHEEZING: 2,
    'ALCOHOL CONSUMING': 2,
    COUGHING: 2,
    'SHORTNESS OF BREATH': 2,
    'SWALLOWING DIFFICULTY': 1,
    'CHEST PAIN': 2,
  });

  const binaryFeatures: Array<{ key: string; label: string; category: string }> = [
    { key: 'SMOKING', label: 'Smoking History', category: 'Behavioral Factor' },
    { key: 'YELLOW_FINGERS', label: 'Yellow Fingers (Nicotine Staining)', category: 'Physical Sign' },
    { key: 'ANXIETY', label: 'Anxiety Symptoms', category: 'Psychological' },
    { key: 'PEER_PRESSURE', label: 'Peer Pressure (Social Habit)', category: 'Social Factor' },
    { key: 'CHRONIC DISEASE', label: 'Chronic Respiratory Disease', category: 'Medical History' },
    { key: 'FATIGUE', label: 'Fatigue & Lethargy', category: 'General Symptom' },
    { key: 'ALLERGY', label: 'Allergies', category: 'Immunological' },
    { key: 'WHEEZING', label: 'Wheezing Sound', category: 'Respiratory Symptom' },
    { key: 'ALCOHOL CONSUMING', label: 'Alcohol Consumption', category: 'Behavioral Factor' },
    { key: 'COUGHING', label: 'Persistent Coughing', category: 'Respiratory Symptom' },
    { key: 'SHORTNESS OF BREATH', label: 'Shortness of Breath (Dyspnea)', category: 'Respiratory Symptom' },
    { key: 'SWALLOWING DIFFICULTY', label: 'Swallowing Difficulty (Dysphagia)', category: 'Upper Respiratory' },
    { key: 'CHEST PAIN', label: 'Chest Pain', category: 'Thoracic Symptom' },
  ];

  const handlePreset = (type: 'high_risk' | 'low_risk' | 'moderate') => {
    if (type === 'high_risk') {
      setFormData({
        GENDER: 'M',
        AGE: 68,
        SMOKING: 2,
        YELLOW_FINGERS: 2,
        ANXIETY: 2,
        PEER_PRESSURE: 2,
        'CHRONIC DISEASE': 2,
        FATIGUE: 2,
        ALLERGY: 2,
        WHEEZING: 2,
        'ALCOHOL CONSUMING': 2,
        COUGHING: 2,
        'SHORTNESS OF BREATH': 2,
        'SWALLOWING DIFFICULTY': 2,
        'CHEST PAIN': 2,
      });
    } else if (type === 'low_risk') {
      setFormData({
        GENDER: 'F',
        AGE: 34,
        SMOKING: 1,
        YELLOW_FINGERS: 1,
        ANXIETY: 1,
        PEER_PRESSURE: 1,
        'CHRONIC DISEASE': 1,
        FATIGUE: 1,
        ALLERGY: 1,
        WHEEZING: 1,
        'ALCOHOL CONSUMING': 1,
        COUGHING: 1,
        'SHORTNESS OF BREATH': 1,
        'SWALLOWING DIFFICULTY': 1,
        'CHEST PAIN': 1,
      });
    } else {
      setFormData({
        GENDER: 'F',
        AGE: 55,
        SMOKING: 2,
        YELLOW_FINGERS: 1,
        ANXIETY: 2,
        PEER_PRESSURE: 1,
        'CHRONIC DISEASE': 1,
        FATIGUE: 2,
        ALLERGY: 1,
        WHEEZING: 1,
        'ALCOHOL CONSUMING': 1,
        COUGHING: 1,
        'SHORTNESS OF BREATH': 2,
        'SWALLOWING DIFFICULTY': 1,
        'CHEST PAIN': 1,
      });
    }
    setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTrained) return;

    setLoading(true);
    setError(null);

    try {
      const pred = await predictSample(formData, selectedModel);
      setResult(pred);
      onPredictionSuccess?.(pred);
    } catch (err: any) {
      setError(err.message || 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isTrained) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white border border-amber-200 rounded-3xl p-8 text-center shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-4">
          <Cpu className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 mb-2">Models Not Trained Yet</h3>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          Models have not been trained yet. Please train the models before making a prediction. The system strictly uses genuine saved artifacts (joblib) and does not use fake fallback values.
        </p>
        <button
          onClick={() => onNavigate('model-training')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
        >
          <Cpu className="w-4 h-4" />
          Train Models on Survey Dataset
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">Clinical Feature Form</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
              15 Actual Survey Attributes
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900">Patient Risk Inference</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Provide actual survey responses. The system applies the fitted ColumnTransformer pipeline and saved model.
          </p>
        </div>

        {/* Demo Preset buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Demo Presets:</span>
          <button
            type="button"
            onClick={() => handlePreset('high_risk')}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
          >
            High Risk Case
          </button>
          <button
            type="button"
            onClick={() => handlePreset('low_risk')}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
          >
            Low Risk Case
          </button>
          <button
            type="button"
            onClick={() => handlePreset('moderate')}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
          >
            Borderline Case
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Column */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
            {/* Algorithm Selector */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Select Inference Model
              </label>
              <div className="grid grid-cols-3 gap-2">
                {modelMetadata?.models_trained.map((modelName) => {
                  const isSelected = selectedModel === modelName;
                  const isBest = modelMetadata.selected_model === modelName;
                  return (
                    <button
                      key={modelName}
                      type="button"
                      onClick={() => setSelectedModel(modelName)}
                      className={`p-2.5 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'bg-white border-slate-900 ring-2 ring-slate-900/10 shadow-xs'
                          : 'bg-white/60 border-slate-200 hover:bg-white text-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-900">{modelName}</span>
                        {isBest && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                            Best
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">
                        F1: {(modelMetadata.evaluation_results[modelName]?.f1 * 100).toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Demographics */}
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">1. Demographic Profile</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    value={formData.GENDER}
                    onChange={(e) => setFormData({ ...formData, GENDER: e.target.value as 'M' | 'F' })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="M">Male (M)</option>
                    <option value="F">Female (F)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Age <span className="text-slate-400 font-normal">({formData.AGE} years)</span>
                  </label>
                  <input
                    type="number"
                    min={18}
                    max={100}
                    value={formData.AGE}
                    onChange={(e) => setFormData({ ...formData, AGE: parseInt(e.target.value) || 50 })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* Symptoms & Behaviors (13 features in dataset) */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  2. Lifestyle & Clinical Symptoms
                </h3>
                <span className="text-[11px] text-slate-400">Dataset standard: 1=No, 2=Yes</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {binaryFeatures.map(({ key, label, category }) => {
                  const val = (formData as any)[key] === 2;
                  return (
                    <div
                      key={key}
                      className={`p-3 rounded-xl border transition-colors flex items-center justify-between ${
                        val ? 'bg-sky-50/60 border-sky-200' : 'bg-slate-50/40 border-slate-200'
                      }`}
                    >
                      <div className="pr-2">
                        <span className="text-[10px] text-slate-400 block">{category}</span>
                        <span className="text-xs font-semibold text-slate-800">{label}</span>
                      </div>

                      <div className="inline-flex rounded-lg p-0.5 bg-slate-200/80 shrink-0">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, [key]: 1 })}
                          className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                            !val ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, [key]: 2 })}
                          className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                            val ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Yes
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-sm"
              >
                {loading ? (
                  <>
                    <Activity className="w-4 h-4 animate-spin" />
                    Executing Real ML Pipeline...
                  </>
                ) : (
                  <>
                    <Stethoscope className="w-4 h-4" />
                    Generate Prediction ({selectedModel})
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handlePreset('low_risk')}
                className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                title="Reset Form"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Prediction Result Column */}
        <div className="lg:col-span-5 space-y-6">
          {result ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inference Result</span>
                <span className="text-xs font-mono text-slate-400">
                  {new Date(result.timestamp).toLocaleTimeString()}
                </span>
              </div>

              {/* Main Classification Banner */}
              <div
                className={`p-5 rounded-2xl border text-center ${
                  result.prediction === 'YES'
                    ? 'bg-rose-50 border-rose-200 text-rose-950'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase mb-2 bg-white/80 shadow-2xs">
                  {result.prediction === 'YES' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  <span>{result.risk_level}</span>
                </div>

                <h3 className="text-2xl font-black tracking-tight mb-1">
                  {result.prediction === 'YES' ? 'Lung Cancer Risk Detected' : 'Low Lung Cancer Risk'}
                </h3>
                <p className="text-xs opacity-80">
                  Predicted Class: <strong className="font-mono">{result.prediction}</strong>
                </p>

                {/* Probability Meter */}
                <div className="mt-4 pt-4 border-t border-black/5">
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>Model Confidence (Probability of Positive):</span>
                    <span className="font-mono text-base font-black">
                      {(result.probability * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-black/10 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        result.probability >= 0.65
                          ? 'bg-rose-600'
                          : result.probability >= 0.40
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.max(5, result.probability * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Model details */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase">Active Model</span>
                  <span className="font-bold text-slate-800">{result.model}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase">Saved To DB</span>
                  <span className="font-bold text-slate-800 font-mono">Record #{result.id ?? 'Logged'}</span>
                </div>
              </div>

              {/* Top Local Feature Contributions (SHAP) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                    Top Influencing Factors
                  </h4>
                  <button
                    onClick={() => onNavigate('explainable-ai')}
                    className="text-[11px] text-sky-600 hover:text-sky-700 font-semibold"
                  >
                    Full SHAP Analysis →
                  </button>
                </div>

                <div className="space-y-2">
                  {result.top_contributing_factors.map((item, idx) => (
                    <div key={idx} className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-medium text-slate-800">{item.feature}</span>
                        <span
                          className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded ${
                            item.direction === 'increases_risk'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.direction === 'increases_risk' ? '+ Risk factor' : '- Protective factor'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {item.feature} was an important feature in this model's prediction.
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* How this prediction was generated (Required in STEP 9) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-slate-600" />
                  How this prediction was generated:
                </h4>
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-medium py-1">
                  <span className="p-1.5 bg-white rounded border border-slate-200">User Input</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                  <span className="p-1.5 bg-white rounded border border-slate-200">Saved Pipeline</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                  <span className="p-1.5 bg-white rounded border border-slate-200">{result.model}</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                  <span className="p-1.5 bg-white rounded border border-slate-200 font-bold text-slate-900">
                    {result.prediction}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                  Raw categorical and numeric values were transformed via the saved scikit-learn ColumnTransformer, passed into the joblib-serialized model weights, and evaluated using sigmoid / decision-tree probability scoring.
                </p>
              </div>

              <MedicalDisclaimer compact />
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-xs flex flex-col items-center justify-center min-h-[420px]">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
                <Stethoscope className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800 mb-1">Ready for Inference</h3>
              <p className="text-xs text-slate-500 max-w-xs mb-4">
                Select features on the left or click a demo preset, then click "Generate Prediction" to run the real trained model.
              </p>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs text-slate-600 w-full max-w-xs space-y-1">
                <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Pipeline Verified:</span>
                </div>
                <p>• Model: {selectedModel}</p>
                <p>• Pipeline: ColumnTransformer</p>
                <p>• Database: SQLite predictions.db</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
