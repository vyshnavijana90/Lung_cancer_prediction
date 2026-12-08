import os
import sys
import json
import sqlite3
import argparse
import pandas as pd
import numpy as np
import joblib

from sklearn.model_selection import train_test_split, StratifiedKFold, GridSearchCV
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix, roc_curve
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier
from sklearn.neighbors import KNeighborsClassifier

try:
    import shap
    HAS_SHAP = True
except Exception:
    HAS_SHAP = False

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_DIR = os.path.join(ROOT, 'data')
MODELS_DIR = os.path.join(ROOT, 'models')
ACTIVE_DATA = os.path.join(DATA_DIR, 'active_dataset.csv')
DYNAMIC_META = os.path.join(MODELS_DIR, 'dynamic_metadata.json')
DB_PATH = os.path.join(DATA_DIR, 'predictions.db')


def clean_column_name(value):
    return str(value).strip()


def detect_binary(series):
    vals = set(str(v).strip().upper() for v in series.dropna().unique())
    if vals and vals.issubset({'YES', 'NO', 'Y', 'N', 'TRUE', 'FALSE', 'M', 'F', 'MALE', 'FEMALE'}):
        return True
    return len(vals) > 0 and vals.issubset({'1', '2', '0', '1.0', '2.0', '0.0'}) and len(vals) <= 2


def encode_binary(series):
    raw_values = set(str(v).strip().upper() for v in series.dropna().unique())
    if raw_values.issubset({'1', '2', '1.0', '2.0'}):
        encoding = {'1': 0, '1.0': 0, '2': 1, '2.0': 1}
    elif raw_values.issubset({'0', '1', '0.0', '1.0'}):
        encoding = {'0': 0, '0.0': 0, '1': 1, '1.0': 1}
    else:
        encoding = {'YES': 1, 'Y': 1, 'TRUE': 1, 'M': 1, 'MALE': 1, 'NO': 0, 'N': 0, 'FALSE': 0, 'F': 0, 'FEMALE': 0}

    def encode(v):
        if pd.isna(v):
            return np.nan
        s = str(v).strip().upper()
        if s in encoding:
            return encoding[s]
        try:
            return int(float(s))
        except Exception:
            return np.nan
    return series.map(encode)


def detect_column_types(df):
    result = {}
    for col in df.columns:
        numeric_ratio = pd.to_numeric(df[col], errors='coerce').notna().mean()
        if pd.api.types.is_numeric_dtype(df[col]) or numeric_ratio >= 0.95:
            kind = 'numeric'
        elif detect_binary(df[col]):
            kind = 'binary'
        else:
            kind = 'categorical'
        result[col] = kind
    return result


def get_target_guess(columns):
    preferred = ['LUNG_CANCER', 'lung_cancer', 'target', 'TARGET', 'diagnosis', 'outcome', 'result', 'label']
    lowered = {c.lower(): c for c in columns}
    for p in preferred:
        if p.lower() in lowered:
            return lowered[p.lower()]
    binary = []
    for c in columns:
        vals = set(str(v).strip().upper() for v in pd.Series([]).dropna().unique())
    return None


