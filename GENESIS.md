# TurbineIQ Pro · Release and interview notes

[Desktop](docs/evidence/overview-1440.png) · [Mobile](docs/evidence/overview-375.png) · [Changes](CHANGELOG.md)

[Voice and analytics release checks](VOICE.md)

## Acceptance status

| Area | Outcome | Scope |
| --- | --- | --- |
| Application | Pass | [Desktop and mobile workflows](docs/evidence/web.txt) in Chromium |
| Core tests | Pass | [Regression and validation checks](docs/evidence/back.txt) and isolated Python 3.12 installation |
| Model and data | Partial | Scoped findings and limitations in this guide and the README |
| Browser deployment | Pending | This revision was checked locally. Upload and check the new deployment separately. |
| Containers and CI | Unverified | Configuration included. No local Docker engine or hosted workflow run. |
| Public production | Open | Verify GitHub and Vercel release status separately. The hosted browser demo excludes the local Python services. Identity, hardening and operational monitoring remain outstanding. |

## Operations

**Run.** Open offline.html or start-api.cmd. For Linux use an activated Python 3.12 environment with requirements-linux.lock and run python -m uvicorn app:app --host 127.0.0.1 --port 8000 --no-proxy-headers. The API advertises its capabilities via the model response, so saving works on other ports too. The static copy supports browser-local saves only.

~~~mermaid
flowchart TD
  A[UCI annual data] --> B[Forward folds]
  B --> C[Frozen study replay]
  C --> D[Run manifest and review]
  E[Approved XGBoost trees] --> F[Browser scenario lab]
  E --> G[FastAPI scoring]
  F --> G
  G --> H[SQLite or PostgreSQL]
  H --> I[Run history and monitoring]
~~~

**API.** POST /score returns concentrations, model hash and training-bound flags without persistence. POST /predict adds a stored run. GET /runs lists records. PATCH or DELETE /runs/{id} changes a record. GET /monitoring reports counts by sensor over up to 1,000 recent saves. Atmospheric, exhaust and discharge pressure must be positive. Temperatures must exceed absolute zero, TIT must exceed TAT, humidity must be 0–100%, and energy and pressure drop must be nonnegative. These checks apply to scoring and the lab. The workbook and CSV inspection routes retain their original numeric contracts.

**Evidence.** The full replay matched all 20 archived trial results and 12 candidate metric sets per gas to the specified tolerances. One neural network reached the iteration cap. See [manifest](docs/evidence/replay.json) and [training log](docs/evidence/replay.log). On 7,384 held-out rows, the deployed CO and NOx MAEs were 1.0424 and 9.0181 mg/m³. Linear regression had lower NOx MAE at 7.6406. The historical validation winner and the served model are distinct. The overview uses precomputed TreeSHAP. Scenario lab computes single-case Shapley differences on demand. The assistant uses local rules. No failure-risk labels, online model updates or generative explanations are claimed.

Run python test.py, python verification/gateway.py, python -m unittest discover -s tests and node verification/thermo.test.js. For full UI checks install playwright, pymupdf and Playwright Chromium, then run python verification/release.py. See docs/ML.md for replay and docs/Backend.md for configuration. PostgreSQL 16.2 and SQLite were tested independently. The application remains single-operator. Set TURBINEIQ_API_KEY only behind a trusted gateway. Never embed a key in browser assets. Stop writes before taking an SQLite backup or use pg_dump for PostgreSQL. Rehearse restoration into an isolated database, verify /health and run counts, then restore the compatible application and schema together.

Set POSTGRES_PASSWORD and run docker compose up --build --wait to use the optional database stack. Use a private host. Publish only the intended static output. For a rollback redeploy the previous verified static archive or rebuild from an earlier trusted checkout. Preserve any private operator data separately. The static demo has no paid model API dependency. Hosting charges, external data contracts and production compute costs have not been measured.

## Interview preparation

| Level | Question | Answer |
| --- | --- | --- |
| Beginner | Does the model forecast a future hour? | It estimates simultaneous concentrations from the measured operating conditions. |
| Intermediate | Why freeze the trials? | A seed alone cannot guarantee identical optimizer proposals across versions. Replay refits the same candidates before comparing metrics. |
| Advanced | Why keep track of the better linear result? | A validation winner can lose on a different year. Investigate residuals by operating regime and use a new time holdout before replacing production weights. |

**Portfolio wording**

Reproduced 20 emissions-model trials across time-based folds and validated browser and API predictions against 7,384 held-out turbine observations.
