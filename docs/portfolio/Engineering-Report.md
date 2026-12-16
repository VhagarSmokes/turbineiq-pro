# TurbineIQ Pro | Estimating gas turbine emissions

**Moksh Garg · Engineering study · 2011–2015 plant data**

## Finding

A model can estimate one exhaust gas closely and miss another under the same operating conditions. On 7,384 records from 2015, the dashboard’s XGBoost model reduced mean absolute error for carbon monoxide (CO) by 20.4% relative to linear regression. Linear regression had 15.3% lower error than XGBoost for nitrogen oxides (NOx). Each comparison uses the alternative model’s error as the denominator. These results motivate separate evaluation by gas.

## Data and controls

The input archive contains 36,733 annual observations. A schema and numeric validity check found no incomplete rows. Removing seven duplicate records within years left 36,726. The model uses ambient temperature, pressure and humidity, filter pressure drop, exhaust pressure, inlet and outlet temperatures, energy yield and compressor discharge pressure. It adds inlet temperature minus outlet temperature as a derived feature. All predictions use information from the same operating condition. Forecasting future emissions would need a different experimental design.

The first 29,342 rows span 2011–2014. For model selection, each of 2012, 2013 and 2014 served as a validation year after fitting only earlier years. The selection score is the unweighted average of the three yearly mean absolute errors. The study tested 12 configurations for each target, including a small neural network and a 10-trial Optuna search over XGBoost settings. Tuning reused the validation folds, so the winning score can be optimistic. The earlier dashboard had already examined 2015. Treat that year as a historical comparison. Reserve a fresh period or plant for independent confirmation.

## Results

All errors are in mg/m³. The first column of numbers covers earlier validation years. The other three cover 2015. The live scenario calculator uses the original XGBoost model so its estimates and SHAP explanations remain aligned.

| Gas and model | Forward MAE | 2015 MAE | 2015 RMSE | 2015 R² |
|---|---:|---:|---:|---:|
| CO · linear | 0.954 | 1.309 | 1.838 | 0.324 |
| CO · dashboard XGBoost | 0.837 | 1.042 | 1.620 | 0.474 |
| CO · tuned XGBoost | 0.788 | 1.116 | 1.678 | 0.436 |
| NOx · linear | 6.651 | 7.641 | 9.584 | 0.259 |
| NOx · dashboard XGBoost | 6.378 | 9.018 | 10.689 | 0.078 |
| NOx · tuned XGBoost | 6.088 | 8.608 | 10.408 | 0.126 |

Tuned XGBoost ranked first for both targets during forward validation. Its NOx error climbed from 3.88 to 5.60 to 8.78 across the three folds. That deterioration was visible before examining 2015. Switching models based on the historical test ranking would compromise a future evaluation on those same records.

## Why is NOx difficult?

The dashboard overpredicted NOx by an average of 8.11 mg/m³ in 2015. Such a large signed error relative to the 9.02 absolute error suggests a systematic shift. Average humidity fell from 80.18% in training to 68.65% in 2015. One test of a humidity-only explanation split records at the training 10th percentile, 59.76% relative humidity. Below it, absolute error averaged 7.98 mg/m³ over 1,898 observations. The remaining 5,486 averaged 9.38. The drier group actually had smaller errors. Changes in fuel, controls, load mix or instrumentation remain hypotheses. Collect operating-mode and calibration records to investigate them.

Empirical error bands use the 90th percentile of absolute validation errors. The resulting half-widths were 1.81 for CO and 13.05 for NOx. Coverage fell to 86.0% and 75.4% respectively in 2015. Treat them as approximate historical ranges. The NOx band missed roughly one in four observations.

## Engineering interpretation

In case 58, measured CO was 4.50 and predicted CO was 4.52. NOx was 81.07 measured versus 91.73 predicted. Starting from the 66.65 NOx model baseline, ambient temperature contributed about +20.26, exhaust pressure +10.06 and remaining terms about −5.24. These are contributions to a prediction. Correlated inputs can share credit, and modifying a single field leaves other operating variables artificially fixed.

Thermal NOx formation is sensitive to peak flame conditions. The sensor at the turbine inlet does not directly measure those local peaks. In the coolest inlet group, 85 measured records averaged 98.42 NOx. The hottest inlet group contained 2,690 records averaging 54.63. Other operating conditions varied across the groups. Using this comparison to choose an operating temperature would be unjustified.

The air-standard cycle calculation models a separate hypothetical engine. Compressor work is cp(T₂−T₁), turbine work is cp(T₃−T₄), and net work equals their difference. A useful check is that net work equals heat supplied minus heat rejected in the closed-cycle representation. For a perfect-gas ideal cycle with γ = 1.4 and pressure ratio 10, thermal efficiency is 1 − 10^(−2/7), about 48.2%. The dataset lacks the fuel input needed to infer measured thermal efficiency.

## Diagnostics and economics

The three detectors flagged 337, 1,444 and 876 test records respectively for Isolation Forest, Local Outlier Factor and one-class SVM. Only 137 records triggered all three. Without maintenance labels, that overlap measures agreement. A confirmed failure rate requires matching event logs. The 100 showcase cases intentionally include 25 Isolation Forest flags, well above their prevalence in the test year.

At an illustrative 135 MWh per operating hour and 7,880 running hours, annual energy is 1,063,800 MWh. A ₹5/kWh tariff yields ₹5,000 per MWh. Fuel at ₹300/GJ and 10 GJ/MWh costs ₹3,000 per MWh. Other variable costs of ₹500 per MWh leave ₹1,500 contribution per MWh. Deducting ₹50 lakh annual maintenance gives ₹159.07 crore. The result excludes other fixed costs, financing and taxes. Changing prices independently in a simulation cannot capture all market dependencies.

## Reproduction and references

- The archive in research/uci.zip comes from the [UCI Gas Turbine CO and NOx Emission Data Set](https://doi.org/10.24432/C5WC95), 2019, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project removes duplicates, derives temperature drop and computes models, grouped means and example cases.
- Run `python research/benchmark.py` from the project root in the research environment. The comparison table comes from public/study.json. Browser examples and model effects come from public/model.json.
- For combustion context, see R. Pavri and G. D. Moore, [Gas Turbine Emissions and Control](https://www.eplptx.com/wp-content/uploads/2020/05/Gas-Turbine-Emissions-and-Control.pdf), GE Power Systems, GER-4211, pp. 2–4 and 16–17. Concentration units and oxygen correction bases must match before comparing values across studies.
- The supplied gas-turbine control study informed the discussion of swirl and mixing. Its CFD outputs are separate from this project's illustrative airflow calculation.
