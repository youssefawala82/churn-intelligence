import joblib
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.main import DATA_FILE, app, features, load_artifact, model

client = TestClient(app)
EXAMPLE = {"Months": 5, "Monthly_Bill": 65, "Complaints": 3, "Support_Calls": 5}


def test_predict_example():
    body = client.post("/predict", json=EXAMPLE).json()
    assert body["churn_prediction"] == "Yes"
    assert body["churn_probability"] == pytest.approx(0.804, abs=0.005)
    assert body["threshold"] == 0.25
    assert body["out_of_range"] == []
    assert body["observed"]["low"] <= body["churn_probability"] <= body["observed"]["high"]
    assert {c["feature"] for c in body["contributions"]} == set(EXAMPLE)


def test_a_high_bill_alone_does_not_flag_a_settled_customer():
    settled = {"Months": 36, "Complaints": 0, "Support_Calls": 0}
    low = client.post("/predict", json={**settled, "Monthly_Bill": 20}).json()
    high = client.post("/predict", json={**settled, "Monthly_Bill": 100}).json()
    assert low["churn_probability"] < high["churn_probability"] < 0.25
    assert high["churn_prediction"] == "No"


def test_probabilities_match_reality_on_average():
    """Mean prediction over the dataset should be close to the real churn rate."""
    df = pd.read_csv(DATA_FILE)
    assert model.predict_proba(df[features])[:, 1].mean() == pytest.approx(0.1428, abs=0.01)


def test_predict_flags_values_the_model_never_saw():
    body = client.post("/predict", json={**EXAMPLE, "Months": 120, "Complaints": 50}).json()
    assert body["out_of_range"] == ["Months", "Complaints"]


@pytest.mark.parametrize("bad", [{"Months": 5.5}, {"Monthly_Bill": -1}, {"Complaints": None}])
def test_predict_rejects_bad_input(bad):
    assert client.post("/predict", json={**EXAMPLE, **bad}).status_code == 422


def test_analytics_adds_up():
    body = client.get("/analytics").json()
    s = body["summary"]
    assert (s["total_customers"], s["churned"], s["stayed"]) == (5000, 714, 4286)
    for i, key in enumerate(body["point_keys"][1:], start=1):
        assert sum(g["total"] for g in body[key]) == 5000
        assert sum(g["churned"] for g in body[key]) == 714
        for j, g in enumerate(body[key]):
            members = [p for p in body["points"] if p[i] == str(j)]
            assert len(members) == g["total"]
            assert sum(p[0] == "1" for p in members) == g["churned"]


def test_model_info_matches_documented_results():
    body = client.get("/model").json()
    assert body["metrics"]["recall"] == pytest.approx(0.413, abs=0.001)
    assert body["metrics"]["precision"] == pytest.approx(0.404, abs=0.001)
    assert sum(body["confusion"].values()) == 1000


def test_incomplete_model_bundle_is_refused(tmp_path):
    path = tmp_path / "old.joblib"
    joblib.dump({"model": None, "features": []}, path)
    with pytest.raises(RuntimeError, match="finalize_churn_model"):
        load_artifact(path)
