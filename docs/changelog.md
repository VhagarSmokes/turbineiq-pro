# Change log

## 2026-12-21 · Expanded manual release

Updated studio.js, app.py, public assets and offline.html. Added explain.js, quality.js, backend/quality.py, monitor.py and the scheduled reference check. Corrected overlapping controls found in mobile upload testing and added a regression check. See [engineering notes](ENGINEERING.md) and [journey tests](evidence/journeys.txt). Remote deployment is pending.

## 2026-12-21 · Voice and analytics

Brayton power and fuel estimates, constrained pressure-ratio search, and an input drift API. Added the optional Vapi web SDK, typed tools and accessible microphone controls. See [VOICE.md](VOICE.md) for verification and limitations.

## 2026-12-20 · Genesis implementation release

**Objective.** Reproduce the reported study without overwriting the served reference and prevent physically impossible inputs from entering scenario history.

- Changed research/benchmark.py and research/requirements.txt. Added protocol.py, a hash-checked trial schedule and timestamped run manifests. Exploratory search has a separate CLI flag. The archived deployment model stays in place.
- Updated app.py, test.py, public/boot.js, studio.js, plus.js and the studio layout. Added workspace.js for direct navigation, input constraints and database history. Regenerated offline.html.
- Added read-only scoring and training-envelope counts. Updated API and browser checks, Docker Compose password handling, references and release instructions. The monitored input counts are not evidence of prediction drift.

The upstream archive was preserved. See the original SHA-256 in docs/evidence/original.sha256 and the release guide for tested and outstanding work.
