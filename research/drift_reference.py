"""Run from the project root with python -m research.drift_reference."""

import json
from pathlib import Path
from .data import read, KEYS
from backend.drift import histogram


def build():
    train, _, audit = read()
    stats = {}
    for name in KEYS:
        cuts = sorted(
            set(float(x) for x in train[name].quantile([i / 10 for i in range(1, 10)]))
        )
        stats[name] = dict(cuts=cuts, counts=histogram(train[name], cuts))
    output = dict(
        source_sha256=audit["sha256"], years=[2011, 2014], n=len(train), features=stats
    )
    Path("backend/reference.json").write_text(json.dumps(output, indent=2) + "\n")


if __name__ == "__main__":
    build()
