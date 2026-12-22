# TurbineIQ Pro · Technical field guide

[Installation and architecture](README.md) · [Tests](VALIDATION.md) · [Voice and physics](VOICE.md) · [Interview questions](GENESIS.md)

## Demonstrate an edited case

Choose a recorded case in Overview. In Scenario lab change turbine inlet temperature and electricity output. Choose **Explain changes**, then export contributions. The browser evaluates every subset of changed sensor values using the original case as reference. Two edited inputs require four combinations per gas. At most nine measured inputs change, so a full calculation needs 512 combinations per gas. The temperature difference is always recomputed. Marginal changes are weighted by the proportion of input permutations in which that subset appears before the input of interest. The sum plus the original estimate must reproduce the edited estimate within 1e-7 mg/m³. Invalid intermediate combinations abort the calculation.

The original Overview shows TreeSHAP against its own baseline. The new breakdown answers why a prediction moved relative to one record. Changing the reference can change the attribution. Associations are descriptive. They establish neither physical cause nor a safe working point.

~~~mermaid
flowchart TD
  I[Validated measurements] --> X[Recompute temperature difference]
  X --> M[Versioned XGBoost trees]
  M --> R[Score or save]
  R --> S[Scenario database]
  S --> D[Input drift]
  I --> A[Compare with recorded case]
  A --> C[Evaluate edit combinations]
  C --> E[Check additive explanation]
  M --> L[Pair with measured CO and NOx]
  L --> B[Errors by operating range]
  B --> H[Evaluation registry]
  T[Cycle settings] --> P[Independent Brayton calculation]
  P --> G[Feasible pressure ratio grid]
~~~

## Monitor quality

Open **Model scores** and switch between CO and NOx. The reference evaluates all 7,384 rows from 2015. A high PSI means the distribution has shifted. It does not by itself prove a model is wrong. Upload measurements to evaluate actual errors in the local Python edition. POST /monitoring/evaluate takes raw UTF-8 text/csv with these column names.

~~~csv
AT,AP,AH,AFDP,GTEP,TIT,TAT,TEY,CDP,CO,NOX
1.9532,1020.1,84.985,2.5304,20.116,1048.7,544.92,116.27,10.799,2,60
~~~

The row illustrates the format with hypothetical targets. Use aligned, genuinely measured concentrations in mg/m³. The endpoint accepts at most 10,000 records or 5 MB, discards exact duplicates and keeps no uploaded batch. The response includes the input hash and model hash. The MAE review rule requires at least 50 records and a rise over 20% from historical reference error. It is a diagnostic rule. A changed mix of operating conditions can move the error even without a model change.

With 100 or more rows, the first third in file order calibrates a nominal 90% residual band. On the remaining 4,923 reference records, observed coverage was 98.0% for CO and **57.7% for NOx**. The latter misses the nominal target. The separate [research study](docs/ML.md) uses earlier validation folds for calibration. Never mix these protocols or treat either as a guaranteed future interval.

~~~sh
python monitor.py --output quality.json
python monitor.py --csv observed.csv --output observed-quality.json
python monitor.py --embed --output evidence/quality.json
python standalone.py
~~~

The first command evaluates the included UCI archive. The second requires your own file. The third refreshes only the public UCI reference. Weekly CI is configured to replay the historical check. The CLI verifies a snapshot digest and appends metrics locally. The browser only exports the current result when requested. Review registry access separately and keep observed outputs out of source control.

~~~mermaid
erDiagram
  models ||--o{ evaluations : scores
  models ||..o{ tiq_scenarios : identifies
  models {
    text digest PK
    text artifact
    text created
  }
  evaluations {
    int id PK
    text model FK
    text batch
    text metrics
  }
  tiq_scenarios {
    int id PK
    datetime created
    string model_hash
    json sensors
    json estimates
  }
~~~

The registry in private/registry uses SQLite. Scenario persistence uses SQLAlchemy and Alembic with SQLite or DATABASE_URL for PostgreSQL. The digest is a logical link across stores. Back up both. The optional TURBINEIQ_API_KEY requires a trusted gateway to inject X-API-Key for browser calls. Avoid embedding it in public assets.

## Interview notes

- **What would you optimize?** The pressure-ratio grid has one variable and 331 points. Exhaust and power bounds can be reviewed directly. A gradient optimizer is unnecessary for this sweep. Differential evolution would need more coupled variables and a credible objective. Bayesian tuning belongs to the model study. The Pareto view exposes trade-offs among observed samples.
- **Which model would you deploy?** Retain model identity for reproducibility. Linear regression scored better on NOx in 2015. Confirm calibration and performance on a new time period before promotion. The data lack timestamped failure, vibration and maintenance labels.
- **What limits throughput?** Batch scoring and on-demand explanations are CPU work. Use larger offline batches with isolation and job monitoring for a fleet. The small local registry avoids a hosted tracking service. For team promotion, add artifact access controls and an approval trail.
- **Resume line.** Reproduced a time-split emissions benchmark over 7,384 held-out records, implemented operating-range monitoring and built a scenario explainer that reconciles predictions across up to 512 input combinations.

[Model metrics](evidence/quality.json) · [Physics checks](evidence/physics.txt) · [Browser and database checks](evidence/web.txt)
