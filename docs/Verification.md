# TurbineIQ Pro | Local release candidate 2.2

Local review only. Extract the ZIP, open the folder containing preview.py in VS Code and run ` .\start-local.cmd ` in a PowerShell terminal. The dashboard uses browser storage. Use start-api.cmd separately for database saves and Excel.

## What changed after 2.1

- A scenario edit now saves its previous inputs when the value changes. Focusing an unrelated field used to overwrite Undo.
- A blank sensor field used to print NaN in Reports. Reports now request a complete set of inputs. Valid reports include recorded and estimated concentrations side by side, the edited scenario range warning and the independent annual assumptions.
- Clearing the tariff and then changing a second field used to set the tariff to zero. The finance form now tracks each empty field separately.
- The overview used one detector to describe overall sensor status. Twenty-four of 100 examples had no Isolation Forest flag but triggered another detector. The selector and status now use the combined count. The anomaly explorer can filter cases and export the matching scores. Its control chart retains the complete 100-case context.
- Copilot links for a specified anomaly case now use that case. Annual, cycle and scenario calculations have their own state. The assistant explains this distinction when asked to apply a case number to them.
- Reset in the 3D view now also stops the animation and rewinds it. Corrected control names and clarified local browser storage versus database storage in the documentation.

## Reproducible checks

Run the following from the extracted directory with Python 3.12. For the normal preview use start-local.cmd in PowerShell. Backend testing requires the packages in requirements.txt. For the browser tests also install playwright, PyMuPDF and Pillow and run python -m playwright install chromium. Use an available loopback port 8000. The study audit needs NumPy and pandas. Finance unit tests use Node 24.

```sh
python test.py
python verification/gateway.py
python research/verify.py
python verification/linear_check.py
node verification/thermo.test.js
npm --prefix workspace-ui test
python verification/release.py
python verification/extras.py
python verification/points.py
python verification/render3d.py
python verification/packaged.py
```

Run python test.py again with TURBINEIQ_TEST_DATABASE_URL pointing to an empty disposable PostgreSQL database for the PostgreSQL check. The browser review here used headless Chromium with software WebGL on Linux. The browser test starts its own preview and local SQLite API. Test images and PDF go to a sibling evidence directory. The 3D test needs WebGL 2.

## Scientific review

The UCI archive checksum matched the study. Five years contained 36,733 rows, zero missing rows and seven duplicates, all in 2014. The 29,342 training and 7,384 evaluation records had no matching complete rows across the split. Recomputed metrics from the shipped tree ensembles and independently fitted least squares baselines agreed with the displayed values.

| Gas and model | MAE (mg/m³) | RMSE (mg/m³) | R² |
|---|---:|---:|---:|
| CO, XGBoost | 1.042 | 1.620 | 0.474 |
| CO, linear | 1.309 | 1.838 | 0.324 |
| NOx, XGBoost | 9.018 | 10.689 | 0.078 |
| NOx, linear | 7.641 | 9.584 | 0.259 |

The 20.4% CO and 15.3% NOx relative error reductions use different denominators, as stated on slide 2. All five measured temperature bands were recalculated. Case 58 and SHAP sums for both gases reconciled within 0.001 mg/m³ across all 100 examples. The study checks stored ranking, split, normalization and error relationships for twelve candidates per gas. Full training and all candidate timing measurements were not repeated. The previously examined 2015 comparison cannot establish generalization to another plant. The displayed model is the original XGBoost reference. Its low NOx R² makes NOx estimates particularly uncertain.

The air-standard equations conserve specific energy. The ideal cycle at pressure ratio 10 has 48.2% efficiency. At the default nonideal efficiencies the net work is 262.804 kJ/kg. The chamber uses a prescribed field and illustrative heat transfer. Annual cost arithmetic uses MWh × 1,000 kWh/MWh and deducts downtime once. At default settings 135 × 7,880 MWh times ₹1,500/MWh less ₹5 million gives ₹159.07 crore. Price sampling illustrates sensitivity to assumed ranges. It is not a market forecast.

## Verification matrix

Rows group controls with the same observable outcome. Partial means the named subset was exercised. Untested paths remain explicitly outside the pass decision.

