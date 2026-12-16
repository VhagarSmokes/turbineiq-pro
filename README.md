# TurbineIQ Pro | Gas turbine emissions

Open offline.html or double-click start-local.cmd. Use All tools to explore the workspace. For database history and Excel exports use start-api.cmd. Start with [the verification matrix](docs/Verification.md), [the release guide](docs/Release.md), [ML audit](docs/ML.md), [backend](docs/Backend.md) and [career materials](docs/portfolio/Career-Kit.md).

![TurbineIQ](docs/screenshots/main.png)

Team 09's original Streamlit workflow is preserved in original/ with its own dependencies and CSV upload, RF, linear and SVR support. Pro adds a separate browser application, FastAPI and PostgreSQL. No cloud account is needed for inference.

## Try the demo

Run python -m http.server 8080 --directory public and open http://localhost:8080. For a single offline file run python standalone.py and open offline.html in the project directory. Choose a case, inspect its measured CO and NOx and the three largest signed SHAP effects, edit one sensor and reset. Browser scoring runs exported XGBoost trees. The overview always explains the recorded case. Scenario lab edits stay separate. Select Combustion & swirl to compare grouped 2015 measurements and explore a kinematic airflow model. This illustration uses a fixed-radius helix and does not solve fluid dynamics.

## Model audit

[Gas Turbine CO and NOx Emission Data Set (2019), UCI Machine Learning Repository](https://doi.org/10.24432/C5WC95), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived features, selected cases, statistics and predictions included. Download the original ZIP from UCI and run python train.py path/to/archive.zip after installing research/requirements.txt under Python 3.12.

29,342 readings from 2011–14 train the models. 7,384 readings from 2015 evaluate them. Dropped missing rows and exact duplicates including year. Model selection used earlier years. The 2015 results have been examined and are retrospective. Pearson correlations describe the entire dataset. DeltaT is TIT minus TAT. It depends on two existing predictors, so do not interpret SHAP attribution as physical causality.

| Target | Model | MAE mg/m³ | RMSE mg/m³ | R² |
|---|---|---:|---:|---:|
| CO | Linear | 1.309 | 1.838 | 0.324 |
| CO | XGBoost | 1.042 | 1.620 | 0.474 |
| NOx | Linear | 7.641 | 9.584 | 0.259 |
| NOx | XGBoost | 9.018 | 10.689 | 0.078 |

The studio demonstrates XGBoost for both targets. NOx generalisation is weak. Isolation Forest at 2% training contamination flagged 337 holdout rows. The showcase deliberately includes the first 25 flagged and first 75 unflagged cases. Metrics cover the entire holdout. Flags do not predict failures. Revenue and cost equal TEY in MWh times 1,000 times the respective illustrative INR per kWh rate. Educational use only.

## Local API and database

Run docker compose up --build and open http://localhost:8000. Use Save run in Scenario lab, then open /docs to inspect GET /runs/{number}. POST /predict takes nine numbers in AT, AP, AH, AFDP, GTEP, TIT, TAT, TEY, CDP order. Run python test.py in an environment with the backend dependencies for the disposable SQLite suite. To test PostgreSQL, set TURBINEIQ_TEST_DATABASE_URL to an empty disposable PostgreSQL database first. The local database uses development credentials and persistent storage. Keep the unauthenticated service private.

## Release

The GitHub Actions workflow is configured to check Compose on push and PR and package a Docker image on main. Vercel should use Other with public as static output, no build step. Only the browser studio runs on Vercel. API storage and original Streamlit uploads run separately. No deployment credentials are included.

## Optional browser tests

With the preview server on port 8080, install Playwright in a development environment using python -m pip install playwright and python -m playwright install chromium. Run python browser_test.py in another terminal. This checks both the standalone and served versions and writes test screenshots and a print preview to the current directory.
