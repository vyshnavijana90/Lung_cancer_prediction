import os
import json
import argparse
import sqlite3
from datetime import datetime

import joblib
import numpy as np
import pandas as pd

from sklearn.model_selection import train_test_split, StratifiedKFold, GridSearchCV
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier
from sklearn.neighbors import KNeighborsClassifier
from xgboost import XGBClassifier
from sklearn.metrics import (accuracy_score, precision_score, recall_score, f1_score,
                             roc_auc_score, confusion_matrix, classification_report, roc_curve)

try:
    import shap
    HAS_SHAP = True
except Exception:
    HAS_SHAP = False

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MODELS_DIR = os.path.join(ROOT, 'models')
DATA_DIR = os.path.join(ROOT, 'data')
ACTIVE_DATA = os.path.join(DATA_DIR, 'active_dataset.csv')
STATUS_PATH = os.path.join(MODELS_DIR, 'active_dataset_status.json')
META_PATH = os.path.join(MODELS_DIR, 'rebuild_metadata.json')
DB_PATH = os.path.join(DATA_DIR, 'predictions.db')
RANDOM_STATE = 42


def load_active_dataset():
    if not os.path.exists(ACTIVE_DATA):
        raise RuntimeError('Upload a dataset first')
    if not os.path.exists(STATUS_PATH):
        raise RuntimeError('Dataset status is missing. Upload the dataset again.')
    df = pd.read_csv(ACTIVE_DATA)
    with open(STATUS_PATH, 'r', encoding='utf-8') as f:
        status = json.load(f)
    target = status.get('target_column')
    features = status.get('feature_columns')
    if not target or not features:
        raise ValueError('Dataset target or feature list is missing')
    if target not in df.columns or any(c not in df.columns for c in features):
        raise ValueError('Active dataset schema does not match its status metadata')
    y = pd.to_numeric(df[target], errors='coerce')
    if y.isna().any():
        raise ValueError('Target contains values that could not be encoded')
    y = y.astype(int)
    if y.nunique() != 2:
        raise ValueError('Target must contain exactly two classes')
    counts = y.value_counts()
    if counts.min() < 5:
        raise ValueError('The minority target class must contain at least 5 records')
    return df, status, features, y


def make_preprocessor(features, status):
    types = status.get('column_types', {})
    numeric = [c for c in features if types.get(c) == 'numeric']
    binary = [c for c in features if types.get(c) == 'binary']
    categorical = [c for c in features if types.get(c) == 'categorical']

    transformers = []
    if numeric:
        transformers.append(('num', Pipeline([
            ('impute', SimpleImputer(strategy='median')),
            ('scale', StandardScaler())
        ]), numeric))
    if binary:
        transformers.append(('binary', Pipeline([
            ('impute', SimpleImputer(strategy='most_frequent'))
        ]), binary))
    if categorical:
        transformers.append(('categorical', Pipeline([
            ('impute', SimpleImputer(strategy='most_frequent')),
            ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
        ]), categorical))
    if not transformers:
        raise ValueError('No usable feature columns were identified')
    return ColumnTransformer(transformers=transformers)


def metric_block(y_true, y_pred, y_prob):
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    return {
        'accuracy': round(float(accuracy_score(y_true, y_pred)), 6),
        'precision': round(float(precision_score(y_true, y_pred, zero_division=0)), 6),
        'recall': round(float(recall_score(y_true, y_pred, zero_division=0)), 6),
        'f1': round(float(f1_score(y_true, y_pred, zero_division=0)), 6),
        'roc_auc': round(float(roc_auc_score(y_true, y_prob)), 6),
        'confusion_matrix': cm.tolist(),
        'confusion_breakdown': {
            'true_negatives': int(tn), 'false_positives': int(fp),
            'false_negatives': int(fn), 'true_positives': int(tp)
        },
        'classification_report': classification_report(
            y_true, y_pred, target_names=['NO', 'YES'], output_dict=True, zero_division=0
        ),
        'roc_curve': [{'fpr': round(float(a), 6), 'tpr': round(float(b), 6)} for a, b in zip(fpr, tpr)]
    }


