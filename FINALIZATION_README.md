# Customer Churn Prediction — Final ML Stage

Open `notebooks/finalize_churn_model.ipynb` in VS Code or Jupyter and select your Python environment. Click **Run All**.

- Data: `dataset/touch_synthetic_customer_churn_5000.csv` (synthetic, not real touch customer data)
- Notebook creates 60/20/20 training/validation/test partitions, compares three models on validation, applies a 25% cutoff, evaluates on a held-out test set, and saves the fitted model with feature order, cutoff, test results and a probability check.
- Model artifact: `models/best_churn_model.joblib`
- Required: `pandas numpy scikit-learn matplotlib joblib notebook ipykernel`

To run in PowerShell:

```powershell
python -m pip install pandas numpy scikit-learn matplotlib joblib notebook ipykernel
python -m notebook
```

**Note:** These data were simulated. Predicted scores are not established probabilities for real-world touch subscribers. This notebook uses a new split to avoid reusing the old test set for model/threshold selection. If you change the approach after inspecting its final test result, reserve a new untouched test set for another final assessment.
