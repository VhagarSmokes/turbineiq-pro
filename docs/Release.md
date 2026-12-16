# Local release candidate 2.2

Use All tools or Ctrl + K. Start with case 58, open the 3D turbine and select Play, then inspect the difference between carbon monoxide and nitrogen oxide predictions. Explore the cycle in a separate model. The six illustrations and animated machine are conceptual.

## Implementation and data flow

```mermaid
flowchart TD
  A[Five annual CSVs] --> B[Schema checks and deduplication]
  B --> C[Rolling validation 2012–14]
  C --> D[Benchmark on 2015]
  D --> E[Study JSON]
  B --> F[Reference XGBoost and SHAP]
  F --> G[Model JSON]
  E --> H[Browser workspace]
  G --> H
  G --> I[FastAPI]
  H --> I
  I --> J[SQLite or PostgreSQL]
```

```mermaid
erDiagram
  TIQ_SCENARIOS {
    int id PK
    datetime created
    varchar label
    json sensors
    json estimates
    varchar model_hash
  }
  ALEMBIC_VERSION {
    varchar version_num PK
  }
```

Local comparison uses browser storage for up to twelve input vectors. API saves are independent database records. The second table tracks migrations. Excel export requires the API. To get a PDF select Reports and print to PDF. The finance module uses independent seeded prices. The scenario tab has separate per-record economics.

## Verification and limits

See [the verification matrix](Verification.md) for measured results, launch instructions and remaining limits.

- Untested on Windows, physical mobile hardware, Docker and hosted CI. No public endpoints created. The static application can run offline. Copilot uses rules. The simulated chamber, heat colours and turbine motion are educational. No CFD, control recommendations, future fault labels or validated fleet forecasts.
- The reference model remains active to preserve reproducibility. Low NOx accuracy, temporal drift and limited historical support remain open problems. The next evaluation should use a new period and confirmed maintenance events.
- The browser uses existing JavaScript with modular CSS, Three.js and a React/TypeScript finance component built with Vite. Rebuild with npm ci and npm run build in each of twin-src and workspace-ui, then run python standalone.py at project root.
- Original Streamlit workflow is archived separately. Use trusted local files only with that older app.

## Later publishing checklist

After approval, create an empty GitHub repository and push the source including hidden workflow files. Exclude local secrets, databases and dependencies. Run the automated checks. For Vercel, import the repository, select Other and use public as the output directory with no build command. Verify each module including a reload and a CSV export. Static hosting alone omits API persistence. See Backend.md before considering any hosted API.

## Engineering context

A simple gas path model represents work through enthalpy change. The model fixes specific heat and assumes adiabatic compressor and turbine stages. Actual cooling flows and heat transfer can move the result away from this estimate. Compressor fouling and other degradation mechanisms can alter performance, but ambient changes and load shifts also matter. A condition monitoring program would match corrected sensor histories to inspections and maintenance outcomes. Here the flags indicate unusual combinations only.

- [GE Power Systems, GER-4211](https://www.eplptx.com/wp-content/uploads/2020/05/Gas-Turbine-Emissions-and-Control.pdf) and the supplied combustion chamber study informed the physical discussion. No simulation outputs were imported from them.
- [Compressor and turbine diagnostics review](https://www.mdpi.com/1996-1073/17/14/3409)
- [US DOE operations and maintenance guide](https://www.energy.gov/sites/default/files/2020/04/f74/omguide_complete_w-eo-disclaimer.pdf)
- [Time-ordered validation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html)