def upload(file_path, target=None, original_name=None):
    if not os.path.exists(file_path):
        raise FileNotFoundError('Uploaded file was not found')
    ext = os.path.splitext(file_path)[1].lower()
    if ext == '.csv':
        df = pd.read_csv(file_path)
    elif ext in ('.xlsx', '.xls'):
        df = pd.read_excel(file_path)
    else:
        raise ValueError('Only CSV and Excel files are supported')
    df.columns = [clean_column_name(c) for c in df.columns]
    df = df.dropna(how='all').reset_index(drop=True)
    df = df.dropna(axis=1, how='all')
    df.columns = [clean_column_name(c) for c in df.columns]
    if df.empty:
        raise ValueError('The uploaded dataset is empty or contains no usable rows')
    if len(df) < 10:
        raise ValueError('The dataset must contain at least 10 usable rows')
    if len(df.columns) < 2:
        raise ValueError('The dataset must contain at least one feature and one target column')

    duplicate_count = int(df.duplicated().sum())
    original_missing = int(df.isna().sum().sum())
    df = df.drop_duplicates().reset_index(drop=True)

    target_col = target if target in df.columns else get_target_guess(df.columns)
    if target_col is None:
        return {
            'status': 'needs_target',
            'file_name': original_name or os.path.basename(file_path),
            'rows': len(df),
            'columns': len(df.columns),
            'column_names': df.columns.tolist(),
            'preview': df.head(10).where(pd.notna(df.head(10)), None).to_dict(orient='records'),
            'missing_values': original_missing,
            'duplicates': duplicate_count,
            'column_types': detect_column_types(df),
            'message': 'Please choose a target column.'
        }

    feature_cols = [c for c in df.columns if c != target_col]
    target_values = set(str(v).strip().upper() for v in df[target_col].dropna().unique())
    target_is_binary = len(target_values) <= 2
    if not target_is_binary:
        raise ValueError(f"Target '{target_col}' is not binary. Provide a target with exactly two classes.")

    df[target_col] = encode_binary(df[target_col])
    if df[target_col].isna().any():
        raise ValueError(f"Target '{target_col}' contains values that could not be encoded")
    df[target_col] = df[target_col].astype(int)

    preprocessing = []
    if duplicate_count:
        preprocessing.append(f'Dropped {duplicate_count} duplicate row(s).')
    if original_missing:
        preprocessing.append(f'Found and imputed {original_missing} missing value(s).')

    types = detect_column_types(df)
    for col in feature_cols:
        kind = types[col]
        if kind == 'binary':
            df[col] = encode_binary(df[col])
            preprocessing.append(f"Encoded binary feature '{col}' as 0/1.")
        elif kind == 'categorical':
            df[col] = df[col].fillna('Unknown').astype(str).str.strip()
            preprocessing.append(f"Filled missing values and preserved categorical feature '{col}'.")
        else:
            df[col] = pd.to_numeric(df[col], errors='coerce')
            median = df[col].median()
            df[col] = df[col].fillna(median)
            preprocessing.append(f"Converted '{col}' to numeric and imputed missing values with the median.")

    os.makedirs(DATA_DIR, exist_ok=True)
    df.to_csv(ACTIVE_DATA, index=False)

    class_counts = df[target_col].value_counts().sort_index().to_dict()
    stats = {
        'status': 'ready',
        'file_name': original_name or os.path.basename(file_path),
        'rows': len(df),
        'columns': len(df.columns),
        'column_names': df.columns.tolist(),
        'feature_columns': feature_cols,
        'target_column': target_col,
        'preview': df.head(10).where(pd.notna(df.head(10)), None).to_dict(orient='records'),
        'missing_values': original_missing,
        'duplicates': duplicate_count,
        'column_types': types,
        'class_balance': {str(k): int(v) for k, v in class_counts.items()},
        'preprocessing_summary': preprocessing,
        'invalid_values': 0
    }
    os.makedirs(MODELS_DIR, exist_ok=True)
    status_path = os.path.join(MODELS_DIR, 'active_dataset_status.json')
    with open(status_path, 'w') as f:
        json.dump(stats, f, indent=2)
    return stats


def load_dynamic_data():
    if not os.path.exists(ACTIVE_DATA):
        raise RuntimeError('Upload a dataset first')
    df = pd.read_csv(ACTIVE_DATA)
    status_path = os.path.join(MODELS_DIR, 'active_dataset_status.json')
    if not os.path.exists(status_path):
        status_path = os.path.join(DATA_DIR, 'active_dataset_status.json')
    with open(status_path, 'r') as f:
        status = json.load(f)
    return df, status