| Area and controls | Expected result | Observation | Status |
|---|---|---|---|
| Study audit and scientific claims | Reproduce held-out scores, row counts, split and local explanations | Calculations above matched the product | Pass |
| API GET /health, /metrics, /anomalies, /openapi.json, / | Identify storage, show test counts and case data, serve schema and interface | Both engines returned the expected storage, 7,384 evaluation rows, 100 cases, schema and page | Pass |
| POST /predict | Persist nine valid inputs and return consistent estimates | Database values matched. Both outputs on 100 cases checked through the scoring function. Short, nonnumeric, oversized and foreign-origin submissions rejected | Pass |
| GET /runs, GET /runs/{number}, PATCH and DELETE /runs/{number} | Create, retrieve, rename, remove | Latest row and detail matched, label updated, deletion returned 204 and subsequent lookup 404 on both engines | Pass |
| POST /datasets | Count unique, duplicate and malformed rows | One of each returned. Invalid CSV header rejected with 422 and wrong media type with 415 | Pass |
| POST /thermo and /finance | Conserve energy and compute annual margin | Ideal efficiency, real energy balance and ₹1,590,700,000 verified. Invalid ratio and excessive outage rejected | Pass |
| POST /report.xlsx | Produce a readable workbook with case-appropriate content | Five sheets, a chart and matching CO in B2. Arbitrary scenario omitted attribution | Pass |
| API docs /docs, /redoc, /docs/oauth2-redirect and key mode | Return documentation HTML and restrict access | Verified all three response bodies. No key and wrong key returned 401, valid key returned runs, health remained accessible. Interactive docs untested | Partial |
| Portfolio content | Match implemented features, study results and operating limits | Reviewed README, six slides and notes, engineering report, résumé and demo. Updated stale navigation and database instructions | Pass for content |
| Windows scripts and VS Code build task | Launch preview or optional API from extracted root | Inspected paths, fallback, working directory and port. Linux equivalents exercised. Native cmd.exe, VS Code and Windows installation untested | Partial |
| Docker, Actions, Vercel | Build containers, run hosted checks, serve static bundle | Configuration reviewed only. No Docker executable or hosted run. No publication attempted | Untested |
| Archived original Streamlit project | Preserve legacy reference | Files retained separately. Legacy UI and retraining excluded from this release review | Untested |
| Header, navigation and help | Reach each of 15 pages, dismiss dialogs and select a search match | Brand, nav, breadcrumbs, Reports, stage links, both guide paths, close buttons, Ctrl+K, no-match, Escape and Enter reached expected states | Pass |
| Overview | Previous, next, select case, chart hover and click, explanations and readings | Case 58 CO 4.52 vs 4.50 measured. Case 100 NOx 107.45 predicted. Click selected another case. Both predictions and combined detector labels checked over all 100 cases | Pass |
| Machine atlas | Open stage illustrations and destination pages | All six images loaded. All 12 stage links across both pages led to their intended headings | Pass |
| 3D turbine | Play, pause, cutaway, split, heat, reset, drag, zoom, full screen and six component buttons | Software WebGL 2 at 800 px. Pixel differences after view changes, stable paused frames, full screen entered and exited, all six component details changed | Pass |
| 3D fallback | Make component details usable without WebGL | Explicitly denied WebGL 2 at 390 px. Static view appeared, 3D controls hidden, intake selection displayed component 01 | Pass |
| Brayton cycle | Synchronize five sliders, reject invalid pressure ratios, reset and idealize | All five paired values matched. Zero ratio blocked result, reset returned 262.8 kJ/kg and ideal returned 48.2%. Node verified pressure ratios 2–35 | Pass |
| Combustion & swirl | Change gas, speed ratio, air/fuel ratio, axial speed, peak and spread. Restore defaults | NOx band 98.42, path 0.90 to 2.01 m, changed field or outputs, 20 ms and 160 kW then 30 ms on reset | Pass |
| Scenario lab | Synchronize nine slider fields, edit, undo across focus, reset, warn, compute one-record cost and export | All sliders synchronized. −70 °C warned. Missing input disabled export. Negative rate rejected, zero tariff produced ₹0 and 130 MWh at ₹2/kWh net gave ₹260,000. CSV contained 130 | Pass |
| Saved scenarios | Save locally, reload, compare and load | Saved 130 MWh, changed to 140, restored 130. Separate saved 123 persisted after reload. Back links returned to lab | Pass |
| Pareto explorer | Filter yield, CO, NOx, rate, detector exclusion and error bands. Reset, choose by table, selector or plot and inspect | Default 6 frontier cases among 50 eligible. Constraints changed results, zero CO produced empty state. Error-band switch tested at NOx ceiling 75. Selected case mapped to Overview | Pass |
| Energy economics | Update all nine assumptions, copy yield, handle blanks and reset | Every field changed output. Blank tariff stayed blank across edits. Reset restored ₹159.07 crore. Scenario transfer copied 130 MWh. Seven Node assertions covered costs and reproducible 3,000-draw simulation | Pass |
| Model comparison | Change target, open drift and download benchmark CSV | NOx displayed 6.088 selection score. Drift opened. Parsed header and 24 model rows | Pass |
| Anomaly detection | Filter all, any, three and none. Select cells, sensors, table shortcuts and plot points. Open case and export | CSV row counts and flags agreed with every filter. Relative humidity appeared. Case 100 propagated to the diagnostics and overview | Pass |
| Dataset explorer | Navigate, search, select range and source, upload, download and inspect table links | Next page started at 11. Inside and outside rows filtered. Positive lookup found 116.27. Empty lookup disabled download. Bad header rejected. Downloaded template scored four rows, restored 100 examples | Pass |
| TurbineIQ Copilot | Six prompts, Ask, Enter, context links, validation, unknown topics | Topic-specific answers included SHAP, yield, Isolation Forest, net work, revenue and linear comparison. Checked CO, NOx, anomaly links, Pareto, swirl, separate annual assumptions, case 0 and unknown text | Pass |
| Reports | Print, download CSV, prevent invalid output | Print action invoked. Chromium rendered two A4 pages containing measured and predicted values, inputs and separate calculations. Both pages inspected. Blank input blocked the report. CSV had a header and one row | Pass |
| Settings | Persist theme and advanced labels | Changed both options, reloaded and observed light mode and sensor codes. Returned to defaults | Pass |
| Browser with local API | Save run and download Excel through the UI | SQLite returned a saved-run receipt. Reopened workbook had five sheets and 4.52 in Scenario B2 | Pass |
| Layout and errors | Fit the screen, display complete content and handle invalid states | All 15 views checked for page overflow at 390 px. Inspected overview and cycle screenshots at 375 and 1440 px. Main suite completed without uncaught page errors | Pass |

