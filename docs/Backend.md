# TurbineIQ local API

The static studio calculates estimates without the API. Use this service for database history, a validated CSV summary or an Excel workbook. In the project folder, double-click **start-api.cmd** on Windows with Python 3.12 available. The first run needs internet access to install dependencies into .venv. When startup completes, open http://127.0.0.1:8000 in a browser. Press Ctrl+C in the terminal to stop.

For a manual setup in Windows PowerShell, run these commands from the project folder.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

On macOS or Linux, use python3.12 instead of the Python launcher and .venv/bin/python for the virtual environment executable. The static preview on port 8080 and the server on port 8000 are distinct. Use the latter for saving to the database.

## Try a case

Open http://127.0.0.1:8000/docs for the interactive API. Expand POST /predict and select **Try it out**. Paste the JSON array below and execute. This creates a record. Copy its id into GET /runs/{number} to read the stored result.

```json
[1.9532,1020.1,84.985,2.5304,20.116,1048.7,544.92,116.27,10.799]
```

Use nine finite numbers in AT, AP, AH, AFDP, GTEP, TIT, TAT, TEY, CDP order. Their units are °C, mbar, %, mbar, mbar, °C, °C, MWh and mbar. The server derives TIT minus TAT. Outputs are estimates in mg/m³. The outside list checks individual training bounds. Even an empty list cannot establish joint plausibility.

| Method and route | Input and result |
| --- | --- |
| GET /health | Database availability and engine name |
| POST /predict | Nine numbers. Saves the scenario and returns id, CO, NOX and outside |
| GET /runs | Newest first. Use limit from 1 to 100 and offset for pagination |
| GET /runs/{number} | Single record, including timestamp and model file hash |
| PATCH /runs/{number} | JSON object with a label of up to 80 characters |
| DELETE /runs/{number} | Permanently removes the specified scenario |
| POST /report.xlsx | Same array as predict. Returns an in-memory Excel workbook. Measured values and SHAP require an exact match to a saved demonstration case |
| POST /datasets | UTF-8 text/csv body, unique sensor headers, optional YEAR, CO and NOX. Maximum 5 MB and 50,000 rows. Counts invalid and duplicate rows and scores the first clean row. No raw upload storage |
| GET /metrics | Demonstration metrics in MAE, RMSE, R² order and benchmark results |
| GET /anomalies | Full-test Isolation Forest count and selected case data |
| POST /thermo | Send {} for the default constant-property Brayton calculation. Temperatures in K, work and heat in kJ/kg, efficiencies as fractions |
| POST /finance | Annual INR scenario. Use output in MWh per hour, cost and tariff in ₹/kWh, then scheduled and lost hours. This endpoint computes the deterministic scenario. The UI simulates uncertainty separately |

To match the annual finance screen's default scenario, send this object. Convert fuel price times heat rate to ₹/kWh by dividing by 1,000.

```json
{"mwh":135,"tariff":5,"variable_cost":0.5,"fuel_cost":3,"scheduled_hours":8000,"downtime_hours":120,"maintenance":5000000}
```

## Storage and migrations

The default SQLite file is turbineiq.sqlite3 in the project directory. Keep it private. SQLite and PostgreSQL use the same SQLAlchemy schema. The tiq_scenarios table stores an integer primary key, UTC creation time, label, nine sensor values as JSON, estimates as JSON and a SHA-256 hash of the loaded model file. The separate tiq_schema_version table tracks Alembic migrations. Existing emission_runs data stays untouched.

For PostgreSQL, set DATABASE_URL in the terminal before starting the API. For a managed instance such as Supabase, use the provider's PostgreSQL connection string with its TLS settings, database credentials and appropriate schema permissions. Never place credentials in the public directory. The application disables prepared statements for pooler compatibility. Changing DATABASE_URL selects a different database and does not copy existing scenarios.

The service runs migrations at startup. For a separate migration step, run `python -m backend.storage` once with a migration role and then set TURBINEIQ_MIGRATE=0 when starting the API with restricted data-access permissions.

## Local deployment and verification

For Docker Desktop, set a URL-safe POSTGRES_PASSWORD in your shell and run `docker compose up --build --wait`. Open port 8000 after the health check succeeds. The PostgreSQL service uses a local development password and a persistent volume. Stop it with `docker compose down`. Keep the development configuration private.

Run `python test.py` to use a temporary SQLite file. Set TURBINEIQ_TEST_DATABASE_URL to a disposable PostgreSQL database for the same tests against PostgreSQL. The tests apply migrations and create, update and remove a test row. The GitHub workflow runs both sets of tests, checks the HTTP endpoint and archives the container image on pushes to main. It does not publish a live service.

This build is for one operator on a trusted computer. Loopback binding limits access. The server checks browser origins and request sizes and uses bounded schemas. TURBINEIQ_API_KEY enables a shared X-API-Key requirement on every route except /health, including the UI and API documentation. Use that mode only with a trusted server-side client or authenticated gateway. A public static browser bundle must never hold an API secret. Before public deployment, add per-user identity and record ownership, rate limits, managed secrets, encrypted transport and backups. The separate hosted studio has no database service.
