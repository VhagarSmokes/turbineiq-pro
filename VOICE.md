# TurbineIQ · Voice and analytics

[Mobile screenshot](voice/mobile.png) · [Test output](voice/evidence.txt)

1. Open **Voice** or press **Alt + V**. Try **Fuel flow**. Typed questions match supported topics. Inspect the source label and choose **Open view** to see the underlying dashboard. **Read aloud** uses browser speech synthesis if available.
2. For two-way audio use HTTPS or localhost. In **Connect a Vapi account**, enter only a [Vapi public web key](https://dashboard.vapi.ai) restricted to the intended domain. Enable transient assistants for the included configuration or export setup JSON to configure a matching saved assistant and supply its ID. Keep private keys out of the app and repository.
3. Review provider settings and pricing. Confirm audio processing, press **Start call** and grant microphone access. Use Mute or End call. Closing the dialog stops the session and clears the key and visible conversation. The built-in assistant specifies 300 seconds maximum. Saved assistants use their own settings.
4. The app has no embedded credential. Speech goes to Vapi and its providers. Results read through Vapi are also sent. Keep private material out of calls. The included configuration requests no recording, logging or transcript artifacts. Check provider retention separately. An end-of-call message does not prove remote deletion.

The browser validates the inspectDashboard topic and inputs, ignores duplicate call IDs and runs the local calculator. The model selects a tool and may answer general questions. Trust the displayed calculation over free-form speech. The tool cannot place orders or write dashboard records.

## Engineering workflow · sections 4.1, 4.6, 4.7 and 4.8

Open Brayton cycle. Set mass flow, lower heating value, heat transfer and generator efficiencies, auxiliary load and annual hours. Net output equals shaft work times air flow times conversion efficiency, less auxiliaries. Fuel energy divides heat added by heat transfer efficiency. Heat rate is 3,600 divided by net electrical efficiency in decimal form. Check the units in the CSV.

The grid evaluates pressure ratios from 2.0 to 35.0 in steps of 0.1, omitting invalid and nonproducing points. Choose a maximum exhaust temperature and minimum power. Rank surviving cases by net efficiency or net power. Apply updates the simulation only. This air-standard example neglects extra fuel mass and detailed component maps. Historical emissions and SHAP remain separate. No plant instructions or failure prediction follow from these examples.

The Python API adds GET /monitoring/drift?limit=250. It takes 50 to 1,000 recent saves for this model only and abstains below 50 rows. Each of ten inputs uses 2011–2014 training deciles with repeated edges collapsed. PSI sums (p−q) log(p/q) after adding 0.5 to each bin count. Inspect the raw counts and cut points too. Repeat edits or selected scenarios can cause large shifts with unchanged model quality. Rebuild the 29,342-row reference using python -m research.drift_reference in the research environment. Run node verification/thermo.test.js and python -m unittest discover -s tests.

The voice tool returns historical cases, flags, model metrics, cycle outputs and grid summaries. Edited Scenario lab results remain on screen. Equipment failure labels, online monitoring and automatic model promotion are outside this release.

## Verification and deployment

The browser checks covered six example questions at 375 and 1440 pixels. Simulated events covered transcript handling, tool requests, repeated IDs, mute and hang-up. A separate test used the shipping SDK with synthetic audio, intercepted the outgoing web-call request and checked microphone release after a simulated rejection. Real audio quality, provider acceptance, call cost and account permissions remain unverified. No paid call was made.

Run these in a development environment from the project root. The browser tests use loopback ports. The committed bundle is ready to run. Rebuilding it requires Node.js and npm.

~~~sh
python -m pip install playwright pymupdf
python -m playwright install chromium
python voice/test_voice.py
python voice/check_sdk.py
cd voice
npm ci
npm run build -- ../public/voice.bundle.js
cd ..
python standalone.py
~~~

For a Vercel static deployment use the project root and the checked-in output directory (public). The demo has no dependency on a paid account for typed tools. Exclude private data, local databases and API credentials. The local Python service needs a separate runtime. Check the deployment URL, Voice and the example question before promoting it. The workflow under .github runs local checks when hosted on GitHub. A workflow definition alone does not establish a green remote run.
