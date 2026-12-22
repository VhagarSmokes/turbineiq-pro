# Emissions benchmark and audit

## What the results support

The browser and API estimate **concurrent** CO and NOx concentrations from nine measured variables and their derived temperature drop. They do not forecast a future hour. The reference model is the existing XGBoost model, with 100 depth-four trees per pollutant. The research benchmark evaluated 12 model configurations separately per gas. It did not silently replace the deployed trees or their explanations.

| Gas | Configuration | Mean annual validation MAE | 2015 MAE | 2015 R² |
|---|---|---:|---:|---:|
| CO | Linear | 0.954 | 1.309 | 0.324 |
| CO | Reference XGBoost | 0.837 | 1.042 | 0.474 |
| CO | Tuned XGBoost | 0.788 | 1.116 | 0.436 |
| NOx | Linear | 6.651 | 7.641 | 0.259 |
| NOx | Reference XGBoost | 6.378 | 9.018 | 0.078 |
| NOx | Tuned XGBoost | 6.088 | 8.608 | 0.126 |

Mean absolute error uses mg/m³. Both tuned models ranked first by the prespecified validation criterion. On the subsequent year, the tuned CO model performed worse than the reference model. Linear regression beat both boosted NOx models. Earlier project work had already inspected 2015, so this is a **retrospective evaluation**. A credible deployment decision would need another period or plant, and a frozen scoring protocol. The apparent validation advantage of a tuned model includes selection on the same three folds. This is not a nested validation estimate.

## Data provenance and cleaning

