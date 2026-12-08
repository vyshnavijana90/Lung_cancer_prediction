import express, { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import cors from "cors";

const app = express();
const PORT = 3000;

app.use(cors({ origin: true }));
app.use(express.json());

const ROOT_DIR = process.cwd();
const PYTHON_SCRIPT = path.join(ROOT_DIR, "ml", "pipeline.py");
const METADATA_PATH = path.join(ROOT_DIR, "models", "model_metadata.json");
const DATASET_PATH = path.join(ROOT_DIR, "data", "survey_lung_cancer.csv");
const DYNAMIC_PYTHON_SCRIPT = path.join(ROOT_DIR, "ml", "dynamic_pipeline.py");
const REBUILD_PYTHON_SCRIPT = path.join(ROOT_DIR, "ml", "rebuild_pipeline.py");

// Helper to execute Python ML pipeline safely
function runPython(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const mlLibsPath = path.join(ROOT_DIR, "ml_libs");
    const env = {
      ...process.env,
      PYTHONPATH: process.env.PYTHONPATH ? `${mlLibsPath}:${process.env.PYTHONPATH}` : mlLibsPath,
    };
    const pythonCmd = process.platform === "win32" ? "python" : "python3";
    execFile(pythonCmd, [PYTHON_SCRIPT, ...args], { maxBuffer: 10 * 1024 * 1024, env }, (error, stdout, stderr) => {
      if (error) {
        console.error("Python execution error:", stderr || error.message);
        return reject(new Error(stderr || error.message));
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(parsed);
      } catch (err) {
        console.error("Failed to parse Python JSON output:", stdout);
        reject(new Error(`Invalid JSON returned from ML script: ${stdout.slice(0, 200)}`));
      }
    });
  });
}

const TMP_DIR = path.join(process.cwd(), "tmp");
fs.mkdirSync(TMP_DIR, { recursive: true });
const upload = multer({ dest: TMP_DIR });

// Helper to execute dynamic Python ML pipeline
function runDynamic(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const pythonCmd = process.platform === "win32" ? "python" : "python3";
    execFile(pythonCmd, [DYNAMIC_PYTHON_SCRIPT, ...args], { maxBuffer: 20 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const raw = String(stderr || error.message || "Dynamic pipeline failed").trim();
        const finalLine = raw.split(/\r?\n/).filter(Boolean).pop() || raw;
        return reject(new Error(finalLine
          .replace(/^ValueError:\s*/i, '')
          .replace(/^RuntimeError:\s*/i, '')
          .replace(/^FileNotFoundError:\s*/i, '')));
      }
      try {
        const output = stdout.trim();
        const jsonStart = output.indexOf('{');
        resolve(JSON.parse(jsonStart >= 0 ? output.slice(jsonStart) : output));
      } catch {
        reject(new Error(`Invalid JSON returned from dynamic ML script: ${stdout.slice(0, 200)}`));
      }
    });
  });
}

// Helper to execute rebuild Python ML pipeline
function runRebuild(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const pythonCmd = process.platform === "win32" ? "python" : "python3";
    execFile(pythonCmd, [REBUILD_PYTHON_SCRIPT, ...args], { maxBuffer: 30 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const raw = String(stderr || error.message).trim();
        const finalLine = raw.split(/\r?\n/).filter(Boolean).pop() || raw;
        return reject(new Error(finalLine.replace(/^ValueError:\s*/i, '').replace(/^RuntimeError:\s*/i, '')));
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        reject(new Error(`Invalid JSON returned from rebuild pipeline: ${stdout.slice(0, 300)}`));
      }
    });
  });
}