def rebuild_train():
    df, status, features, y = load_active_dataset()
    X = df[features].copy()

    # 60% train, 20% validation, 20% test
    X_train_val, X_test, y_train_val, y_test = train_test_split(
        X, y, test_size=0.20, random_state=RANDOM_STATE, stratify=y
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_val, y_train_val, test_size=0.25, random_state=RANDOM_STATE, stratify=y_train_val
    )

    preprocessor = make_preprocessor(features, status)
    cv = StratifiedKFold(n_splits=min(5, int(y_train.value_counts().min())), shuffle=True, random_state=RANDOM_STATE)

    candidates = {
        'Logistic Regression': (
            LogisticRegression(max_iter=2000, class_weight='balanced', random_state=RANDOM_STATE),
            {'model__C': [0.1, 1.0, 10.0], 'model__solver': ['liblinear']}
        ),
        'Random Forest': (
            RandomForestClassifier(class_weight='balanced', random_state=RANDOM_STATE, n_jobs=-1),
            {'model__n_estimators': [100, 200], 'model__max_depth': [None, 8], 'model__min_samples_leaf': [1, 2]}
        ),
        'XGBoost': (
            XGBClassifier(random_state=RANDOM_STATE, eval_metric='logloss', n_estimators=200,
                          learning_rate=0.05, n_jobs=-1),
            {'model__max_depth': [3, 5], 'model__min_child_weight': [1, 3]}
        ),
        'Support Vector Machine': (
            SVC(class_weight='balanced', probability=True, random_state=RANDOM_STATE),
            {'model__C': [0.5, 1.0, 5.0], 'model__kernel': ['rbf', 'linear']}
        ),
        'Decision Tree': (
            DecisionTreeClassifier(class_weight='balanced', random_state=RANDOM_STATE),
            {'model__criterion': ['gini', 'entropy'], 'model__max_depth': [None, 5, 10], 'model__min_samples_leaf': [1, 2, 5]}
        ),
        'K-Nearest Neighbors': (
            KNeighborsClassifier(),
            {'model__n_neighbors': [3, 5, 7, 9], 'model__weights': ['uniform', 'distance']}
        )
    }

    os.makedirs(MODELS_DIR, exist_ok=True)
    results = {}
    trained = {}
    tuning = {}

    for name, (estimator, grid) in candidates.items():
        pipeline = Pipeline([('preprocess', preprocessor), ('model', estimator)])
        search = GridSearchCV(pipeline, grid, scoring='f1', cv=cv, n_jobs=-1, refit=True)
        search.fit(X_train, y_train)

        validation_pred = search.predict(X_val)
        validation_prob = search.predict_proba(X_val)[:, 1]
        validation_metrics = metric_block(y_val, validation_pred, validation_prob)

        test_pred = search.predict(X_test)
        test_prob = search.predict_proba(X_test)[:, 1]
        test_metrics = metric_block(y_test, test_pred, test_prob)

        final_name = name.lower().replace('-', '_').replace(' ', '_')
        joblib.dump(search.best_estimator_, os.path.join(MODELS_DIR, f'rebuild_{final_name}.joblib'))
        trained[name] = search.best_estimator_
        results[name] = {
            'validation': validation_metrics,
            'test': test_metrics,
            'best_params': {k.replace('model__', ''): v for k, v in search.best_params_.items()},
            'cross_validation_f1': round(float(search.best_score_), 6)
        }
        tuning[name] = {'best_params': results[name]['best_params'], 'cross_validation_f1': results[name]['cross_validation_f1']}

    best = max(results, key=lambda name: (
        results[name]['validation']['roc_auc'],
        results[name]['validation']['f1'],
        results[name]['validation']['recall'],
    ))

    feature_importances = {}
    shap_summary = []
    for name, pipeline in trained.items():
        model = pipeline.named_steps['model']
        values = getattr(model, 'feature_importances_', None)
        if values is None and hasattr(model, 'coef_'):
            values = np.abs(model.coef_[0])
        if values is not None:
            try:
                names = pipeline.named_steps['preprocess'].get_feature_names_out().tolist()
            except Exception:
                names = features
            items = sorted([
                {'feature': str(names[i]), 'importance': round(float(values[i]), 6)}
                for i in range(min(len(names), len(values)))
            ], key=lambda item: item['importance'], reverse=True)
            feature_importances[name] = items
        else:
            feature_importances[name] = []

    if HAS_SHAP:
        try:
            best_model = trained[best]
            X_test_transformed = best_model.named_steps['preprocess'].transform(X_test)
            explainer = shap.Explainer(best_model.named_steps['model'], X_test_transformed)
            shap_values = explainer(X_test_transformed)
            abs_values = np.abs(shap_values.values)
            if abs_values.ndim == 3:
                abs_values = abs_values[:, :, 1]
            mean_abs = abs_values.mean(axis=0)
            try:
                names = best_model.named_steps['preprocess'].get_feature_names_out().tolist()
            except Exception:
                names = features
            shap_summary = [
                {'feature': str(names[i]), 'mean_abs_shap': round(float(mean_abs[i]), 6)}
                for i in range(min(len(names), len(mean_abs)))
            ]
            shap_summary.sort(key=lambda item: item['mean_abs_shap'], reverse=True)
        except Exception:
            shap_summary = feature_importances.get(best, [])

    joblib.dump(preprocessor, os.path.join(MODELS_DIR, 'rebuild_preprocessing_pipeline.joblib'))
    metadata = {
        'status': 'trained',
        'training_timestamp': datetime.now().isoformat(),
        'dataset': status,
        'random_state': RANDOM_STATE,
        'train_records': len(X_train),
        'validation_records': len(X_val),
        'test_records': len(X_test),
        'train_validation_test_split': [0.60, 0.20, 0.20],
        'models_trained': list(candidates.keys()),
        'selected_model': best,
        'selection_rationale': f'{best} was selected using validation ROC-AUC, then F1-score, then recall.',
        'evaluation_results': results,
        'tuning': tuning,
        'feature_importances': feature_importances,
        'shap_summary': shap_summary,
        'shap_available': HAS_SHAP,
    }
    with open(META_PATH, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2)
    return metadata


