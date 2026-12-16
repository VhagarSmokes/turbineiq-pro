# TurbineIQ Pro | Interview and portfolio kit

## Résumé

**TurbineIQ Pro · Gas turbine emissions analytics**  
Python, scikit-learn, XGBoost, SHAP, FastAPI, SQL, JavaScript

- Cleaned 36,733 plant records and benchmarked 12 regression configurations per pollutant across three forward validation years, with a separate 7,384-record historical comparison.
- Reduced 2015 CO mean absolute error by 20.4% versus linear regression using XGBoost and documented the reverse result for NOx, where linear regression achieved 15.3% lower error.
- Built a browser tool for comparing measurements with predictions, explaining individual estimates with SHAP and investigating sensor anomalies across 100 selected cases.

Choose two or three bullets that reflect the parts you can demonstrate. Credit collaborators for their contributions to the original project.

## LinkedIn project description

How can a model get one turbine emission almost exactly right and miss another by more than 10 mg/m³? I explored that question in TurbineIQ Pro, a gas turbine analytics project built around five years of plant records.

On the 2015 comparison, XGBoost beat linear regression for carbon monoxide, while linear regression did better for nitrogen oxides. I built an interactive view so you can inspect the measurements, see which sensor readings influenced the estimate and test hypothetical changes. The most useful lesson was seeing why an explanation of a prediction cannot establish a physical cause.

