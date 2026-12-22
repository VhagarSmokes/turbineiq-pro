# TurbineIQ Pro

[Explore the gas turbine dashboard](https://turbineiq-mg-2a7e6.fluffypaver5.chatgpt.site)

Which sensor explains a change in predicted emissions? Open **Scenario lab**, choose case 58, change two readings and select **Explain changes**. The contributions describe the model’s prediction. They do not establish what would happen if an operator changed the machine.

![Sensor contributions in Scenario lab](https://turbineiq-mg-2a7e6.fluffypaver5.chatgpt.site/walkthrough.png)

## Where the simpler model wins

Mean absolute error on 7,384 held-out observations, lower is better.

| Exhaust gas | Linear regression | XGBoost |
| --- | ---: | ---: |
| CO | 1.309 | **1.042** |
| NOx | **7.641** | 9.018 |

The ranking reverses for NOx. Open **Model scores** to check how the errors vary with electricity output.

Data from the [UCI Gas Turbine CO and NOx Emission Data Set](https://doi.org/10.24432/C5WC95), CC BY 4.0.

## Run locally

On Windows, double-click `start-api.cmd` to use Python 3.15 if installed. The automated test suite uses Python 3.12. For manual setup, activate a virtual environment. From the repository root, run

```sh
python setup_assets.py
python -m pip install -r requirements.txt
python -m uvicorn app:app --port 8000
```

The setup script verifies a [versioned asset pack](https://turbineiq-mg-2a7e6.fluffypaver5.chatgpt.site/assets-b09cc8d5bd.zip) with SHA-256. For an offline install, pass the downloaded ZIP path to the script.

Open http://127.0.0.1:8000. The public demo runs in the browser. The local service is for workflows that need a backend. Vapi calls are optional.

[Implementation notes](ENGINEERING.md) · [Checks](VALIDATION.md) · [Voice setup](VOICE.md) · [Deployment](DEPLOY.md)
