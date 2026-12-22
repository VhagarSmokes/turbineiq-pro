# TurbineIQ Pro • Windows preview

The first launch needs internet access for the verified assets. Open the folder containing preview.py in VS Code. Choose Terminal → New Terminal, then run:

    .\start-local.cmd

Or press Ctrl+Shift+B to run the included default build task. Review the task and script before running them. Python 3 serves only the public folder on your computer and opens the browser. After setup, you can open offline.html directly without a server.

## Quick checks

1. Check Case 58. CO should read 4.52 predicted and 4.50 measured.
2. Select case 100. XGBoost estimates should be 13.07 for CO and 107.45 for NOx in mg/m³.
3. Open Scenario lab. Change ambient temperature to -70. Look for the training range warning. Reset inputs to restore the recorded readings.
4. Set the tariff to zero and check that revenue becomes ₹0.
5. Open All tools → Combustion & swirl and change the speed ratio. At zero, the path becomes straight.
6. Stop the server with Ctrl+C. The offline file only needs its tab closed.

The preview scores the exported trees in your browser. Save locally keeps up to twelve scenarios in the current browser. Preferences also use browser storage. The preview does not run Streamlit or retrain the models. To test FastAPI and PostgreSQL separately, follow the local API instructions in README.md using Docker Desktop. Save run and Excel workbook require the API at http://127.0.0.1:8000. On Windows, start-api.cmd installs the API dependencies in a virtual environment and starts it with SQLite by default.
Run python verification/controls.py from this directory with preview.py running on port 8080 and Playwright Chromium installed. Copilot recognizes topic keywords and case numbers locally. Try Explain NOx in case 100.
