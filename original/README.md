# TurbineIQ — Gas Turbine Emissions Intelligence

A Streamlit web application for the gas-turbine CO / NOx prediction project.

## Features
- Upload the five annual UCI CSV files, a ZIP containing them, or a combined CSV with a `YEAR` column.
- Data validation, missing-value handling and duplicate removal.
- Train Linear Regression, Random Forest (50 trees, seed 42) and optional SVR (StandardScaler + RBF SVR, C=10, epsilon=0.1).
- Chronological evaluation: all years before the latest year for training, latest year held out for testing.
- Interactive prediction studio for nine operating variables and two emission outputs.
- Model metrics, charts, cleaned-data export and benchmark CSV export.

## Run locally
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
streamlit run app.py
```

## Deploy on Streamlit Community Cloud
1. Create a GitHub repository and upload `app.py`, `requirements.txt`, and `README.md`.
2. Open https://share.streamlit.io/ and connect GitHub.
3. Select the repository, branch, and `app.py` as the main file.
4. Deploy.
5. Open the app and upload the five `gt_2011.csv` ... `gt_2015.csv` files, or a ZIP containing them.

## Expected CSV columns
`AT, AP, AH, AFDP, GTEP, TIT, TAT, TEY, CDP, CO, NOX`

For a combined CSV, add a `YEAR` column. If no YEAR column is available, the app uses a reproducible random 80/20 holdout and labels it clearly.

Dataset: UCI Machine Learning Repository, Gas Turbine CO and NOx Emission Data Set (dataset 551): https://archive.ics.uci.edu/dataset/551

## Important
This is a research / educational estimation tool. Model outputs are not certified measurements, safety thresholds, turbine-control recommendations or evidence of regulatory compliance. Validate independently before any real operational use.
