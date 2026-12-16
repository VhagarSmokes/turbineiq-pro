# A beginner’s guide to the project

Start with one case, then trace how each technology helps produce the numbers.

| Tool or concept | What it does here |
|---|---|
| Python | Runs the model experiments, local server and calculations. |
| CSV and ZIP | A CSV stores a table as text. One ZIP groups the annual files for transport. |
| pandas and NumPy | pandas manages labelled rows and columns. NumPy performs numerical calculations on arrays. |
| scikit-learn | Supplies regression models, preprocessing and evaluation functions. |
| Ridge and linear regression | Estimate a weighted sum of inputs. Ridge penalizes large coefficients. |
| Linear SVR | Fits a linear prediction with a tolerance for small deviations. |
| Random Forest and Extra Trees | Average many decision trees. Extra Trees randomizes candidate split thresholds. |
| XGBoost, LightGBM and CatBoost | Train trees sequentially to reduce errors left by earlier trees. |
| Neural network | Learns intermediate nonlinear features from scaled inputs. |
| Optuna | Chooses model settings to test using a validation score. |
| SHAP | Breaks an individual estimate into a baseline plus contributions. |
| Partial dependence | Averages model responses while varying one input. Correlated readings can make some combinations unrealistic. |
| Isolation Forest | Looks for points that are unusually easy to isolate with random splits. |
| Local Outlier Factor | Compares a point’s neighbourhood density with nearby densities. |
| One-class SVM | Learns a boundary around familiar data and scores deviations. |
| HTML, CSS and JavaScript | Define page structure, style and interactive controls. |
| SVG and Canvas | Draw charts, paths and animated illustrations in the browser. |
| Three.js and WebGL | Three.js defines objects and lights. WebGL renders the 3D view on supported devices. |
| TypeScript, React and Vite | TypeScript checks input shapes, React updates the finance interface and Vite bundles the module for local use. |
| Node.js and npm | Run frontend development tools and install their dependencies. |
| JSON | Stores the model trees and experiment summaries the dashboard reads. |
| FastAPI, Pydantic and Uvicorn | Define API routes, validate request fields and run the Python web service. |
| SQLite and PostgreSQL | SQLite stores local data in a file. PostgreSQL is a separate database service. |
| SQLAlchemy and Alembic | Translate Python operations into database queries and manage schema changes. |
| Docker Compose | Describes how to start application and database containers together. |
| Git and GitHub Actions | Git tracks source revisions. Actions can run automated checks after a push. |
| Playwright | Drives a browser to check input changes, navigation and downloads. |
| Vercel | A potential host for the static browser application. The database service needs its own setup. |

## Suggested learning path

1. Read the first case in the dashboard and recompute an error by hand.
2. Trace a feature from an annual CSV to the prediction in public/model.json.
3. Compare the validation ranking in public/study.json with the 2015 ranking.
4. Derive net specific work and check the cycle energy balance.
5. Run one API request and inspect the saved result locally.
