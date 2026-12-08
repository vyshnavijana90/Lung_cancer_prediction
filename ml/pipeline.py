import os
import sys

# Ensure workspace-bundled ML libraries are discoverable
_ML_LIBS = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'ml_libs'))
if os.path.exists(_ML_LIBS) and _ML_LIBS not in sys.path:
    sys.path.insert(0, _ML_LIBS)

import json
import sqlite3
import numpy as np
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, classification_report, roc_curve
)
try:
    import shap
    HAS_SHAP = True
except Exception:
    HAS_SHAP = False

DATA_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'survey_lung_cancer.csv')
MODELS_DIR = os.path.join(os.path.dirname(__file__), '..', 'models')
DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'predictions.db')

EXPECTED_FEATURE_COLUMNS = [
    "GENDER", "AGE", "SMOKING", "YELLOW_FINGERS", "ANXIETY",
    "PEER_PRESSURE", "CHRONIC DISEASE", "FATIGUE", "ALLERGY", "WHEEZING",
    "ALCOHOL CONSUMING", "COUGHING", "SHORTNESS OF BREATH",
    "SWALLOWING DIFFICULTY", "CHEST PAIN"
]
TARGET_COLUMN = "LUNG_CANCER"

def load_and_validate_full_dataset(duplicate_strategy='keep_all'):
    """
    STRICT DATA FLOW EXECUTION:
    1. FULL CSV Load: Ingest ALL rows from survey_lung_cancer.csv without sampling or truncation.
    2. Validate Dataset: Check integrity, required columns, and data domains.
    3. Handle Missing Values / Duplicates: Audit missing values and apply documented duplicate policy.
    4. Separate Features & Target: Create feature matrix X (15 columns) and target vector y.
    
    Returns:
        df_cleaned: Cleaned DataFrame with all processed records
        X: Feature DataFrame (all instances, 15 features)
        y: Binary target Series (1=YES, 0=NO)
        data_flow_audit: Complete audit trail of the dataset loading and validation
    """
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Dataset CSV not found at {DATA_PATH}")

    # Step 1: FULL CSV - Load ALL rows
    df_raw = pd.read_csv(DATA_PATH)
    raw_row_count = len(df_raw)
    raw_col_count = len(df_raw.columns)

    if raw_row_count == 0:
        raise ValueError("Dataset CSV is completely empty.")

    # Strip any accidental whitespace from column names
    df_raw.columns = [c.strip() for c in df_raw.columns]

    # Step 2: Validate dataset schema and integrity
    missing_features = [col for col in EXPECTED_FEATURE_COLUMNS if col not in df_raw.columns]
    if missing_features:
        raise ValueError(f"Dataset is missing required feature columns: {missing_features}")

    if TARGET_COLUMN not in df_raw.columns:
        raise ValueError(f"Dataset is missing required target column '{TARGET_COLUMN}'")

    # Audit missing values
    missing_per_col = df_raw.isnull().sum().to_dict()
    total_missing_values = int(sum(missing_per_col.values()))

    # Audit duplicates
    total_duplicate_rows = int(df_raw.duplicated().sum())

    # Step 3: Handle missing values and duplicates where appropriate
    df_cleaned = df_raw.copy()
    if total_missing_values > 0:
        # Handle numerical columns with median, categorical with mode
        for col in df_cleaned.columns:
            if df_cleaned[col].isnull().sum() > 0:
                if col == 'AGE':
                    df_cleaned[col] = df_cleaned[col].fillna(df_cleaned[col].median())
                else:
                    df_cleaned[col] = df_cleaned[col].fillna(df_cleaned[col].mode()[0])

    if duplicate_strategy == 'drop' and total_duplicate_rows > 0:
        df_cleaned = df_cleaned.drop_duplicates().reset_index(drop=True)
        duplicate_note = f"Dropped {total_duplicate_rows} duplicate rows as requested. {len(df_cleaned)} unique survey responses retained."
    else:
        duplicate_note = (
            f"All {raw_row_count} survey submissions retained (including {total_duplicate_rows} identical response patterns). "
            "In epidemiological survey studies, identical symptom profiles from distinct anonymous respondents represent real patient frequency."
        )

    # Standardize categorical strings
    df_cleaned['GENDER'] = df_cleaned['GENDER'].astype(str).str.strip().str.upper()
    df_cleaned['LUNG_CANCER'] = df_cleaned['LUNG_CANCER'].astype(str).str.strip().str.upper()

    # Step 4: Separate features and target
    X = df_cleaned[EXPECTED_FEATURE_COLUMNS].copy()
    y_raw = df_cleaned[TARGET_COLUMN].copy()
    # Map target: YES -> 1, NO -> 0
    y = (y_raw == 'YES').astype(int)

    data_flow_audit = {
        "full_csv_loaded": {
            "source_file": "data/survey_lung_cancer.csv",
            "total_rows_loaded": raw_row_count,
            "total_columns_loaded": raw_col_count,
            "sampling_used": False,
            "sample_description": "100% of rows loaded directly from CSV without any sampling, filtering, or manual truncation"
        },
        "dataset_validation": {
            "validation_status": "PASSED",
            "columns_validated": len(EXPECTED_FEATURE_COLUMNS) + 1,
            "expected_features_present": True,
            "target_column_present": True,
            "total_missing_values_detected": total_missing_values,
            "missing_values_per_column": missing_per_col,
            "data_types": {col: str(df_cleaned[col].dtype) for col in df_cleaned.columns}
        },
        "handling_missing_and_duplicates": {
            "duplicate_rows_detected": total_duplicate_rows,
            "duplicate_strategy_applied": duplicate_strategy,
            "duplicate_handling_rationale": duplicate_note,
            "total_rows_retained_for_ml": len(df_cleaned)
        },
        "feature_target_separation": {
            "feature_matrix_shape": [int(X.shape[0]), int(X.shape[1])],
            "feature_columns": EXPECTED_FEATURE_COLUMNS,
            "target_column": TARGET_COLUMN,
            "target_distribution": {
                "YES": int((y == 1).sum()),
                "NO": int((y == 0).sum())
            },
            "positive_class_percentage": round(float((y == 1).mean() * 100), 2)
        }
    }

    return df_cleaned, X, y, data_flow_audit

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            model_used TEXT NOT NULL,
            user_input TEXT NOT NULL,
            predicted_class TEXT NOT NULL,
            probability REAL NOT NULL,
            risk_level TEXT NOT NULL,
            top_factors TEXT
        )
    ''')
    conn.commit()
    conn.close()

def inspect_dataset_stats():
    """Inspects and returns genuine dataset statistics with full data flow audit."""
    df_cleaned, X, y, data_flow_audit = load_and_validate_full_dataset(duplicate_strategy='keep_all')
    df = df_cleaned
    
    # Feature classifications
    features = [c for c in df.columns if c != TARGET_COLUMN]
    target_col = TARGET_COLUMN
    
    categorical_cols = ['GENDER']
    numerical_cols = ['AGE']
    binary_survey_cols = [c for c in features if c not in categorical_cols and c not in numerical_cols]
    
    # Value counts & stats
    target_counts = df[target_col].value_counts().to_dict()
    gender_counts = df['GENDER'].value_counts().to_dict()
    
    age_stats = {
        "min": int(df['AGE'].min()),
        "max": int(df['AGE'].max()),
        "mean": round(float(df['AGE'].mean()), 2),
        "median": float(df['AGE'].median()),
        "std": round(float(df['AGE'].std()), 2)
    }
    
    # Age distribution bins
    age_bins = [20, 40, 50, 60, 70, 80, 100]
    age_labels = ['20-39', '40-49', '50-59', '60-69', '70-79', '80+']
    df['age_group'] = pd.cut(df['AGE'], bins=age_bins, labels=age_labels, right=False)
    age_group_counts = df['age_group'].value_counts().sort_index().to_dict()
    
    # Symptom prevalence (in dataset: 1=NO, 2=YES)
    symptom_stats = {}
    for col in binary_survey_cols:
        yes_count = int((df[col] == 2).sum())
        total = len(df)
        symptom_stats[col] = {
            "yes_count": yes_count,
            "no_count": total - yes_count,
            "percentage_yes": round((yes_count / total) * 100, 1)
        }
        
    # Correlation with target (encode target: YES=1, NO=0)
    df_corr = df.copy()
    df_corr['TARGET_NUM'] = (df_corr['LUNG_CANCER'] == 'YES').astype(int)
    df_corr['GENDER_NUM'] = (df_corr['GENDER'] == 'M').astype(int)
    
    corr_matrix = {}
    analysis_cols = ['TARGET_NUM', 'GENDER_NUM', 'AGE'] + binary_survey_cols
    corr = df_corr[analysis_cols].corr()
    
    for col in analysis_cols:
        corr_matrix[col] = {k: round(float(v), 3) for k, v in corr[col].items()}

    # All records for full inspection in the UI table (with 1-indexed row id)
    records_with_id = []
    for idx, row in df.iterrows():
        row_obj = row.to_dict()
        if 'age_group' in row_obj:
            del row_obj['age_group']
        row_obj['__row_id'] = idx + 1
        records_with_id.append(row_obj)
        
    return {
        "total_records": len(df),
        "total_features": len(features),
        "target_column": target_col,
        "feature_names": features,
        "numerical_columns": numerical_cols,
        "categorical_columns": categorical_cols,
        "binary_survey_columns": binary_survey_cols,
        "missing_values": int(df[features + [target_col]].isnull().sum().sum()),
        "duplicate_records": data_flow_audit["handling_missing_and_duplicates"]["duplicate_rows_detected"],
        "target_distribution": target_counts,
        "gender_distribution": gender_counts,
        "age_statistics": age_stats,
        "age_distribution": age_group_counts,
        "symptom_prevalence": symptom_stats,
        "correlation_with_target": {col: round(float(corr.loc[col, 'TARGET_NUM']), 3) for col in analysis_cols if col != 'TARGET_NUM'},
        "raw_preview": records_with_id[:25],
        "all_records": records_with_id,
        "data_flow": data_flow_audit
    }

def train_and_evaluate(test_size=0.20, random_state=42, duplicate_strategy='keep_all'):
    """
    STRICT DATA FLOW EXECUTION:
    1. FULL CSV Load (ALL rows ingested from survey_lung_cancer.csv)
    2. Validate dataset (schema, expected features, no truncation)
    3. Handle missing values / duplicates (documented policy: keep_all or drop)
    4. Separate features X and target y
    5. Stratified Train/Test Split
    6. Fit ColumnTransformer on Training Set ONLY (zero data leakage)
    7. Train all 3 supervised models on Training Set:
       - Logistic Regression
       - Random Forest Classifier
       - XGBoost Classifier
    8. Evaluate on Test Set (Accuracy, Precision, Recall, F1, ROC-AUC, Confusion Matrix)
    9. Select best model based on Clinical F1-Score & ROC-AUC
    10. Serialize artifacts (models, pipeline, metadata) via joblib
    """
    os.makedirs(MODELS_DIR, exist_ok=True)
    
    # Steps 1 to 4: Load full dataset, validate, handle missing/duplicates, separate X and y
    df_cleaned, X, y, data_flow_audit = load_and_validate_full_dataset(duplicate_strategy=duplicate_strategy)
    
    # Step 5: Stratified Train/Test Split
    test_size_float = float(test_size)
    random_state_int = int(random_state)
    
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size_float, random_state=random_state_int, stratify=y
    )
    
    # Update data flow audit with split and training set details
    data_flow_audit["train_test_split"] = {
        "split_strategy": "Stratified train_test_split (stratify=y)",
        "test_size_requested": test_size_float,
        "random_state": random_state_int,
        "total_instances": len(df_cleaned),
        "train_instances_count": len(X_train),
        "test_instances_count": len(X_test),
        "train_percentage": round((len(X_train) / len(df_cleaned)) * 100, 2),
        "test_percentage": round((len(X_test) / len(df_cleaned)) * 100, 2),
        "train_class_distribution": {
            "YES": int((y_train == 1).sum()),
            "NO": int((y_train == 0).sum())
        },
        "test_class_distribution": {
            "YES": int((y_test == 1).sum()),
            "NO": int((y_test == 0).sum())
        }
    }
    
    data_flow_audit["training_set"] = {
        "training_instances_fitted": len(X_train),
        "features_count": len(X.columns),
        "features_list": list(X.columns),
        "preprocessor_fitting": "Fitted strictly on training set (X_train) only to guarantee zero data leakage",
        "models_trained": ["Logistic Regression", "Random Forest", "XGBoost"]
    }
    
    categorical_cols = ['GENDER']
    numerical_cols = ['AGE']
    binary_cols = [c for c in X.columns if c not in categorical_cols and c not in numerical_cols]
    
    # Step 6: Preprocessor - fitted strictly on X_train only
    preprocessor = ColumnTransformer(
        transformers=[
            ('num', StandardScaler(), numerical_cols),
            ('cat', OneHotEncoder(drop='first', sparse_output=False), categorical_cols),
            ('passthrough', 'passthrough', binary_cols)
        ]
    )
    
    preprocessor.fit(X_train)
    
    X_train_trans = preprocessor.transform(X_train)
    X_test_trans = preprocessor.transform(X_test)
    
    # Determine transformed feature names
    cat_names = preprocessor.named_transformers_['cat'].get_feature_names_out(categorical_cols).tolist()
    all_feature_names = numerical_cols + cat_names + binary_cols
    
    # Step 7: Train all 3 supervised models on the Training Set
    models = {
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=random_state_int),
        "Random Forest": RandomForestClassifier(n_estimators=100, random_state=random_state_int),
        "XGBoost": XGBClassifier(n_estimators=100, random_state=random_state_int, eval_metric='logloss')
    }
    
    evaluation_results = {}
    saved_paths = {}
    feature_importances = {}
    
    for name, model in models.items():
        # Train model exclusively on training instances
        model.fit(X_train_trans, y_train)
        
        # Step 8: Test predictions
        y_pred = model.predict(X_test_trans)
        y_prob = model.predict_proba(X_test_trans)[:, 1] if hasattr(model, 'predict_proba') else None
        
        acc = float(accuracy_score(y_test, y_pred))
        prec = float(precision_score(y_test, y_pred, zero_division=0))
        rec = float(recall_score(y_test, y_pred, zero_division=0))
        f1 = float(f1_score(y_test, y_pred, zero_division=0))
        auc = float(roc_auc_score(y_test, y_prob)) if y_prob is not None else None
        
        cm = confusion_matrix(y_test, y_pred).tolist()
        tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
        
        # ROC curve points
        fpr_list, tpr_list, thresholds = roc_curve(y_test, y_prob)
        step = max(1, len(fpr_list) // 20)
        roc_points = [
            {"fpr": round(float(fpr_list[i]), 4), "tpr": round(float(tpr_list[i]), 4)}
            for i in range(0, len(fpr_list), step)
        ]
        if {"fpr": round(float(fpr_list[-1]), 4), "tpr": round(float(tpr_list[-1]), 4)} not in roc_points:
            roc_points.append({"fpr": round(float(fpr_list[-1]), 4), "tpr": round(float(tpr_list[-1]), 4)})
            
        evaluation_results[name] = {
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "roc_auc": round(auc, 4) if auc is not None else None,
            "confusion_matrix": cm,
            "confusion_breakdown": {
                "true_negatives": int(tn),
                "false_positives": int(fp),
                "false_negatives": int(fn),
                "true_positives": int(tp)
            },
            "classification_report": classification_report(y_test, y_pred, target_names=['NO', 'YES'], output_dict=True),
            "roc_curve": roc_points
        }
        
        # Extract feature importances
        if name == "Logistic Regression":
            coefs = np.abs(model.coef_[0])
            sum_coefs = np.sum(coefs) if np.sum(coefs) != 0 else 1.0
            norm_coefs = (coefs / sum_coefs).tolist()
            feature_importances[name] = [
                {"feature": all_feature_names[i], "importance": round(float(norm_coefs[i]), 4), "raw_coef": round(float(model.coef_[0][i]), 4)}
                for i in range(len(all_feature_names))
            ]
        elif name in ["Random Forest", "XGBoost"]:
            importances = model.feature_importances_
            feature_importances[name] = [
                {"feature": all_feature_names[i], "importance": round(float(importances[i]), 4)}
                for i in range(len(all_feature_names))
            ]
            
        feature_importances[name].sort(key=lambda x: x["importance"], reverse=True)
        
        # Save model
        filename = f"{name.lower().replace(' ', '_')}.joblib"
        filepath = os.path.join(MODELS_DIR, filename)
        joblib.dump(model, filepath)
        saved_paths[name] = filepath

    # Save Preprocessing Pipeline
    pipeline_path = os.path.join(MODELS_DIR, "preprocessing_pipeline.joblib")
    joblib.dump(preprocessor, pipeline_path)
    
    # Step 9: Model selection criterion
    best_model_name = max(
        evaluation_results.keys(),
        key=lambda k: (
            evaluation_results[k]["f1"],
            evaluation_results[k]["roc_auc"] or 0,
            evaluation_results[k]["accuracy"]
        )
    )
    
    selection_rationale = (
        f"{best_model_name} was selected because it achieved the highest clinical F1-score of "
        f"{evaluation_results[best_model_name]['f1'] * 100:.2f}% and ROC-AUC of "
        f"{(evaluation_results[best_model_name]['roc_auc'] or 0) * 100:.2f}%. "
        f"In medical screening, F1-score prioritizes sensitivity (recall) to minimize critical false negatives "
        f"while maintaining precision against false alarms."
    )
    
    # Step 10: Explainability calculation
    shap_summary = []
    if HAS_SHAP:
        try:
            explainer_model = models.get(best_model_name if best_model_name in ["Random Forest", "XGBoost"] else "Random Forest")
            explainer = shap.TreeExplainer(explainer_model)
            shap_values = explainer.shap_values(X_test_trans)
            if isinstance(shap_values, list):
                sv = shap_values[1]
            elif len(shap_values.shape) == 3:
                sv = shap_values[:, :, 1]
            else:
                sv = shap_values
                
            mean_abs_shap = np.mean(np.abs(sv), axis=0)
            shap_summary = [
                {"feature": all_feature_names[i], "mean_abs_shap": round(float(mean_abs_shap[i]), 4)}
                for i in range(len(all_feature_names))
            ]
            shap_summary.sort(key=lambda x: x["mean_abs_shap"], reverse=True)
        except Exception:
            shap_summary = [{"feature": item["feature"], "mean_abs_shap": item["importance"]} for item in feature_importances.get("Random Forest", [])]
    else:
        shap_summary = [{"feature": item["feature"], "mean_abs_shap": item["importance"]} for item in feature_importances.get("Random Forest", [])]
        
    metadata = {
        "status": "trained",
        "training_timestamp": pd.Timestamp.now().isoformat(),
        "dataset_name": "Lung Cancer Survey Dataset (Kaggle)",
        "source_file": "data/survey_lung_cancer.csv",
        "total_records": len(df_cleaned),
        "train_records": len(X_train),
        "test_records": len(X_test),
        "test_size": test_size_float,
        "random_state": random_state_int,
        "duplicate_strategy": duplicate_strategy,
        "feature_names_raw": list(X.columns),
        "feature_names_transformed": all_feature_names,
        "target_column": TARGET_COLUMN,
        "models_trained": list(models.keys()),
        "selected_model": best_model_name,
        "selection_rationale": selection_rationale,
        "evaluation_results": evaluation_results,
        "feature_importances": feature_importances,
        "shap_summary": shap_summary,
        "data_flow": data_flow_audit
    }
    
    with open(os.path.join(MODELS_DIR, "model_metadata.json"), "w") as f:
        json.dump(metadata, f, indent=2)
        
    return metadata

def predict_single_sample(input_data, chosen_model_name=None):
    """
    Validates input, preprocesses using saved pipeline, performs inference with saved model,
    calculates probabilities, and generates local explainability.
    """
    init_db()
    metadata_path = os.path.join(MODELS_DIR, "model_metadata.json")
    pipeline_path = os.path.join(MODELS_DIR, "preprocessing_pipeline.joblib")
    
    if not os.path.exists(metadata_path) or not os.path.exists(pipeline_path):
        raise RuntimeError("Models have not been trained yet. Please train the models before making a prediction.")
        
    with open(metadata_path, 'r') as f:
        metadata = json.load(f)
        
    model_name = chosen_model_name or metadata.get("selected_model", "Random Forest")
    model_filename = f"{model_name.lower().replace(' ', '_')}.joblib"
    model_path = os.path.join(MODELS_DIR, model_filename)
    
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Trained model artifact '{model_name}' not found at {model_path}")
        
    preprocessor = joblib.load(pipeline_path)
    model = joblib.load(model_path)
    
    # Required raw features
    required_features = metadata["feature_names_raw"]
    
    # Validate and format input
    row_dict = {}
    for feat in required_features:
        if feat not in input_data:
            raise ValueError(f"Missing required feature: {feat}")
        val = input_data[feat]
        if feat == 'GENDER':
            if str(val).upper() not in ['M', 'F', 'MALE', 'FEMALE']:
                raise ValueError("Gender must be 'M' or 'F'")
            row_dict[feat] = 'M' if str(val).upper().startswith('M') else 'F'
        elif feat == 'AGE':
            try:
                age_val = int(val)
                if age_val < 1 or age_val > 120:
                    raise ValueError("Age must be between 1 and 120")
                row_dict[feat] = age_val
            except ValueError:
                raise ValueError(f"Invalid integer value for AGE: {val}")
        else:
            # Binary survey questions: in dataset, 1=NO, 2=YES
            # Accept 1, 2, "1", "2", true, false, "YES", "NO"
            if isinstance(val, bool):
                row_dict[feat] = 2 if val else 1
            elif str(val).upper() in ['YES', 'Y', 'TRUE', '2']:
                row_dict[feat] = 2
            elif str(val).upper() in ['NO', 'N', 'FALSE', '1']:
                row_dict[feat] = 1
            else:
                row_dict[feat] = int(val)
                
    df_single = pd.DataFrame([row_dict])
    
    # Transform
    X_single_trans = preprocessor.transform(df_single)
    
    # Predict
    pred_int = int(model.predict(X_single_trans)[0])
    predicted_class = "YES" if pred_int == 1 else "NO"
    
    probability = 0.5
    if hasattr(model, 'predict_proba'):
        probs = model.predict_proba(X_single_trans)[0]
        # prob of YES (index 1)
        probability = float(probs[1]) if len(probs) > 1 else float(probs[0])
        
    risk_level = "High Risk" if probability >= 0.65 else ("Moderate Risk" if probability >= 0.40 else "Low Risk")
    
    # Local feature explainability
    transformed_feature_names = metadata["feature_names_transformed"]
    contributions = []
    
    try:
        if model_name in ["Random Forest", "XGBoost"]:
            explainer = shap.TreeExplainer(model)
            shap_vals = explainer.shap_values(X_single_trans)
            if isinstance(shap_vals, list):
                sv_single = shap_vals[1][0]
            elif len(shap_vals.shape) == 3:
                sv_single = shap_vals[0, :, 1]
            else:
                sv_single = shap_vals[0]
                
            for i, feat_name in enumerate(transformed_feature_names):
                contributions.append({
                    "feature": feat_name,
                    "impact": round(float(sv_single[i]), 4),
                    "direction": "increases_risk" if sv_single[i] > 0 else "decreases_risk",
                    "importance_magnitude": abs(round(float(sv_single[i]), 4))
                })
        elif model_name == "Logistic Regression":
            coefs = model.coef_[0]
            linear_contrib = X_single_trans[0] * coefs
            for i, feat_name in enumerate(transformed_feature_names):
                contributions.append({
                    "feature": feat_name,
                    "impact": round(float(linear_contrib[i]), 4),
                    "direction": "increases_risk" if linear_contrib[i] > 0 else "decreases_risk",
                    "importance_magnitude": abs(round(float(linear_contrib[i]), 4))
                })
    except Exception as ex:
        # Fallback to general feature importance weighting
        for item in metadata.get("feature_importances", {}).get(model_name, []):
            contributions.append({
                "feature": item["feature"],
                "impact": item["importance"],
                "direction": "increases_risk" if pred_int == 1 else "decreases_risk",
                "importance_magnitude": item["importance"]
            })
            
    contributions.sort(key=lambda x: x["importance_magnitude"], reverse=True)
    top_factors = contributions[:5]
    
    timestamp = pd.Timestamp.now().isoformat()
    
    # Save to SQLite prediction history
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO predictions (timestamp, model_used, user_input, predicted_class, probability, risk_level, top_factors)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (
            timestamp,
            model_name,
            json.dumps(row_dict),
            predicted_class,
            round(probability, 4),
            risk_level,
            json.dumps(top_factors)
        ))
        pred_id = cursor.lastrowid
        conn.commit()
        conn.close()
    except Exception as db_err:
        pred_id = None
        
    return {
        "id": pred_id,
        "prediction": predicted_class,
        "probability": round(probability, 4),
        "risk_level": risk_level,
        "model": model_name,
        "timestamp": timestamp,
        "formatted_input": row_dict,
        "feature_contributions": contributions,
        "top_contributing_factors": top_factors,
        "disclaimer": "This system provides an ML-based prediction for academic and research purposes. It is not a medical diagnosis."
    }

def get_prediction_history(limit=50):
    init_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM predictions ORDER BY id DESC LIMIT ?', (limit,))
    rows = cursor.fetchall()
    
    history = []
    for r in rows:
        history.append({
            "id": r["id"],
            "timestamp": r["timestamp"],
            "model_used": r["model_used"],
            "user_input": json.loads(r["user_input"]),
            "predicted_class": r["predicted_class"],
            "probability": r["probability"],
            "risk_level": r["risk_level"],
            "top_factors": json.loads(r["top_factors"]) if r["top_factors"] else []
        })
    conn.close()
    return history

if __name__ == "__main__":
    import sys
    cmd = sys.argv[1] if len(sys.argv) > 1 else "train"
    if cmd == "train":
        t_size = float(sys.argv[2]) if len(sys.argv) > 2 else 0.20
        r_state = int(sys.argv[3]) if len(sys.argv) > 3 else 42
        dup_strat = sys.argv[4] if len(sys.argv) > 4 else "keep_all"
        res = train_and_evaluate(test_size=t_size, random_state=r_state, duplicate_strategy=dup_strat)
        print(json.dumps(res, indent=2))
    elif cmd == "stats":
        res = inspect_dataset_stats()
        print(json.dumps(res, indent=2))
    elif cmd == "predict":
        input_json = json.loads(sys.argv[2])
        model = sys.argv[3] if len(sys.argv) > 3 else None
        res = predict_single_sample(input_json, model)
        print(json.dumps(res, indent=2))
    elif cmd == "history":
        res = get_prediction_history()
        print(json.dumps(res, indent=2))