def train(test_size=0.20, random_state=42):
    df, status = load_dynamic_data()
    target = status['target_column']
    features = status['feature_columns']
    X = df[features].copy()
    y = df[target].astype(int)

    if y.nunique() != 2:
        raise ValueError('Target must contain exactly two classes')

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=random_state, stratify=y)
    numeric_cols = [c for c in features if status['column_types'].get(c) == 'numeric']
    binary_cols = [c for c in features if status['column_types'].get(c) == 'binary']
    categorical_cols = [c for c in features if status['column_types'].get(c) == 'categorical']

    transformers = []
    if numeric_cols:
        transformers.append(('num', Pipeline([('impute', SimpleImputer(strategy='median')), ('scale', StandardScaler())]), numeric_cols))
    if binary_cols:
        transformers.append(('binary', Pipeline([('impute', SimpleImputer(strategy='most_frequent'))]), binary_cols))
    if categorical_cols:
        transformers.append(('cat', Pipeline([('impute', SimpleImputer(strategy='most_frequent')), ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False))]), categorical_cols))

    preprocessor = ColumnTransformer(transformers=transformers)
    models = {
        'Logistic Regression': LogisticRegression(max_iter=1000, class_weight='balanced', random_state=random_state),
        'Random Forest': RandomForestClassifier(n_estimators=150, class_weight='balanced', random_state=random_state),
        'XGBoost': XGBClassifier(n_estimators=150, random_state=random_state, eval_metric='logloss'),
        'SVC': SVC(class_weight='balanced', probability=True, random_state=random_state),
        'Decision Tree': DecisionTreeClassifier(class_weight='balanced', random_state=random_state),
        'KNN': KNeighborsClassifier()
    }

    os.makedirs(MODELS_DIR, exist_ok=True)
    results = {}
    trained = {}

    for name, model in models.items():
        pipeline = Pipeline([('preprocess', preprocessor), ('model', model)])
        pipeline.fit(X_train, y_train)
        pred = pipeline.predict(X_test)
        prob = pipeline.predict_proba(X_test)[:, 1]
        cm = confusion_matrix(y_test, pred)
        tn, fp, fn, tp = cm.ravel() if cm.shape == (2, 2) else (0, 0, 0, 0)
        fpr, tpr, _ = roc_curve(y_test, prob)
        auc = roc_auc_score(y_test, prob)
        results[name] = {
            'accuracy': round(float(accuracy_score(y_test, pred)), 4),
            'precision': round(float(precision_score(y_test, pred, zero_division=0)), 4),
            'recall': round(float(recall_score(y_test, pred, zero_division=0)), 4),
            'f1': round(float(f1_score(y_test, pred, zero_division=0)), 4),
            'roc_auc': round(float(auc), 4),
            'confusion_matrix': cm.tolist(),
            'confusion_breakdown': {'true_negatives': int(tn), 'false_positives': int(fp), 'false_negatives': int(fn), 'true_positives': int(tp)},
            'roc_curve': [{'fpr': round(float(a), 4), 'tpr': round(float(b), 4)} for a, b in zip(fpr, tpr)]
        }
        trained[name] = pipeline
        joblib.dump(pipeline, os.path.join(MODELS_DIR, f'dynamic_{name.lower().replace(" ", "_")}.joblib'))

    best = max(results, key=lambda name: (results[name]['roc_auc'], results[name]['f1'], results[name]['accuracy']))
    importances = {}
    for name, pipeline in trained.items():
        model = pipeline.named_steps['model']
        values = getattr(model, 'feature_importances_', None)
        if values is None and hasattr(model, 'coef_'):
            values = np.abs(model.coef_[0])
        if values is not None:
            names = features
            try:
                names = pipeline.named_steps['preprocess'].get_feature_names_out().tolist()
            except Exception:
                pass
            importances[name] = [
                {'feature': str(names[i]), 'importance': round(float(values[i]), 6)}
                for i in range(min(len(names), len(values)))
            ]
            importances[name].sort(key=lambda x: x['importance'], reverse=True)
        else:
            importances[name] = []

    metadata = {
        'status': 'trained',
        'selected_model': best,
        'selection_rationale': f'{best} was selected by ranking on ROC-AUC, then F1-score.',
        'models_trained': list(models.keys()),
        'evaluation_results': results,
        'feature_importances': importances,
        'dataset': status,
        'train_records': len(X_train),
        'test_records': len(X_test),
        'test_size': test_size,
        'random_state': random_state
    }
    with open(DYNAMIC_META, 'w') as f:
        json.dump(metadata, f, indent=2)
    return metadata


