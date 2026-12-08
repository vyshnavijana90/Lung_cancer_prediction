import React from 'react';
import { Database, Filter, Cpu, CheckCircle2, Award, Stethoscope, Lightbulb, ArrowRight } from 'lucide-react';
import { NavigationTab } from '../types';

interface Props {
  activeTab?: NavigationTab;
  onSelectTab?: (tab: NavigationTab) => void;
  modelsTrained?: boolean;
}

export const WorkflowPipeline: React.FC<Props> = ({ onSelectTab, modelsTrained = false }) => {
  const steps: Array<{
    id: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    tab?: NavigationTab;
    status: 'ready' | 'pending';
  }> = [
    {
      id: 'dataset',
      title: '1. Full Dataset',
      subtitle: 'All 309 rows • 15 features',
      icon: <Database className="w-4 h-4 text-sky-600" />,
      tab: 'dataset-analysis',
      status: 'ready',
    },
    {
      id: 'preprocessing',
      title: '2. Preprocessing',
      subtitle: 'ColumnTransformer, Scaling',
      icon: <Filter className="w-4 h-4 text-indigo-600" />,
      tab: 'model-training',
      status: 'ready',
    },
    {
      id: 'training',
      title: '3. Training',
      subtitle: 'LogReg, RF, XGBoost',
      icon: <Cpu className="w-4 h-4 text-violet-600" />,
      tab: 'model-training',
      status: modelsTrained ? 'ready' : 'pending',
    },
    {
      id: 'evaluation',
      title: '4. Evaluation',
      subtitle: 'Acc, Prec, Rec, F1, ROC',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
      tab: 'model-comparison',
      status: modelsTrained ? 'ready' : 'pending',
    },
    {
      id: 'selection',
      title: '5. Selection',
      subtitle: 'Clinical F1-Score Criterion',
      icon: <Award className="w-4 h-4 text-amber-600" />,
      tab: 'model-comparison',
      status: modelsTrained ? 'ready' : 'pending',
    },
    {
      id: 'prediction',
      title: '6. Prediction',
      subtitle: 'Real Inference & Proba',
      icon: <Stethoscope className="w-4 h-4 text-blue-600" />,
      tab: 'prediction',
      status: modelsTrained ? 'ready' : 'pending',
    },
    {
      id: 'explainability',
      title: '7. Explainability',
      subtitle: 'SHAP & Feature Importance',
      icon: <Lightbulb className="w-4 h-4 text-rose-600" />,
      tab: 'explainable-ai',
      status: modelsTrained ? 'ready' : 'pending',
    },
  ];

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
        <div>
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Architecture Pipeline</span>
          <h3 className="text-base font-bold text-slate-900">End-to-End Machine Learning Workflow</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Zero Data Leakage Pipeline
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
        {steps.map((step, idx) => (
          <div key={step.id} className="relative group">
            <button
              type="button"
              onClick={() => step.tab && onSelectTab?.(step.tab)}
              className={`w-full text-left p-3 rounded-xl border transition-all duration-150 flex flex-col justify-between h-full ${
                step.status === 'ready'
                  ? 'bg-slate-50/70 hover:bg-slate-100/80 border-slate-200 hover:border-slate-300 shadow-2xs'
                  : 'bg-slate-50/30 border-dashed border-slate-200 opacity-60 hover:opacity-80'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-2">
                <div className="p-1.5 rounded-lg bg-white shadow-2xs border border-slate-200/60">
                  {step.icon}
                </div>
                {idx < steps.length - 1 && (
                  <ArrowRight className="hidden lg:block w-3.5 h-3.5 text-slate-400 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 line-clamp-1">{step.title}</p>
                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{step.subtitle}</p>
              </div>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
