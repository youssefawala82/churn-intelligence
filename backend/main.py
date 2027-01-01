"""Churn API: serves the saved model and the dataset summaries the frontend draws."""
import os
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
MODEL_FILE = ROOT / "models" / "best_churn_model.joblib"
DATA_FILE = ROOT / "dataset" / "touch_synthetic_customer_churn_5000.csv"

REQUIRED_KEYS = {
    "model", "features", "threshold", "model_name",
    "test_metrics", "test_confusion", "score_bands", "feature_ranges",
}


def load_artifact(path: Path) -> dict:
    """Load the model bundle, refusing one that is missing its threshold or test results.

    Guessing a default threshold here would hide the wrong model being in place.
    """
    bundle = joblib.load(path)
    missing = REQUIRED_KEYS - set(bundle) if isinstance(bundle, dict) else REQUIRED_KEYS
    if missing:
        raise RuntimeError(
            f"{path.name} is not the final model bundle (missing: {', '.join(sorted(missing))}). "
            "Run notebooks/finalize_churn_model.ipynb to create it."
        )
    return bundle


artifact = load_artifact(MODEL_FILE)
model = artifact["model"]
features = list(artifact["features"])
threshold = float(artifact["threshold"])

# The dev server proxies /api, so CORS only matters when the frontend is hosted elsewhere.
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

app = FastAPI(title="Customer Churn Prediction API", version="2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins.split(",") if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class CustomerData(BaseModel):
    Months: int = Field(ge=0, le=120)
    Monthly_Bill: float = Field(ge=0, le=10000, allow_inf_nan=False)
    Complaints: int = Field(ge=0, le=1000)
    Support_Calls: int = Field(ge=0, le=1000)


@app.get("/")
def home():
    return {"message": "Customer Churn API is running"}


def contributions(X: pd.DataFrame) -> list[dict]:
    """How far each input pushes the score from an average customer, in log-odds."""
    scaler, classifier = model.steps[0][1], model.steps[-1][1]
    effect = scaler.transform(X)[0] * classifier.coef_[0]
    return [{"feature": f, "effect": round(float(e), 4)} for f, e in zip(features, effect)]


def observed_band(score: float) -> dict:
    """What actually happened to unseen customers who scored in the same range."""
    bands = artifact["score_bands"]
    return next((b for b in bands if b["low"] <= score < b["high"]), bands[-1])


@app.post("/predict")
def predict(customer: CustomerData):
    values = customer.model_dump()
    X = pd.DataFrame([values])[features]
    score = float(model.predict_proba(X)[0, 1])
    ranges = artifact["feature_ranges"]
    return {
        "churn_prediction": "Yes" if score >= threshold else "No",
        "churn_probability": round(score, 4),
        "threshold": threshold,
        "contributions": contributions(X),
        "observed": observed_band(score),
        "out_of_range": [f for f in features if not ranges[f][0] <= values[f] <= ranges[f][1]],
    }


@app.get("/model")
def model_info():
    return {
        "name": artifact["model_name"],
        "threshold": threshold,
        "metrics": {k.lower(): round(float(v), 4) for k, v in artifact["test_metrics"].items()},
        "confusion": artifact["test_confusion"],
        "feature_ranges": artifact["feature_ranges"],
    }


# column, bin edges (right edge included), labels
GROUPS = {
    "complaints": ("Complaints", [-1, 0, 1, 2, 4, float("inf")], ["0", "1", "2", "3–4", "5+"]),
    "support_calls": ("Support_Calls", [-1, 0, 1, 2, 4, float("inf")], ["0", "1", "2", "3–4", "5+"]),
    "tenure": ("Months", [-1, 6, 12, 24, 36, float("inf")], ["0–6", "7–12", "13–24", "25–36", "37+"]),
    # Only one customer pays over $100, so a bar of its own would read "100% churn".
    "bills": ("Monthly_Bill", [-1, 25, 50, 75, float("inf")], ["Up to $25", "$25–50", "$50–75", "Over $75"]),
}


@lru_cache(maxsize=1)
def build_analytics() -> dict:
    df = pd.read_csv(DATA_FILE)
    required = {"Customer", "Months", "Monthly_Bill", "Complaints", "Support_Calls", "Churn"}
    if not required.issubset(df.columns) or df.empty:
        raise HTTPException(status_code=500, detail="Dataset is empty or missing columns")

    left = df["Churn"].eq("Yes")
    total, churned = len(df), int(left.sum())
    groups, codes = {}, []
    for key, (column, bins, labels) in GROUPS.items():
        code = pd.cut(df[column], bins=bins, labels=False)
        codes.append(code.astype(int).astype(str))
        rows = []
        for i, label in enumerate(labels):
            n, c = int((code == i).sum()), int((left & (code == i)).sum())
            rows.append({"label": label, "total": n, "churned": c, "rate": round(c / n * 100, 1) if n else 0})
        groups[key] = rows

    points = left.astype(int).astype(str)
    for code in codes:
        points = points + code

    return {
        "dataset_type": "synthetic",
        "summary": {
            "total_customers": total,
            "churned": churned,
            "stayed": total - churned,
            "churn_rate": round(churned / total * 100, 2),
            "average_bill": round(float(df["Monthly_Bill"].mean()), 2),
            "average_tenure": round(float(df["Months"].mean()), 1),
        },
        **groups,
        # One short code per customer: churned (0/1), then the group index for each key below.
        "point_keys": ["churned", *GROUPS],
        "points": points.tolist(),
        "customers": [
            {
                "customer": str(r.Customer),
                "months": int(r.Months),
                "monthly_bill": round(float(r.Monthly_Bill), 2),
                "complaints": int(r.Complaints),
                "support_calls": int(r.Support_Calls),
                "churn": str(r.Churn),
            }
            for r in df.head(20).itertuples(index=False)
        ],
    }


@app.get("/analytics")
def analytics():
    if not DATA_FILE.is_file():
        raise HTTPException(status_code=500, detail="Dataset CSV missing")
    return build_analytics()