// 1. Health check
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// 2. Model status
app.get("/api/model-status", (_req: Request, res: Response) => {
  try {
    const datasetExists = fs.existsSync(DATASET_PATH);
    const rebuildMetaPath = path.join(ROOT_DIR, "models", "rebuild_metadata.json");
    const modelsExist = fs.existsSync(rebuildMetaPath) || fs.existsSync(METADATA_PATH);
    let metadata = null;
    const activeMetaPath = fs.existsSync(rebuildMetaPath) ? rebuildMetaPath : METADATA_PATH;
    if (modelsExist && fs.existsSync(activeMetaPath)) {
      metadata = JSON.parse(fs.readFileSync(activeMetaPath, "utf-8"));
    }
    res.json({
      models_exist: modelsExist,
      dataset_exists: datasetExists,
      metadata,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Dataset Analysis & Stats
app.get("/api/dataset-stats", async (_req: Request, res: Response) => {
  try {
    const stats = await runPython(["stats"]);
    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Model Training Endpoint
app.post("/api/train", async (req: Request, res: Response) => {
  try {
    const testSize = req.body.test_size ?? 0.20;
    const randomState = req.body.random_state ?? 42;
    const duplicateStrategy = req.body.duplicate_strategy ?? "keep_all";

    const result = await runRebuild(["train"]);
    res.json({
      success: true,
      message: "Models trained and evaluated successfully using the full dataset.",
      metadata: result,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Prediction Endpoint
app.post("/api/predict", async (req: Request, res: Response) => {
  try {
    const { input, model } = req.body;
    if (!input || typeof input !== "object") {
      return res.status(400).json({ error: "Missing required 'input' object in request body." });
    }

    const inputJsonStr = JSON.stringify(input);
    const args = ["predict", inputJsonStr];
    if (model) {
      args.push(String(model));
    }

    const predictionResult = await runRebuild(["predict", inputJsonStr, String(model || "")]);
    res.json(predictionResult);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Prediction History (SQLite)
app.get("/api/predictions", async (_req: Request, res: Response) => {
  try {
    const history = await runPython(["history"]);
    res.json(history);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Upload endpoint for dynamic pipeline
app.post("/api/upload", upload.single("file"), async (req: Request, res: Response) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded." });
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: "Only CSV or Excel files are supported." });
    }
    const target = typeof req.body.target_column === "string" ? req.body.target_column : undefined;
    const uploadedPath = `${req.file.path}${ext}`;
    fs.renameSync(req.file.path, uploadedPath);
    const result = await runDynamic(["upload", uploadedPath, target || "None", req.file.originalname]);
    fs.unlinkSync(uploadedPath);
    if (result.status === "needs_target") return res.status(200).json(result);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Dynamic training endpoint
app.post("/api/dynamic/train", async (req: Request, res: Response) => {
  try {
    const testSize = req.body.test_size ?? 0.20;
    const randomState = req.body.random_state ?? 42;
    res.json(await runRebuild(["train"]));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Dynamic model comparison endpoint
app.get("/api/dynamic/compare", async (_req: Request, res: Response) => {
  try {
    res.json(await runRebuild(["compare"]));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Dynamic prediction endpoint
app.post("/api/dynamic/predict", async (req: Request, res: Response) => {
  try {
    res.json(await runRebuild(["predict", JSON.stringify(req.body.input || {}), req.body.model || ""]));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Dynamic explainability endpoint
app.get("/api/dynamic/explain", async (req: Request, res: Response) => {
  try {
    res.json(await runRebuild(["explain", String(req.query.model || "") ]));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Live status endpoint
app.get("/api/dynamic/status", (_req: Request, res: Response) => {
  const statusFile = path.join(ROOT_DIR, "models", "active_dataset_status.json");
  if (!fs.existsSync(statusFile)) return res.json({ status: "none" });
  try {
    res.json(JSON.parse(fs.readFileSync(statusFile, "utf-8")));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Dynamic reset endpoint
app.post("/api/dynamic/reset", (_req: Request, res: Response) => {
  try {
    const activeData = path.join(ROOT_DIR, "data", "active_dataset.csv");
    const statusFile = path.join(ROOT_DIR, "models", "active_dataset_status.json");
    const dynamicMeta = path.join(ROOT_DIR, "models", "dynamic_metadata.json");
    const rebuildMeta = path.join(ROOT_DIR, "models", "rebuild_metadata.json");
    const dynamicModels = ["dynamic_logistic_regression.joblib", "dynamic_random_forest.joblib", "dynamic_xgboost.joblib"];
    const rebuildModels = [
      "rebuild_logistic_regression.joblib",
      "rebuild_random_forest.joblib",
      "rebuild_xgboost.joblib",
      "rebuild_support_vector_machine.joblib",
      "rebuild_decision_tree.joblib",
      "rebuild_k_nearest_neighbors.joblib",
      "rebuild_preprocessing_pipeline.joblib"
    ];
    for (const name of [...dynamicModels, ...rebuildModels]) {
      const modelFile = path.join(ROOT_DIR, "models", name);
      if (fs.existsSync(modelFile)) fs.unlinkSync(modelFile);
    }
    const tmpDir = path.join(ROOT_DIR, "tmp");
    if (fs.existsSync(tmpDir)) {
      for (const name of fs.readdirSync(tmpDir)) {
        const file = path.join(tmpDir, name);
        if (fs.statSync(file).isFile()) fs.unlinkSync(file);
      }
    }
    for (const file of [activeData, statusFile, dynamicMeta, rebuildMeta]) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    res.json({ status: "reset" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Use sample dataset endpoint
app.post("/api/use-sample", async (_req: Request, res: Response) => {
  try {
    const result = await runDynamic(["upload", DATASET_PATH, "LUNG_CANCER"]);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Vite middleware and static serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(ROOT_DIR, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Lung Cancer ML Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
