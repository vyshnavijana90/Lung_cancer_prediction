import { DatasetStats, ModelMetadata, PredictionHistoryItem, PredictionResult } from './types';

export async function fetchModelStatus(): Promise<{
  models_exist: boolean;
  dataset_exists: boolean;
  metadata: ModelMetadata | null;
}> {
  const res = await fetch('/api/model-status');
  if (!res.ok) throw new Error(`Status check failed: ${res.statusText}`);
  return res.json();
}

export async function fetchDatasetStats(): Promise<DatasetStats> {
  const res = await fetch('/api/dataset-stats');
  if (!res.ok) throw new Error(`Dataset inspection failed: ${res.statusText}`);
  return res.json();
}

export async function trainModels(
  testSize: number = 0.2,
  randomState: number = 42,
  duplicateStrategy: 'keep_all' | 'drop' = 'keep_all'
): Promise<{ success: boolean; metadata: ModelMetadata; message: string }> {
  const res = await fetch('/api/dynamic/train', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      test_size: testSize,
      random_state: randomState,
      duplicate_strategy: duplicateStrategy,
    }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Training request failed: ${res.statusText}`);
  }
  return res.json();
}

export async function predictSample(
  input: Record<string, any>,
  modelName?: string
): Promise<PredictionResult> {
  const res = await fetch('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, model: modelName }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Prediction request failed: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchPredictionHistory(limit?: number): Promise<PredictionHistoryItem[]> {
  const url = limit ? `/api/predictions?limit=${limit}` : '/api/predictions';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load history: ${res.statusText}`);
  return res.json();
}

export async function trainDynamicModels(testSize = 0.2, randomState = 42): Promise<any> {
  const res = await fetch('/api/dynamic/train', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ test_size: testSize, random_state: randomState }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Dynamic training failed');
  return data;
}

export async function fetchDynamicComparison(): Promise<any> {
  const res = await fetch('/api/dynamic/compare');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Comparison request failed');
  return data;
}

export async function predictDynamic(input: Record<string, any>, modelName?: string): Promise<PredictionResult> {
  const res = await fetch('/api/dynamic/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, model: modelName }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Dynamic prediction failed');
  return data;
}

export async function resetDynamicDataset(): Promise<void> {
  await fetch('/api/dynamic/reset', { method: 'POST' });
}
