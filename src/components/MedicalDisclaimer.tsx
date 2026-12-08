import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface Props {
  compact?: boolean;
}

export const MedicalDisclaimer: React.FC<Props> = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>
          <strong>Academic Disclaimer:</strong> Predictions are based on machine learning patterns from the survey dataset and do not constitute a medical diagnosis.
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 bg-amber-50/70 border border-amber-200/80 text-amber-950 p-4 rounded-xl text-sm leading-relaxed">
      <div className="p-1 bg-amber-100 rounded-lg shrink-0 mt-0.5 text-amber-700">
        <ShieldAlert className="w-4 h-4" />
      </div>
      <div>
        <p className="font-semibold text-amber-900 mb-0.5">Academic & Research Notice</p>
        <p className="text-amber-800 text-xs sm:text-sm">
          This application is developed for academic and research purposes under faculty supervision. Predictions are based on patterns learned from the supplied Kaggle survey dataset and should not be considered a clinical medical diagnosis or a substitute for professional healthcare consultation.
        </p>
      </div>
    </div>
  );
};
