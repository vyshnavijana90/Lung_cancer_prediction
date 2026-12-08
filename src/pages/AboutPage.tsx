import React from 'react';
import {
  GraduationCap,
  BookOpen,
  Database,
  Cpu,
  Layers,
  Award,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  FileCode2
} from 'lucide-react';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Hero Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2 mb-2 text-sky-600">
          <GraduationCap className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Machine Learning Intelligence Platform
          </span>
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-3">
          Lung Cancer Prediction Using Machine Learning
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
          A production-grade, end-to-end predictive healthcare analytics platform. The system strictly employs reproducible machine learning, empirical metric evaluation without data fabrication, and explainable AI.
        </p>
      </div>

      {/* Specifications Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Project Objectives */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600" />
            Project Objectives
          </h3>
          <ul className="space-y-2 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Predict lung cancer risk using the supplied Kaggle survey dataset.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Analyze lifestyle (smoking, alcohol, peer pressure) and symptomatic factors (coughing, wheezing, chest pain).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Train, evaluate, and benchmark multiple ML architectures (Logistic Regression, Random Forest, XGBoost).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Select the optimal clinical model based on balanced F1-score and recall on held-out test data.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Provide explainability through SHAP (TreeSHAP) as an IEEE-extension feature.</span>
            </li>
          </ul>
        </div>

        {/* Dataset Reference */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-600" />
            Dataset Source & Attributes
          </h3>
          <div className="text-xs text-slate-600 space-y-2">
            <p>
              <strong>Dataset:</strong> Survey Lung Cancer Dataset
            </p>
            <p className="flex items-center gap-1.5">
              <strong>Source:</strong>
              <a
                href="https://www.kaggle.com/datasets/mysarahmadbhat/lung-cancer"
                target="_blank"
                rel="noreferrer"
                className="text-sky-600 hover:text-sky-700 underline inline-flex items-center gap-1"
              >
                Kaggle (mysarahmadbhat)
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
            <p>
              <strong>Dimensions:</strong> 309 records × 16 columns (15 predictors + 1 target)
            </p>
            <p>
              <strong>Attributes:</strong> GENDER, AGE, SMOKING, YELLOW_FINGERS, ANXIETY, PEER_PRESSURE, CHRONIC DISEASE, FATIGUE, ALLERGY, WHEEZING, ALCOHOL CONSUMING, COUGHING, SHORTNESS OF BREATH, SWALLOWING DIFFICULTY, CHEST PAIN.
            </p>
            <p>
              <strong>Target:</strong> LUNG_CANCER (Binary: YES / NO).
            </p>
          </div>
        </div>
      </div>

      {/* Algorithms and Architecture */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-violet-600" />
          Machine Learning Pipeline Architecture
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <h4 className="font-bold text-slate-900 mb-1">1. Logistic Regression</h4>
            <p className="text-slate-500">
              Parametric generalized linear baseline using L2 regularization and sigmoid activation. Demonstrates high interpretability with odds ratios.
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <h4 className="font-bold text-slate-900 mb-1">2. Random Forest</h4>
            <p className="text-slate-500">
              Bagging ensemble of 100 de-correlated decision trees. Reduces variance, captures non-linear symptom interactions without overfitting.
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <h4 className="font-bold text-slate-900 mb-1">3. XGBoost</h4>
            <p className="text-slate-500">
              Extreme Gradient Boosting framework optimizing regularized objective functions with second-order Taylor approximations.
            </p>
          </div>
        </div>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1.5">
          <p className="font-bold text-slate-900">Zero Data-Leakage & Serialization Pipeline:</p>
          <p>
            • Feature transformations (StandardScaler on continuous age, OneHotEncoder on gender, and binary encoding) are bundled inside a fitted scikit-learn <code>ColumnTransformer</code>.
          </p>
          <p>
            • Model weights and pipelines are serialized as <code>.joblib</code> artifacts under <code>models/</code> and loaded during API inference requests.
          </p>
          <p>
            • Feature attribution utilizes Lundberg & Lee's TreeSHAP algorithm to compute mathematically consistent local Shapley values.
          </p>
        </div>
      </div>

      {/* Academic Disclaimer */}
      <MedicalDisclaimer />
    </div>
  );
};