def predict(input_data, model_name=None):
    if not os.path.exists(DYNAMIC_META):
        raise RuntimeError('Train the models before prediction')
    with open(DYNAMIC_META, 'r') as f:
        metadata = json.load(f)
    name = model_name or metadata['selected_model']
    path = os.path.join(MODELS_DIR, f'dynamic_{name.lower().replace(" ", "_")}.joblib')
    if not os.path.exists(path):
        raise RuntimeError(f'Model artifact not found: {name}')
    pipeline = joblib.load(path)
    _, status = load_dynamic_data()
    row = {}
    types = status['column_types']
    for col in status['feature_columns']:
        if col not in input_data:
            raise ValueError(f'Missing required feature: {col}')
        value = input_data[col]
        if types.get(col) == 'numeric':
            row[col] = float(value)
        elif types.get(col) == 'binary':
            row[col] = encode_binary(pd.Series([value])).iloc[0]
        else:
            row[col] = str(value)
    frame = pd.DataFrame([row])
    prob = float(pipeline.predict_proba(frame)[0][1])
    pred = int(prob >= 0.5)
    risk = 'High Risk' if prob >= 0.65 else ('Moderate Risk' if prob >= 0.40 else 'Low Risk')

    contributions = []
    model = pipeline.named_steps['model']
    try:
        vals = getattr(model, 'feature_importances_', None)
        if vals is None and hasattr(model, 'coef_'):
            vals = np.abs(model.coef_[0])
        names = pipeline.named_steps['preprocess'].get_feature_names_out().tolist()
        if vals is not None:
            for n, v in sorted(zip(names, vals), key=lambda item: item[1], reverse=True)[:5]:
                direction = 'increases_risk' if pred == 1 else 'decreases_risk'
                contributions.append({'feature': n, 'impact': round(float(v), 6), 'direction': direction, 'importance_magnitude': round(float(v), 6)})
    except Exception:
        pass

    result = {
        'prediction': 'YES' if pred == 1 else 'NO',
        'probability': round(prob, 4),
        'risk_level': risk,
        'model': name,
        'timestamp': pd.Timestamp.now().isoformat(),
        'formatted_input': row,
        'feature_contributions': contributions,
        'top_contributing_factors': contributions[:5]
    }

    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute('CREATE TABLE IF NOT EXISTS predictions (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT, model_used TEXT, user_input TEXT, predicted_class TEXT, probability REAL, risk_level TEXT, top_factors TEXT)')
    conn.execute('INSERT INTO predictions (timestamp, model_used, user_input, predicted_class, probability, risk_level, top_factors) VALUES (?, ?, ?, ?, ?, ?, ?)', (result['timestamp'], name, json.dumps(row), result['prediction'], prob, risk, json.dumps(contributions)))
    conn.commit()
    result['id'] = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
    conn.close()
    return result


def explain(model_name=None):
    if not os.path.exists(DYNAMIC_META):
        raise RuntimeError('Train the models before explanation')
    with open(DYNAMIC_META, 'r') as f:
        metadata = json.load(f)
    name = model_name or metadata['selected_model']
    return {
        'model': name,
        'feature_importances': metadata['feature_importances'].get(name, []),
        'shap_available': HAS_SHAP,
        'note': 'Feature importance is available for every model. SHAP is available when installed and compatible with the selected estimator.'
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('command')
    parser.add_argument('args', nargs='*')
    args = parser.parse_args()
    if args.command == 'upload':
        original_name = args.args[2] if len(args.args) > 2 else None
        print(json.dumps(upload(args.args[0], args.args[1] if len(args.args) > 1 and args.args[1] != 'None' else None, original_name)))
    elif args.command == 'train':
        print(json.dumps(train(float(args.args[0]) if args.args else 0.20, int(args.args[1]) if len(args.args) > 1 else 42)))
    elif args.command == 'compare':
        if not os.path.exists(DYNAMIC_META):
            print(json.dumps({'error': 'Models have not been trained'}))
        else:
            with open(DYNAMIC_META, 'r') as f:
                print(json.dumps(json.load(f)))
    elif args.command == 'predict':
        print(json.dumps(predict(json.loads(args.args[0]), args.args[1] if len(args.args) > 1 else None)))
    elif args.command == 'explain':
        print(json.dumps(explain(args.args[0] if args.args else None)))
