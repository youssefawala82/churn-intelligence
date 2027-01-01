Customer Churn Prediction
A machine learning project for understanding and predicting customer churn in telecommunications
Telecom customers do not always leave without warning. A short subscription history, a high monthly bill, repeated complaints, or frequent calls to support can all be signals worth looking at. The challenge is making sense of these signals together rather than judging each one in isolation.

I built Customer Churn Prediction to explore that problem using machine learning. The application combines a trained classification model with a simple web interface: you can enter a customer's details, get a churn-risk prediction, and explore the patterns behind the dataset through an analytics dashboard.

The project is inspired by a touch Lebanon–style telecommunications use case, but the customer records are synthetically generated. They are not supplied by touch and should not be treated as genuine customer information. This is an educational prototype, not a production decision-making system.
What the application does
The application is one page with three sections:

- **Patterns** shows every customer as a dot. Scrolling (or the buttons above the chart) regroups the dots by complaints, support calls, tenure and monthly bill, with the share who left in each group. These are historical labels in the CSV, not predictions.
- **Simulator** sends a customer's details to FastAPI as you move the sliders and shows the estimated chance of leaving, whether the customer is flagged as at risk, which inputs push it up or down, and how often held-out customers with a similar estimate really left.
- **Records** lists the first 20 customers. "Test" loads one into the simulator so you can compare the model with what happened.

Together, these sections answer different questions: What does the data tell us about churn patterns? and What does the trained model predict for a particular customer?
Dataset
The project uses touch_synthetic_customer_churn_5000.csv, which contains 5,000 simulated customer records with the following structure:
Column	Description	Used for training?
Customer	Unique customer identifier	No
Months	How long the customer has subscribed, in months	Yes
Monthly_Bill	Monthly charge in USD	Yes
Complaints	Number of recorded complaints	Yes
Support_Calls	Number of calls to customer support	Yes
Churn	Historical label: Yes (left) or No (stayed)	Target


In this dataset, 714 customers (14.28%) have Churn = Yes, while 4,286 (85.72%) have Churn = No.

The Customer column is excluded from training because it identifies records rather than describing customer behavior. The target, Churn, is encoded as 1 for Yes and 0 for No during training.

Data limitation: The generated records and churn labels reflect simulated patterns, not the behavior of actual touch subscribers. Results on this data cannot establish that the model would perform well in a real telecom setting. The relationship between an input and churn in the dashboard is an association, not proof of causation.
How the machine learning works
This is a supervised binary classification problem: using examples with known churn labels, the model learns how the four input features relate to whether a customer stayed or left.

The notebooks document the full workflow:
1. Load and inspect the CSV, check required columns, convert numerical features, and handle unusable rows and duplicate customer IDs.
2. Explore churn distribution and relationships between customer characteristics and churn.
3. Split the data into 60% training, 20% validation, and 20% held-out testing, using stratification to preserve the churn balance.
4. Train and compare Logistic Regression, Decision Tree, and Random Forest.
5. Select the model with the best ROC-AUC on the validation set and set the decision threshold to 25%, a deliberate trade-off between missed leavers and false alarms.
6. Evaluate the chosen approach on the held-out test set, then save the fitted model and required metadata with Joblib.
The selected model is Logistic Regression, implemented as a Scikit-learn pipeline with StandardScaler and LogisticRegression. Class weights are left unbalanced on purpose, so that the output can be read as a probability.
Final model results
The model saved with this project uses a 0.25 decision threshold. Its held-out test results are:
Metric	Result
Accuracy	82.9%
Precision (churn class)	40.4%
Recall (churn class)	41.3%
F1-score (churn class)	40.8%
ROC-AUC	75.8%


These numbers need context. Accuracy looks relatively high, but churn is the minority class: always guessing "stays" would score 85.7%. Recall of 41.3% means the model identified only around 41 out of every 100 actual churn cases in the held-out test set. It is not reliable enough for real-world customer-retention decisions. The purpose of these results is to show a transparent modeling and evaluation process, including its weaknesses.
What the decision threshold means
The model outputs an estimated chance of leaving between 0 and 1. We use 0.25 as the cutoff:
- At least 0.25 → predict Yes (churn)
- Below 0.25 → predict No (stay)
Changing this cutoff changes the balance between false alarms and missed churn cases. A lower threshold generally catches more potential churners but may flag more customers who would stay. It is 0.25 rather than 0.50 because only 14% of customers leave, so few ever pass 50%. To change it, edit `chosen_threshold` in `finalize_churn_model.ipynb` and run the notebook.

A high monthly bill raises the estimate but does not decide it: a three-year customer with no complaints or support calls stays well under the cutoff even at $100 a month.
Technology stack
Part	Technologies
Data analysis	Python, Pandas, NumPy, Jupyter Notebook
Machine learning	Scikit-learn, Joblib
API	FastAPI, Pydantic, Uvicorn
Frontend	React, Vite, GSAP (ScrollTrigger), Lenis, CSS
Analytics	Pandas aggregations served through FastAPI, displayed in React


