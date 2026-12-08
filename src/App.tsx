import React, { useEffect, useState } from 'react';
import {
  fetchDatasetStats,
  fetchModelStatus,
  fetchPredictionHistory,
  resetDynamicDataset
} from './api';
import {
  DatasetStats,
  ModelMetadata,
  NavigationTab,
  PredictionHistoryItem,
  PredictionResult
} from './types';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { PredictionPage } from './pages/PredictionPage';
import { DatasetAnalysisPage } from './pages/DatasetAnalysisPage';
import { ModelTrainingPage } from './pages/ModelTrainingPage';
import { ModelComparisonPage } from './pages/ModelComparisonPage';
import { ExplainableAIPage } from './pages/ExplainableAIPage';
import { PredictionHistoryPage } from './pages/PredictionHistoryPage';
import { AboutPage } from './pages/AboutPage';
import { Activity } from 'lucide-react';
import { UploadPage, DatasetStatus } from './pages/UploadPage';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('upload');
  const [datasetStats, setDatasetStats] = useState<DatasetStats | null>(null);
  const [modelMetadata, setModelMetadata] = useState<ModelMetadata | null>(null);
  const [predictionHistory, setPredictionHistory] = useState<PredictionHistoryItem[]>([]);
  const [lastPrediction, setLastPrediction] = useState<PredictionResult | null>(null);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [datasetStatus, setDatasetStatus] = useState<DatasetStatus | null>(null);

  const loadAllData = async () => {
    try {
      const [stats, status, history] = await Promise.all([
        fetchDatasetStats().catch((err) => {
          console.error('Error loading dataset stats:', err);
          return null;
        }),
        fetchModelStatus().catch((err) => {
          console.error('Error loading model status:', err);
          return null;
        }),
        fetchPredictionHistory(50).catch((err) => {
          console.error('Error loading history:', err);
          return [];
        }),
      ]);

      if (stats) setDatasetStats(stats);
      if (status) setModelMetadata(status.metadata);
      if (history) setPredictionHistory(history);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    fetch('/api/dynamic/status')
      .then((res) => res.json())
      .then((status) => {
        if (status.status === 'ready' || status.status === 'needs_target') {
          setDatasetStatus(status);
          localStorage.setItem('lung-dataset-status', JSON.stringify(status));
        } else {
          setDatasetStatus(null);
          localStorage.removeItem('lung-dataset-status');
        }
      })
      .catch(() => setDatasetStatus(null));
  }, []);

  const handlePredictionSuccess = (res: PredictionResult) => {
    setLastPrediction(res);
    // Refresh history
    fetchPredictionHistory(50).then((items) => setPredictionHistory(items)).catch(() => {});
  };

  const handleTrainingComplete = (newMetadata: ModelMetadata) => {
    setModelMetadata(newMetadata);
  };

  const handleDatasetLoaded = (status: DatasetStatus) => {
    setDatasetStatus(status);
    localStorage.setItem('lung-dataset-status', JSON.stringify(status));
  };

  const handleDatasetReset = () => {
    if (!window.confirm('Delete the uploaded dataset, generated files and dynamic models?')) return;
    resetDynamicDataset()
      .then(() => {
        setDatasetStatus(null);
        setModelMetadata(null);
        setPredictionHistory([]);
        localStorage.removeItem('lung-dataset-status');
      })
      .catch(() => {});
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans antialiased selection:bg-sky-500 selection:text-white">
      {/* Top Navigation & Status */}
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        modelsTrained={!!modelMetadata && modelMetadata.status === 'trained'}
        selectedModelName={modelMetadata?.selected_model}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {initialLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh]">
            <Activity className="w-10 h-10 text-sky-600 animate-spin mb-3" />
            <p className="text-sm font-bold text-slate-800">Initializing Machine Learning Pipeline...</p>
            <p className="text-xs text-slate-500">Checking dataset and serialized model artifacts</p>
          </div>
        ) : (
          <>
            {activeTab === 'upload' && (
              <UploadPage
                datasetStatus={datasetStatus}
                onDatasetLoaded={handleDatasetLoaded}
                onReset={handleDatasetReset}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardPage
                datasetStats={datasetStats}
                modelMetadata={modelMetadata}
                recentPredictions={predictionHistory}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'prediction' && (
              <PredictionPage
                modelMetadata={modelMetadata}
                onPredictionSuccess={handlePredictionSuccess}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'dataset-analysis' && (
              <DatasetAnalysisPage datasetStats={datasetStats} />
            )}

            {activeTab === 'model-training' && (
              <ModelTrainingPage
                modelMetadata={modelMetadata}
                onTrainingComplete={handleTrainingComplete}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'model-comparison' && (
              <ModelComparisonPage
                modelMetadata={modelMetadata}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'explainable-ai' && (
              <ExplainableAIPage
                modelMetadata={modelMetadata}
                lastPrediction={lastPrediction}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'prediction-history' && (
              <PredictionHistoryPage
                predictions={predictionHistory}
                onRefresh={loadAllData}
              />
            )}

            {activeTab === 'about' && <AboutPage />}
          </>
        )}
      </main>

      {/* Institutional Academic Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 px-4 sm:px-6 mt-12 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-left">
            <p className="font-bold text-slate-800">
              Lung Cancer Prediction Using Machine Learning
            </p>
            <p className="text-[11px] text-slate-500">
              Predictive Healthcare Analytics & Clinical Risk Modeling Platform
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="font-mono text-slate-600">scikit-learn • XGBoost • SHAP</span>
            <span className="text-slate-300">|</span>
            <span>Survey Dataset: 309 Samples</span>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => setActiveTab('about')}
              className="text-sky-600 hover:text-sky-800 font-semibold underline"
            >
              Methodology & Notes
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