def predict_rebuild(input_data, model_name=None):
    if not os.path.exists(META_PATH):
        raise RuntimeError('Rebuilt models have not been trained')
    with open(META_PATH, 'r', encoding='utf-8') as f:
        metadata = json.load(f)
    name = model_name or metadata['selected_model']
    final_name = name.lower().replace('-', '_').replace(' ', '_')
    model_path = os.path.join(MODELS_DIR, f'rebuild_{final_name}.joblib')
    if not os.path.exists(model_path):
        raise RuntimeError(f'Rebuilt model artifact not found: {name}')

    pipeline = joblib.load(model_path)
    _, status, features, _ = load_active_dataset()
    types = status.get('column_types', {})
    row = {}
    for col in features:
        if col not in input_data:
            raise ValueError(f'Missing required feature: {col}')
        value = input_data[col]
        if types.get(col) == 'numeric':
            try:
                row[col] = float(value)
            except (TypeError, ValueError):
                raise ValueError(f'Invalid numeric value for {col}: {value}')
        else:
            row[col] = str(value)

    frame = pd.DataFrame([row])
    probability = float(pipeline.predict_proba(frame)[0][1])
    prediction = 'YES' if probability >= 0.5 else 'NO'
    risk = 'High Risk' if probability >= 0.65 else ('Moderate Risk' if probability >= 0.40 else 'Low Risk')

    result = {
        'prediction': prediction,
        'probability': round(probability, 6),
        'risk_level': risk,
        'model': name,
        'timestamp': datetime.now().isoformat(),
        'formatted_input': row,
        'feature_contributions': [],
        'top_contributing_factors': []
    }

    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute('CREATE TABLE IF NOT EXISTS predictions (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT, model_used TEXT, user_input TEXT, predicted_class TEXT, probability REAL, risk_level TEXT, top_factors TEXT)')
    conn.execute('INSERT INTO predictions (timestamp, model_used, user_input, predicted_class, probability, risk_level, top_factors) VALUES (?, ?, ?, ?, ?, ?, ?)', (
        result['timestamp'], name, json.dumps(row), prediction, probability, risk, '[]'
    ))
    conn.commit()
    conn.close()
    return result


def explain_rebuild(model_name=None):
    if not os.path.exists(META_PATH):
        raise RuntimeError('Rebuilt models have not been trained')
    with open(META_PATH, 'r', encoding='utf-8') as f:
        metadata = json.load(f)
    name = model_name or metadata['selected_model']
    return {
        'model': name,
        'feature_importances': metadata.get('feature_importances', {}).get(name, []),
        'shap_summary': metadata.get('shap_summary', []),
        'shap_available': metadata.get('shap_available', False)
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['train', 'predict', 'compare', 'explain'])
    parser.add_argument('args', nargs='*')
    cli = parser.parse_args()
    if cli.command == 'train':
        print(json.dumps(rebuild_train(), indent=2))
    elif cli.command == 'compare':
        if not os.path.exists(META_PATH):
            print(json.dumps({'error': 'Rebuilt models have not been trained'}))
        else:
            with open(META_PATH, 'r', encoding='utf-8') as f:
                print(json.dumps(json.load(f), indent=2))
    elif cli.command == 'predict':
        print(json.dumps(predict_rebuild(json.loads(cli.args[0]), cli.args[1] if len(cli.args) > 1 and cli.args[1] else None)))
    elif cli.command == 'explain':
        print(json.dumps(explain_rebuild(cli.args[0] if len(cli.args) > 0 else None)))