A database is not required for the current application. The dashboard reads the bundled CSV, and predictions are generated on demand. Customer submissions are not saved as prediction history.
Project structure
Customer_Churn_Prediction/
├── backend/
│   ├── main.py                      # FastAPI routes and ML inference
│   ├── serve.py                     # Production: API and built frontend together
│   └── tests/test_api.py
├── dataset/
│   └── touch_synthetic_customer_churn_5000.csv
├── frontend/
│   ├── index.html
│   ├── vite.config.js               # Forwards /api to FastAPI
│   └── src/
│       ├── app.jsx                  # Page, navigation, data loading
│       ├── lib.js                   # API calls and input rules
│       ├── styles.css
│       └── components/              # Story (+ field.js), Simulator, Records
├── models/
│   └── best_churn_model.joblib      # Written only by finalize_churn_model.ipynb
├── notebooks/
│   ├── customer_churn_prediction.ipynb   # Exploration; saves baseline_churn_model.joblib
│   └── finalize_churn_model.ipynb        # Creates the model the app uses
├── Dockerfile, render.yaml          # Deployment
├── requirements-api.txt             # What the running app needs
├── requirements.txt                 # The above plus notebooks and tests
└── README.md
Running the project locally
The following commands use Windows PowerShell and assume the project has been extracted to C:\Customer_Churn_Prediction. You will need Python, Node.js, and npm installed.
1. Start the backend
Open a terminal at the project root:
cd C:\Customer_Churn_Prediction
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --reload
The backend should start at http://127.0.0.1:8000. You can explore and test its endpoints at http://127.0.0.1:8000/docs.
2. Start the frontend
Keep the backend running, then open a second terminal:
cd C:\Customer_Churn_Prediction\frontend
npm install
npm run dev
Visit http://localhost:5173 in your browser. Scroll, or use the links at the top.

The dev server forwards `/api` to `http://127.0.0.1:8000`, so any Vite port works. Set `API_TARGET` if the backend runs elsewhere. To open the app from a phone on the same network, run `npm run dev -- --host`. If you host the frontend separately, build it with `VITE_API_URL` set and list its address in the backend's `CORS_ORIGINS`.

Run the backend tests from the project root with `python -m pytest`.

3. Try a prediction
Open the Simulator. It starts with these example values:
Field	Example
Subscription months	5
Monthly bill	65
Complaints	3
Support calls	5


The estimate updates as you change a value. It always comes from the saved model through the API; the frontend contains no prediction rules.
Deploying

The `Dockerfile` builds the frontend and serves it together with the API on one address. `render.yaml` describes the service for Render: push the project to GitHub, then choose New > Blueprint in Render and pick the repository. Every later push to the main branch redeploys it.

To run the production build on your own computer with Docker:

docker build -t churn .
docker run -p 8000:8000 churn

Then open http://localhost:8000.

API endpoints
Method	Endpoint	Purpose
GET	/	Basic API status message
POST	/predict	Predict churn for one customer
GET	/analytics	Return summary statistics, grouped churn rates, one code per customer for the chart, and a customer sample
GET	/model	Return the model name, threshold, test results and input ranges


Example request to POST /predict:
{
  "Months": 5,
  "Monthly_Bill": 65,
  "Complaints": 3,
  "Support_Calls": 5
}

Example response structure (values below are illustrative):
{
  "churn_prediction": "Yes",
  "churn_probability": 0.8039,
  "threshold": 0.25,
  "contributions": [{ "feature": "Months", "effect": 0.9799 }],
  "observed": { "low": 0.6, "high": 1.0, "customers": 69, "left": 47, "predicted": 0.7636 },
  "out_of_range": []
}

`contributions` lists all four inputs (push from an average customer, in log-odds), `observed` is what happened to held-out customers in the same score band, and `out_of_range` names inputs outside the range the model was trained on.

The backend uses the saved input-feature order when building the model input. It validates that supplied values are non-negative and within the API's defined limits. An actual response depends on the saved model.
How to read the dashboard
The dashboard's historical churn rate is calculated as the number of records labeled Yes divided by the total number of records.

The grouped charts calculate the percentage of customers within each group who churned. For example, the bar for customers with two complaints represents the fraction of that group with Churn = Yes, not the fraction of all churned customers who made two complaints.

These charts can reveal useful patterns in the simulated data, but they do not establish why a customer left and should not be interpreted as a real touch customer analysis.
Current limitations and future improvements
This version is a working local demonstration, with several intentional limits:
- Synthetic data: There are no real touch customer records or confirmed real-world outcomes.
- Model performance: The selected model misses a substantial share of churn cases, and the probabilities are only calibrated on simulated customers, and run somewhat high above 60%.
- Limited features: Only four behavior and billing features are used; contract types, payment history, service quality, and other potentially important factors are absent.
- No user accounts or history: Predictions are not stored, and there is no authentication or persistent customer management.
- Local development setup: The backend and frontend run on local ports; a Docker setup for hosting is included, but there is no login or rate limiting.
Good next steps would be to evaluate on real, appropriately anonymized data (if permission is granted), set a threshold from real contact and churn costs, improve feature engineering, add stronger automated tests, and implement secure storage only if the project actually needs it.
Why I built this
This project was an opportunity to put a complete machine learning workflow into practice rather than stop after training a model in a notebook. It covers data inspection, feature preparation, model comparison, threshold selection, honest evaluation, saving a model for reuse, building an API, and connecting the result to a usable frontend.

The main lesson is that a machine learning system is more than a good accuracy score. It also needs understandable inputs, sensible evaluation, reliable integration, and clarity about the quality of the data behind its predictions.
Project type: Educational machine learning and full-stack web application
Industry scenario: Telecommunications customer retention
Data: Synthetic touch-style records — not affiliated with or supplied by touch Lebanon