The study uses the [UCI gas turbine dataset](https://doi.org/10.24432/C5WC95). A useful next step would be to test frozen models on a later year with verified maintenance and operating-mode records.

## Two-minute demonstration

**0:00–0:25 · Overview, case 58**

“A gas turbine produces electricity and releases gases in its exhaust. I wanted to see how closely we could estimate two of those gases using operating measurements. Here, the dashed line shows what the plant measured. The solid line shows what the model estimated. In this case, CO differs by only 0.02 mg/m³. The NOx prediction is 10.66 mg/m³ too high.”

**0:25–0:50 · Scroll to the explanation**

“Ambient temperature contributed about 20 mg/m³ to the NOx estimate above the model baseline. Other features moved it up and down. That explains how the model reached its answer. The readings move together, so changing the temperature in isolation gives us no guarantee of what a real turbine would do.”

**0:50–1:10 · Scenario lab**

“I’ll move the electricity output slider. Notice how the model estimates and financial calculation respond. The output is hypothetical, and we no longer have an actual measurement for comparison. Reset restores the original case.”

**1:10–1:40 · Model comparison**

“These hundred examples deliberately include unusual conditions. For a fairer comparison I used all 7,384 records in 2015. XGBoost reduced average CO error by about twenty percent compared with linear regression. For NOx, linear regression actually performed better. I also compared twelve model configurations using only earlier years for model selection.”

**1:40–2:00 · Combustion & swirl**

“One tempting explanation for NOx is combustion temperature. But this sensor measures turbine inlet temperature, not the hottest region inside the flame. To investigate further, I would collect fuel composition and control-mode data, then evaluate on a fresh time period.”

## Thirty interview questions

### Mechanical engineering

1. **What happens inside a gas turbine?** A compressor raises air pressure, combustion adds heat and expansion through turbine stages delivers shaft work. Some work drives the compressor.
2. **What does the ideal Brayton cycle assume?** Isentropic compression and expansion, with constant-pressure heat addition and rejection in the air-standard model.
3. **How do compressor losses affect work?** The actual temperature rise exceeds the ideal rise for the same pressure ratio. Dividing the ideal rise by compressor efficiency gives the actual rise under constant heat capacity.
4. **Why does turbine efficiency multiply the ideal drop?** Irreversibility reduces the actual work extracted. The actual drop equals the ideal drop times the turbine efficiency for constant heat capacity.
5. **What is back work ratio?** Compressor work divided by turbine work. A value near one leaves little net output.
6. **Does a higher pressure ratio always improve net work?** No. At fixed peak temperature, compressor work may grow faster than available turbine work. Compare net work across feasible pressure ratios.
7. **Why is temperature drop insufficient to measure plant efficiency?** It can inform a specific work estimate if gas properties are known. Efficiency also needs fuel heat input and useful output on a consistent basis.
8. **Why can CO rise at low load?** Cooler combustion or poor mixing can prevent complete oxidation before gases leave the reaction zone.
9. **What affects thermal NOx?** High local flame temperatures, oxygen availability and the time gases spend in hot regions. The turbine inlet sensor misses local flame peaks.
10. **Does a longer helical path increase transit time?** For fixed axial speed and chamber length the time stays constant. True recirculation could change residence time.

### Data science and model validation

11. **What is the prediction target?** CO and NOx concentrations in mg/m³ at the recorded operating point. The two targets have separate regressors.
12. **Why avoid random shuffling?** Neighbouring plant records can share operating conditions. Fitting on the past and evaluating on later years better tests temporal transfer.
13. **How did you handle missing data?** The numeric audit found no incomplete rows and removed seven duplicates within years. For new files, inspect missingness before deciding whether to impute or exclude.
14. **What is leakage?** Using information during training that would be unavailable when predicting. For example, fitting a scaler on the full dataset would expose later-year statistics.
15. **Why include a linear baseline?** It provides a simple comparison and can outperform a flexible model under a distribution shift, as seen for NOx.
16. **How does gradient boosting work?** Each tree tries to correct the running prediction using the loss gradient. Learning rate and depth control the flexibility of those updates.
17. **Why use MAE and RMSE together?** MAE describes a typical absolute miss. Squared errors give RMSE more sensitivity to large misses.
18. **How do you interpret the dashboard NOx R² of 0.078?** Its squared error was only about 7.8% lower than predicting the test-year mean. That is weak explanatory performance.
19. **How did you choose a model?** Minimize the average yearly MAE across 2012, 2013 and 2014 with expanding training windows. Tuned XGBoost led for both gases. The app retains the original model for comparable case explanations.
20. **What limits the Optuna result?** Ten trials search a small fraction of the possible settings. Reusing the same folds to rank the tuned model can overstate generalization.
21. **What does a SHAP contribution mean?** It allocates part of the difference between the model’s baseline output and the current prediction to one input under the explainer’s assumptions.
22. **What is the multicollinearity issue here?** Temperature drop equals inlet minus outlet temperature exactly. Linear coefficients can be nonunique. Remove one redundant term or regularize when interpreting coefficients.
23. **Why did the nominal 90% NOx range cover only 75.4%?** Historical validation residuals were smaller than many later errors. A changed distribution can undermine a fixed range. Recheck coverage by period and load.
24. **How could you investigate drift further?** Compare errors by operating mode, fuel, season and instrument calibration. A humidity shift alone did not explain the observed error pattern.
25. **Does an anomaly mean failure?** No. Only 137 test records triggered all three detectors, and even agreement requires maintenance evidence before assigning a failure label.

### Software, economics and judgment

26. **Why run inference in the browser?** Exported trees allow interactive estimates offline. Comparing the browser outputs with Python on every showcase case checks the feature order and branch logic.
27. **How do you validate a web request?** Check sensor count, types, finite values and plausible bounds. Distinguish malformed inputs from well-formed scenarios beyond the training range.
28. **Why use a relational database?** It can preserve structured scenarios, timestamps and results for repeatable comparisons. A model version identifies which predictor produced each result.
29. **How do you calculate annual contribution?** Multiply running hours by MWh per hour and contribution per MWh. Then subtract maintenance once. Reduced operating hours already include downtime.
30. **What would you change before a plant trial?** Freeze the models, validate independently on time-aligned sensor data, collect confirmed events, assess uncertainty and agree on acceptance criteria with plant engineers.