[UCI Gas Turbine CO and NOx Emission Data Set, 2019](https://doi.org/10.24432/C5WC95) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original five annual CSV files are bundled in `research/uci.zip`. The app derives selected cases, labels, predictions, model weights and summaries. SHA-256 of the archive is 55fdb1acc25f05bd9c77aac285c424e9154ffb0dbf1bbadb56b69a1142231295.

The loader checks expected column order, coerces invalid numbers to missing, drops incomplete rows and removes exact duplicate rows within each year. It rejects negative values for selected nonnegative columns. There were 36,733 input rows, zero incomplete and seven duplicate rows. No identical full observation including targets crossed the 2014/2015 split. The 29,342 training observations cover 2011–14. The test set contains 7,384 observations from 2015. IQR fences flag extreme training values for inspection, while all valid extremes stay in the study. Discarding large CO readings could make the model look artificially good.

The train matrix has rank nine for ten variables. Inlet temperature minus outlet temperature creates an exact linear dependency. Compressor discharge and gas turbine exhaust pressures also correlate strongly (r ≈ 0.992). Avoid interpreting individual coefficients as unique physical effects. The six-feature Ridge variant selects features separately within each fold. The dashboard correlation table describes the combined dataset and is excluded from model selection.

## Model comparison

1. Fit on 2011 and validate on 2012. Expand training through 2012 and then through 2013 for validation on 2013 and 2014. Keep each year intact. Rank candidates by the equally weighted mean of the three annual MAEs. All learned scaling and selection steps fit within training partitions.
2. Compare ordinary least squares, Ridge, six-feature Ridge, linear support vector regression, Random Forest, Extra Trees, gradient boosting, XGBoost, LightGBM, CatBoost and a small scaled multilayer perceptron. The MLP tests a nonlinear alternative to tree ensembles. Large neural or sequential models would need stronger support for temporal continuity and generalization.
3. Include a second XGBoost configuration selected by ten seeded Optuna trials per target. Search tree count, depth, learning rate, minimum child weight and L2 regularization. The full trial logs and per-year scores remain in the target JSON files.
4. Refit each candidate on all training years. Report the test MAE, median absolute error, root mean squared error, R² and RMSE divided by the test target range. Fit seconds and inference milliseconds refer to a single final fit and a batch of 7,384 rows. Hardware and runtime affect both timings.

## Why the NOx result is weak

The reference NOx model overestimated concentrations by **8.11 mg/m³ on average**. Mean measured NOx fell from 70.01 in 2013 to 60.08 in 2014 and 59.89 in 2015. The tuned model's annual validation errors increased from 3.88 to 5.60 to 8.78 mg/m³. The change in performance was visible before 2015.

Test humidity averaged 68.65% versus 80.18% in training, a shift of −0.84 training standard deviations. A humidity-only explanation fails a simple check. Below the training tenth percentile of 59.76%, test MAE was 7.98 for 1,898 rows. The remaining 5,486 rows had a larger MAE of 9.38. The measurements support a changing operating distribution and systematic bias. They do not establish a cause. Changes in fuel, emissions-control configuration or instrumentation would require independent plant records. A future study should preregister a recent-year baseline and compare calibration by operating regime.

## Diagnostics and uncertainty

- Residuals are estimates minus measurements. The histogram covers all test rows. The 100-case view is deliberately enriched for flagged conditions.
- A symmetric error band uses the 90th percentile of absolute forward-validation errors for the reference model. Half-widths of 1.81 for CO and 13.05 for NOx covered 86.0% and 75.4% of 2015 measurements respectively. The distribution shifted. These are descriptive estimates without a guaranteed coverage rate.
- Mean absolute TreeSHAP effects summarize the reference models over 2015. Local effects add to the prediction when combined with the reference baseline. Correlated inputs can share predictive information.
- Partial dependence varies the most prominent measured input over 19 training quantiles while averaging over 512 training cases and recomputing temperature drop. Some combinations can be physically implausible. This view describes model behavior only.
- Learning curves use growing prefixes of pre-2014 records and evaluate on 2014. Prefix changes affect operating mix as well as sample size.

## Unusual conditions

Isolation Forest uses all ten inputs. Local Outlier Factor (novelty mode, 25 neighbors) and RBF one-class SVM use the nine measured inputs standardized against training data. The former two algorithms set training contamination to 2%. The SVM uses ν = 0.02. Test flags numbered 337, 1,444 and 876 respectively. Only 137 observations were flagged by all three. Percentile scores compare each detector with its own training score distribution. LOF's novelty scores and its in-sample reference use slightly different neighborhood conventions. Sensor z-scores indicate atypical readings and do not explain each model mathematically.

The app samples the first 25 Isolation Forest flags and first 75 other cases, restored to file order. Case numbers represent this subset, not clock times. These data contain no failure labels. Detection precision, equipment damage, remaining life and preventive savings cannot be measured from these flags.

## Reproducing the evidence

Use a separate Python 3.12 environment from the project root. The lightweight audit requires NumPy and pandas only. The full benchmark also needs the research dependencies and a working OpenMP runtime. The default replay uses the frozen parameter schedule and writes to a new directory under research/runs. It compares candidate scores with the archive. Use --search for a separate exploration.

```powershell
py -3.12 -m venv .research
.\.research\Scripts\python.exe -m pip install -r research/requirements.txt
.\.research\Scripts\python.exe research/verify.py
.\.research\Scripts\python.exe research/benchmark.py
.\.research\Scripts\python.exe research/verify.py
.\.research\Scripts\python.exe standalone.py
```

The checked-in reference weights are sufficient for the benchmark. To regenerate those first, run `python train.py research/uci.zip` inside the activated research environment. The study includes the existing reference XGBoost trees as a consistency check. Fixed seeds help reproduce scores, but numerical libraries and version ranges can affect results. The release pins the tested scientific packages in research/requirements.txt. See docs/evidence/replay.json for the resolved replay versions. Retraining the reference weights can modify served files. Do it in a disposable checkout.

`research/verify.py` independently loads the raw archive, checks counts and split integrity, compares model rankings and trial selection, evaluates exported trees over all test rows, and reconciles browser predictions, measurements and sampled SHAP effects. The audit verifies stored candidate metric relations. It does not independently retrain every candidate.
