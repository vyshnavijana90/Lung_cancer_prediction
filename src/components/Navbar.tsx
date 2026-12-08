import React from 'react';
import {
  LayoutDashboard,
  Stethoscope,
  BarChart3,
  Cpu,
  GitCompare,
  Lightbulb,
  History,
  Info,
  Activity,
  CheckCircle2,
  AlertCircle,
  UploadCloud
} from 'lucide-react';
import { NavigationTab } from '../types';

interface Props {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  modelsTrained: boolean;
  selectedModelName?: string;
}

export const Navbar: React.FC<Props> = ({
  activeTab,
  onTabChange,
  modelsTrained,
  selectedModelName,
}) => {
  const tabs: Array<{ id: NavigationTab; label: string; icon: React.ReactNode }> = [
    { id: 'upload', label: 'Upload Dataset', icon: <UploadCloud className="w-4 h-4" /> },
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'prediction', label: 'Prediction', icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'dataset-analysis', label: 'Dataset Analysis', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'model-training', label: 'Model Training', icon: <Cpu className="w-4 h-4" /> },
    { id: 'model-comparison', label: 'Model Comparison', icon: <GitCompare className="w-4 h-4" /> },
    { id: 'explainable-ai', label: 'Explainable AI', icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'prediction-history', label: 'Prediction History', icon: <History className="w-4 h-4" /> },
    { id: 'about', label: 'About', icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
      {/* Top institution & project identity banner */}
      <div className="border-b border-slate-100 px-4 sm:px-6 py-2.5 bg-slate-900 text-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400 font-black text-xs">
            <Activity className="w-4 h-4" />
          </div>
            <h1 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
              Lung Cancer Prediction Using Machine Learning
            </h1>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {modelsTrained ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Models Trained</span>
              {selectedModelName && (
                <span className="font-semibold text-white ml-1 border-l border-emerald-500/30 pl-1.5">
                  {selectedModelName}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Not Trained Yet</span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation tabs */}
      <nav className="px-4 sm:px-6 flex overflow-x-auto no-scrollbar gap-1 py-1.5 bg-white">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap transition-all duration-150 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
