export type NavigationTab =
  | 'upload'
  | 'dashboard'
  | 'prediction'
  | 'dataset-analysis'
  | 'model-training'
  | 'model-comparison'
  | 'explainable-ai'
  | 'prediction-history'
  | 'about';

export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number | null;
  confusion_matrix: number[][];
  confusion_breakdown: {
    true_negatives: number;
    false_positives: number;
    false_negatives: number;
    true_positives: number;
  };
  classification_report: Record<string, any>;
  roc_curve: Array<{ fpr: number; tpr: number }>;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
  raw_coef?: number;
}

export interface ShapSummaryItem {
  feature: string;
  mean_abs_shap: number;
}

export interface DataFlowAudit {
  full_csv_loaded: {
    source_file: string;
    total_rows_loaded: number;
    total_columns_loaded: number;
    sampling_used: boolean;
    sample_description: string;
  };
  dataset_validation: {
    validation_status: string;
    columns_validated: number;
    expected_features_present: boolean;
    target_column_present: boolean;
    total_missing_values_detected: number;
    missing_values_per_column: Record<string, number>;
    data_types: Record<string, string>;
  };
  handling_missing_and_duplicates: {
    duplicate_rows_detected: number;
    duplicate_strategy_applied: string;
    duplicate_handling_rationale: string;
    total_rows_retained_for_ml: number;
  };
  feature_target_separation: {
    feature_matrix_shape: [number, number];
    feature_columns: string[];
    target_column: string;
    target_distribution: { YES: number; NO: number };
    positive_class_percentage: number;
  };
  train_test_split?: {
    split_strategy: string;
    test_size_requested: number;
    random_state: number;
    total_instances: number;
    train_instances_count: number;
    test_instances_count: number;
    train_percentage: number;
    test_percentage: number;
    train_class_distribution: { YES: number; NO: number };
    test_class_distribution: { YES: number; NO: number };
  };
  training_set?: {
    training_instances_fitted: number;
    features_count: number;
    features_list: string[];
    preprocessor_fitting: string;
    models_trained: string[];
  };
}

export interface ModelMetadata {
  status: string;
  training_timestamp: string;
  dataset_name: string;
  source_file?: string;
  total_records: number;
  train_records: number;
  test_records: number;
  test_size: number;
  random_state: number;
  duplicate_strategy?: string;
  feature_names_raw: string[];
  feature_names_transformed: string[];
  target_column: string;
  models_trained: string[];
  selected_model: string;
  selection_rationale: string;
  evaluation_results: Record<string, ModelMetrics>;
  feature_importances: Record<string, FeatureImportanceItem[]>;
  shap_summary: ShapSummaryItem[];
  data_flow?: DataFlowAudit;
}

export interface DatasetStats {
  total_records: number;
  total_features: number;
  target_column: string;
  feature_names: string[];
  numerical_columns: string[];
  categorical_columns: string[];
  binary_survey_columns: string[];
  missing_values: number;
  duplicate_records: number;
  target_distribution: Record<string, number>;
  gender_distribution: Record<string, number>;
  age_statistics: {
    min: number;
    max: number;
    mean: number;
    median: number;
    std: number;
  };
  age_distribution: Record<string, number>;
  symptom_prevalence: Record<
    string,
    {
      yes_count: number;
      no_count: number;
      percentage_yes: number;
    }
  >;
  correlation_with_target: Record<string, number>;
  raw_preview: Array<Record<string, any>>;
  all_records?: Array<Record<string, any>>;
  data_flow?: DataFlowAudit;
}

export interface FeatureContribution {
  feature: string;
  impact: number;
  direction: 'increases_risk' | 'decreases_risk';
  importance_magnitude: number;
}

export interface PredictionResult {
  id?: number;
  prediction: 'YES' | 'NO';
  probability: number;
  risk_level: 'High Risk' | 'Moderate Risk' | 'Low Risk';
  model: string;
  timestamp: string;
  formatted_input: Record<string, any>;
  feature_contributions: FeatureContribution[];
  top_contributing_factors: FeatureContribution[];
  disclaimer: string;
}

export interface PredictionHistoryItem {
  id: number;
  timestamp: string;
  model_used: string;
  user_input: Record<string, any>;
  predicted_class: 'YES' | 'NO';
  probability: number;
  risk_level: string;
  top_factors: FeatureContribution[];
}

export interface UserPredictionForm {
  GENDER: 'M' | 'F';
  AGE: number;
  SMOKING: number;
  YELLOW_FINGERS: number;
  ANXIETY: number;
  PEER_PRESSURE: number;
  CHRONIC_DISEASE: number;
  FATIGUE: number;
  ALLERGY: number;
  WHEEZING: number;
  ALCOHOL_CONSUMING: number;
  COUGHING: number;
  SHORTNESS_OF_BREATH: number;
  SWALLOWING_DIFFICULTY: number;
  CHEST_PAIN: number;
}
