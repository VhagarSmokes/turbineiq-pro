# TurbineIQ Pro

**[Open TurbineIQ Pro ↗](https://turbineiq-pro.vercel.app)** · [How it works](docs/methods.md) · [Tests](docs/testing.md)

Explore how a gas turbine’s operating conditions relate to carbon monoxide and nitrogen oxide emissions using nine sensor readings.

![TurbineIQ Pro dashboard](docs/turbineiq.png)

## A different winner for each gas

Mean absolute error in mg/m³ on 7,384 held-out observations.

| Gas | Linear regression | XGBoost |
| --- | ---: | ---: |
| CO | 1.309 | **1.042** |
| NOx | **7.641** | 9.018 |

XGBoost reduced CO error, but linear regression did better on NOx. The **Model scores** view breaks the errors down by electricity output.

## Reproduce case 58

The recorded CO concentration is **4.50 mg/m³**. The model predicts **4.52 mg/m³**. In **Scenario lab**, change turbine inlet temperature and electricity output, then select **Explain changes**. The two contributions should add up to the change in prediction. They describe the fitted model, not a safe operating adjustment.

[UCI Gas Turbine CO and NOx Emission Data Set](https://doi.org/10.24432/C5WC95) · CC BY 4.0

## Run locally

On Windows, run `start-api.cmd` with Python 3.15 or 3.12. From a Python 3.12 virtual environment, run

```sh
python setup_assets.py
python -m pip install -r requirements.txt
python -m uvicorn app:app --port 8000
```

Open http://127.0.0.1:8000.

[Voice setup](docs/voice.md) · [Deployment](docs/deployment.md)
