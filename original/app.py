
import io
import zipfile
import time
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.express as px
import streamlit as st
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from threadpoolctl import threadpool_limits

FEATURES = ["AT", "AP", "AH", "AFDP", "GTEP", "TIT", "TAT", "TEY", "CDP"]
TARGETS = ["CO", "NOX"]
LABELS = {
    "AT": ("Ambient temperature", "°C"),
    "AP": ("Ambient pressure", "mbar"),
    "AH": ("Ambient humidity", "%"),
    "AFDP": ("Air-filter differential pressure", "mbar"),
    "GTEP": ("Gas-turbine exhaust pressure", "mbar"),
    "TIT": ("Turbine inlet temperature", "°C"),
    "TAT": ("Turbine after temperature", "°C"),
    "TEY": ("Turbine energy yield", "MWh"),
    "CDP": ("Compressor discharge pressure", "mbar"),
}

st.set_page_config(page_title="TurbineIQ | Emissions Intelligence", page_icon="⚙️", layout="wide")

st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
:root { --ink:#eaf0f6; --muted:#92a1b3; --panel:#111b29; --line:#253448; --cyan:#55d6d0; }
html, body, [class*="css"] { font-family:'Manrope',sans-serif; }
.stApp { background: radial-gradient(ellipse at 80% 0%, #142b3a 0%, #0a111b 45%, #080e16 100%); color:var(--ink); }
.block-container { max-width:1450px; padding-top:2rem; padding-bottom:3rem; }
[data-testid="stSidebar"] { background:#0b1420; border-right:1px solid var(--line); }
[data-testid="stMetric"] { background:#111b29; border:1px solid #253448; padding:16px 18px; border-radius:14px; }
[data-testid="stMetricLabel"] { color:#9fb0c2; }
[data-testid="stMetricValue"] { color:#f3f7fb; font-family:'DM Mono',monospace; }
h1,h2,h3 { letter-spacing:-.04em; }
.hero { padding:26px 30px; border:1px solid #294457; border-radius:20px; background:linear-gradient(115deg,rgba(17,35,49,.96),rgba(15,27,40,.78)); margin-bottom:22px; }
.eyebrow { color:#55d6d0; font:500 11px 'DM Mono',monospace; letter-spacing:.18em; text-transform:uppercase; }
.hero-title { font-size:clamp(36px,5vw,62px); line-height:1; font-weight:800; margin:12px 0 10px; }
.hero-sub { color:#a9b8c8; font-size:15px; max-width:740px; }
.panel { background:rgba(17,27,41,.88); border:1px solid #253448; border-radius:16px; padding:20px; }
.smallcap { color:#8fa2b6; font:500 10px 'DM Mono',monospace; text-transform:uppercase; letter-spacing:.14em; }
.value { font:500 27px 'DM Mono',monospace; color:#f4f8fb; }
.pill { display:inline-block; padding:5px 9px; border-radius:99px; background:#143a3d; color:#76e6dc; font:500 10px 'DM Mono',monospace; letter-spacing:.06em; }
.note { color:#94a5b7; font-size:12px; line-height:1.6; }
div.stButton > button[kind="primary"] { background:#54d4ce; color:#07141a; border:0; font-weight:800; border-radius:10px; min-height:46px; }
div.stButton > button[kind="secondary"] { border:1px solid #365064; color:#dce8f1; border-radius:10px; }
hr { border-color:#253448; }
</style>
""", unsafe_allow_html=True)

def read_uploaded_files(files):
    frames = []
    for f in files:
        raw = f.getvalue()
        if f.name.lower().endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                for name in z.namelist():
                    if name.lower().endswith(".csv") and Path(name).name.lower().startswith("gt_"):
                        df = pd.read_csv(z.open(name))
                        year_digits = "".join(c for c in Path(name).stem if c.isdigit())
                        year = int(year_digits[-4:]) if len(year_digits) >= 4 else None
                        if year:
                            df["YEAR"] = year
                        frames.append(df)
        else:
            df = pd.read_csv(io.BytesIO(raw))
            # Annual gt_20xx.csv filenames are accepted; combined files need YEAR.
            year_digits = "".join(c for c in Path(f.name).stem if c.isdigit())
            if "YEAR" not in [str(c).strip().upper() for c in df.columns] and len(year_digits) >= 4:
                df["YEAR"] = int(year_digits[-4:])
            frames.append(df)
    if not frames:
        raise ValueError("No CSV files were found. Upload the five gt_20xx.csv files, a ZIP, or one combined CSV with a YEAR column.")
    data = pd.concat(frames, ignore_index=True)
    data.columns = [str(c).strip().upper() for c in data.columns]
    if "NOX" not in data.columns and "NOX" in [str(c).strip().upper() for c in data.columns]:
        pass
    missing = [c for c in FEATURES + TARGETS if c not in data.columns]
    if missing:
        raise ValueError("Missing required columns: " + ", ".join(missing))
    for c in FEATURES + TARGETS:
        data[c] = pd.to_numeric(data[c], errors="coerce")
    data = data.dropna(subset=FEATURES + TARGETS).drop_duplicates()
    return data

@st.cache_resource(show_spinner=False)
def fit_models(data_json, selected_models):
    data = pd.read_json(io.StringIO(data_json), orient="split")
    models, metrics = {}, []
    factories = {
        "Linear Regression": lambda: LinearRegression(),
        "Random Forest": lambda: RandomForestRegressor(n_estimators=50, random_state=42, n_jobs=1),
        "Support Vector Regression": lambda: make_pipeline(StandardScaler(), SVR(C=10, epsilon=0.1)),
    }
    if "YEAR" in data.columns and data["YEAR"].nunique() > 1:
        train = data[data["YEAR"] < data["YEAR"].max()]
        test = data[data["YEAR"] == data["YEAR"].max()]
        split_label = f"Train: years before {int(data['YEAR'].max())} · Test: {int(data['YEAR'].max())}"
    else:
        # Explicit deterministic holdout for a combined file without year labels.
        from sklearn.model_selection import train_test_split
        train, test = train_test_split(data, test_size=0.2, random_state=42)
        split_label = "Random 80/20 holdout (YEAR column unavailable)"
    if len(train) < 20 or len(test) < 5:
        raise ValueError("Not enough rows in the training/test split. Upload the annual dataset or a larger combined CSV.")
    X_train, X_test = train[FEATURES], test[FEATURES]
    with threadpool_limits(limits=1):
        for target in TARGETS:
            for name in selected_models:
                model = factories[name]()
                start = time.perf_counter()
                model.fit(X_train, train[target])
                fit_s = time.perf_counter() - start
                start = time.perf_counter()
                pred = model.predict(X_test)
                predict_s = time.perf_counter() - start
                models[(target, name)] = model
                metrics.append({
                    "Target": target, "Model": name,
                    "R²": r2_score(test[target], pred),
                    "MAE": mean_absolute_error(test[target], pred),
                    "RMSE": np.sqrt(mean_squared_error(test[target], pred)),
                    "Fit time (s)": fit_s, "Prediction time (s)": predict_s,
                })
    return models, pd.DataFrame(metrics), train, test, split_label

def fmt(v):
    return f"{v:,.3f}"

st.markdown("""
<div class="hero">
  <div class="eyebrow">TEAM 09 &nbsp; / &nbsp; ENGINEERING INTELLIGENCE</div>
  <div class="hero-title">Turbine<span style="color:#55d6d0">IQ</span></div>
  <div class="hero-sub">A machine-learning workspace for estimating gas-turbine CO and NOx emissions from operating conditions. Explore model performance, test scenarios and inspect the variables behind each estimate.</div>
  <div style="margin-top:18px"><span class="pill">PREDICT</span> &nbsp; <span class="pill">ANALYSE</span> &nbsp; <span class="pill">OPTIMISE THE WORKFLOW</span></div>
</div>
""", unsafe_allow_html=True)

with st.sidebar:
    st.markdown("## ⚙️ TurbineIQ")
    st.caption("EMISSIONS INTELLIGENCE")
    st.markdown("---")
    st.markdown("### 01 / Data")
    uploads = st.file_uploader(
        "Upload UCI gas turbine data",
        type=["csv", "zip"],
        accept_multiple_files=True,
        help="Upload gt_2011.csv … gt_2015.csv, a ZIP containing them, or one combined CSV with a YEAR column."
    )
    st.markdown("### 02 / Models")
    selected_models = st.multiselect(
        "Choose regression models",
        ["Linear Regression", "Random Forest", "Support Vector Regression"],
        default=["Linear Regression", "Random Forest"],
        help="SVR can take longer to train on the full dataset."
    )
    train_clicked = st.button("Train / refresh models", type="primary", use_container_width=True)
    st.markdown("---")
    st.markdown("<div class='note'>Data source: UCI Gas Turbine CO and NOx Emission Data Set (2011–2015). Estimates are for research and demonstration only.</div>", unsafe_allow_html=True)

if "data" not in st.session_state:
    st.session_state.data = None
if "models" not in st.session_state:
    st.session_state.models = None
if "metrics" not in st.session_state:
    st.session_state.metrics = None

if uploads and (train_clicked or st.session_state.data is None):
    try:
        with st.spinner("Validating and preparing turbine records…"):
            data = read_uploaded_files(uploads)
            st.session_state.data = data
            st.session_state.models = None
            st.session_state.metrics = None
        st.success(f"Loaded {len(data):,} clean records.")
    except Exception as e:
        st.error(str(e))

if train_clicked:
    if st.session_state.data is None:
        st.warning("Upload the UCI CSV files or ZIP first.")
    elif not selected_models:
        st.warning("Select at least one model.")
    else:
        try:
            with st.spinner("Training CO and NOx regression models. SVR may take a little longer…"):
                data = st.session_state.data
                models, metrics, train, test, split_label = fit_models(
                    data.to_json(orient="split"), tuple(selected_models)
                )
                st.session_state.models = models
                st.session_state.metrics = metrics
                st.session_state.train = train
                st.session_state.test = test
                st.session_state.split_label = split_label
            st.success("Models trained successfully.")
        except Exception as e:
            st.error(f"Training failed: {e}")

data = st.session_state.data
models = st.session_state.models
metrics = st.session_state.metrics

# Header status
status = "MODEL READY" if models else ("DATA LOADED · TRAIN MODELS" if data is not None else "AWAITING DATA")
st.markdown(f"<div style='display:flex;justify-content:space-between;align-items:center;margin:4px 2px 16px'><span class='smallcap'>LIVE WORKSPACE / EMISSIONS PREDICTION</span><span class='pill'>{status}</span></div>", unsafe_allow_html=True)

if data is None:
    a,b,c = st.columns(3)
    a.metric("36,733", "Original observations")
    b.metric("9", "Operating inputs")
    c.metric("2", "Emission targets")
    st.markdown("### Start with your project dataset")
    st.markdown("""
    <div class="panel">
      <div class="smallcap">QUICK START</div>
      <h3 style="margin:8px 0">Bring the turbine data into the workspace</h3>
      <p style="color:#a9b8c8">Use the original UCI annual CSVs (gt_2011.csv to gt_2015.csv), a ZIP containing those files, or one combined CSV with a YEAR column. Then select your models in the sidebar and click <b>Train / refresh models</b>.</p>
      <p class="note">Required columns: AT, AP, AH, AFDP, GTEP, TIT, TAT, TEY, CDP, CO and NOX. Annual files are split chronologically: earlier years train the models and the latest year is held out for evaluation.</p>
    </div>
    """, unsafe_allow_html=True)
    st.markdown("### What the workspace does")
    cols = st.columns(3)
    for col, n, title, desc in zip(cols, ["01","02","03"], ["Prepare data","Compare regressors","Run scenarios"], ["Checks required columns, missing values and duplicate rows.","Fits Linear Regression, Random Forest and optional SVR for both targets.","Enter nine operating measurements and estimate CO and NOx."]):
        with col:
            st.markdown(f"<div class='panel'><div class='smallcap'>{n} / WORKFLOW</div><h3>{title}</h3><div class='note'>{desc}</div></div>", unsafe_allow_html=True)
else:
    clean_count = len(data)
    train_count = len(st.session_state.train) if "train" in st.session_state else None
    test_count = len(st.session_state.test) if "test" in st.session_state else None
    c1,c2,c3,c4 = st.columns(4)
    c1.metric("Clean records", f"{clean_count:,}")
    c2.metric("Model inputs", "09")
    c3.metric("Training rows", f"{train_count:,}" if train_count is not None else "—")
    c4.metric("Test rows", f"{test_count:,}" if test_count is not None else "—")

    tab_predict, tab_models, tab_data = st.tabs(["⚡ Prediction studio", "◫ Model performance", "▤ Data explorer"])

    with tab_predict:
        st.markdown("### Operating condition")
        st.caption("Enter measurements in the units shown. The initial values are set to the dataset median.")
        defaults = data[FEATURES].median(numeric_only=True)
        with st.form("prediction_form"):
            left, mid, right = st.columns(3)
            cols = [left, mid, right]
            vals = {}
            for i, key in enumerate(FEATURES):
                label, unit = LABELS[key]
                with cols[i % 3]:
                    lo = float(data[key].quantile(0.005))
                    hi = float(data[key].quantile(0.995))
                    val = float(defaults[key])
                    # Numeric inputs permit out-of-range engineering scenarios, while displaying the observed range.
                    vals[key] = st.number_input(
                        f"{key} · {label} ({unit})",
                        value=val, format="%.4f",
                        help=f"Observed 0.5–99.5 percentile range: {lo:.3f} to {hi:.3f} {unit}"
                    )
            model_choices = list(selected_models)
            default_model = "Random Forest" if "Random Forest" in model_choices else (model_choices[0] if model_choices else None)
            chosen_model = st.selectbox("Prediction model", model_choices, index=model_choices.index(default_model) if default_model else 0, disabled=not bool(models) or not model_choices)
            submitted = st.form_submit_button("Predict emissions", type="primary", use_container_width=True)
        if submitted:
            if not models or not chosen_model:
                st.warning("Train at least one model first.")
            else:
                row = pd.DataFrame([[vals[k] for k in FEATURES]], columns=FEATURES)
                co = float(models[("CO", chosen_model)].predict(row)[0])
                nox = float(models[("NOX", chosen_model)].predict(row)[0])
                st.markdown("---")
                st.markdown(f"<div class='smallcap'>MODEL OUTPUT / {chosen_model.upper()}</div>", unsafe_allow_html=True)
                x,y = st.columns(2)
                with x:
                    st.markdown("<div class='panel'><div class='smallcap'>CARBON MONOXIDE · CO</div><div class='value'>"+fmt(co)+"</div><div class='note'>mg/m³ · estimated concentration</div></div>", unsafe_allow_html=True)
                with y:
                    st.markdown("<div class='panel'><div class='smallcap'>NITROGEN OXIDES · NOx</div><div class='value'>"+fmt(nox)+"</div><div class='note'>mg/m³ · estimated concentration</div></div>", unsafe_allow_html=True)
                st.session_state.last_prediction = {"model":chosen_model,"CO":co,"NOX":nox,**vals}
                st.info("These are model estimates, not certified measurements or safety limits. Do not use them to control equipment or demonstrate regulatory compliance.")
        elif not models:
            st.warning("Your data is loaded. Train the selected models from the sidebar to enable predictions.")

    with tab_models:
        st.markdown("### Regression benchmark")
        if metrics is None:
            st.info("Train models to populate the benchmark with measured holdout metrics.")
        else:
            st.caption(st.session_state.split_label)
            display = metrics.copy()
            for col in ["R²","MAE","RMSE","Fit time (s)","Prediction time (s)"]:
                display[col] = display[col].map(lambda x: round(float(x),5))
            st.dataframe(display, use_container_width=True, hide_index=True)
            p1,p2 = st.columns(2)
            with p1:
                fig = px.bar(metrics, x="Model", y="R²", color="Target", barmode="group", title="R² · higher is better", template="plotly_dark")
                fig.update_layout(paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)")
                st.plotly_chart(fig, use_container_width=True)
            with p2:
                fig = px.bar(metrics, x="Model", y="MAE", color="Target", barmode="group", title="MAE · lower is better", template="plotly_dark")
                fig.update_layout(paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)")
                st.plotly_chart(fig, use_container_width=True)
            st.download_button("Download benchmark CSV", metrics.to_csv(index=False), "turbineiq_model_metrics.csv", "text/csv")

    with tab_data:
        st.markdown("### Dataset inspection")
        d1,d2,d3 = st.columns(3)
        d1.metric("Rows after cleaning", f"{len(data):,}")
        d2.metric("Missing values", f"{int(data[FEATURES+TARGETS].isna().sum().sum()):,}")
        d3.metric("Duplicate rows remaining", f"{int(data.duplicated().sum()):,}")
        st.dataframe(data.head(100), use_container_width=True)
        st.download_button("Download cleaned dataset", data.to_csv(index=False), "turbineiq_cleaned_data.csv", "text/csv")

st.markdown("---")
st.markdown("""
<div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap">
 <div><div class="smallcap">TURBINEIQ / TEAM 09</div><div class="note">Gas turbine emission prediction · MIT Manipal</div></div>
 <div class="note" style="max-width:650px">Research and educational demonstration only. Predictions depend on the uploaded dataset and selected model. Not a substitute for calibrated exhaust analysers, engineering validation or regulatory testing.</div>
</div>
""", unsafe_allow_html=True)