## Coverage boundaries

The main suite ran offline and over preview.py at 375 × 960 and 1440 × 960 in Chromium 133. The two other browser runs checked extra interactions at 390 and 1440 px. The rendered 3D test is a separate run. The browser executable was supplied through TIQ_BROWSER in this environment. The older browser_test.py and verification/controls.py also ran with the local browser path and test output locations adapted. The first fallback probe allowed software WebGL, so the final test explicitly returned no WebGL 2 context. The Pareto error-band test used a tighter ceiling because the original broad ceiling left membership unchanged.

No interactive native print dialog, physical phone gestures, browser other than Chromium, external API gateway, interactive Swagger execution, accessibility certification or long-duration load test was verified. Developer tooling emitted a Starlette deprecation warning for the HTTPX test client. It did not prevent either database suite from completing. Copilot matches supported questions locally. It has no external language model. Detector flags are screening signals. Recorded readings, scenario estimates, and idealized cycle, chamber and price simulations have different meanings. None establish equipment health or operating limits.

## Clean package check

The input TurbineIQ-v2.1.zip was retained separately. Its SHA-256 is bcca129630f2e19ca5f520984c1142ef82bb42957588fc1599087e1f05d63ba6. The release includes built web assets, licenses, source, lockfiles, selected model data and research/uci.zip. The Compose development password is a public local example. Replace it before using any shared database. No external publishing was attempted.

For the clean-start check, unzip into an empty folder, run the commands above and use python verification/packaged.py for the shorter offline and HTTP interaction check. The packaged copy of offline.html and the separately supplied HTML should have identical hashes. Keep the browser HTML, local preview and API on their own origins when comparing saved data.
