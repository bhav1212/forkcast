# Forkcast
![Status: alpha](https://img.shields.io/badge/status-alpha-2457b0)

Find observed scenarios where two fitted forecasting models disagree. [Open the experiment](https://bhav1212.github.io/forkcast/).

![Actual held-out comparison and disagreement ranking](docs/demo.png)

## Problem and features
An average error hides individual decisions. Upload CSV, assign time, target and predictor columns, fit standardized ridge regression and a distance-weighted five-neighbour model, then examine held-out errors, the prediction trace and the largest disagreements. Export all scored rows, including their original feature values.

## Quickstart
Use the live app, or run `npm ci && npm run dev` after cloning with Node 22.18+. Supply 20–3,000 rows, one ISO timestamp per observation and 1–6 finite numeric features known at prediction time. The built-in grid-demand data is synthetic and clearly labelled.

## Configuration and limits
Choose the chronological train fraction. Feature scaling and both fits use training rows only. Disagreement does not establish which model is right. Observed feature combinations avoid invented impossible scenarios; forecasting beyond the dataset is not included. No key or external model; data stays in browser memory.
## Architecture
```mermaid
flowchart LR
  CSV --> Split --> Fits[Ridge and neighbours] --> Holdout --> Report
```
## Roadmap
Rolling evaluation windows and forecast-horizon presets.
## Contributing and license
[Contributing](CONTRIBUTING.md) · [MIT](LICENSE).
