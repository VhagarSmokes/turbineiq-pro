"""Input distribution checks for comparable scenarios. No labelled outcome is inferred."""

from bisect import bisect_right
import math
from pathlib import Path
import json


def histogram(values, cuts):
    counts = [0] * (len(cuts) + 1)
    for v in values:
        if not math.isfinite(v):
            raise ValueError("Non-finite input")
        counts[bisect_right(cuts, v)] += 1
    return counts


def psi(a, b):
    if len(a) != len(b) or min(sum(a), sum(b)) <= 0:
        raise ValueError("Expected two non-empty histograms over the same bins")

    def smooth(x):
        return [(n + 0.5) / (sum(x) + len(x) * 0.5) for n in x]

    return sum((x - y) * math.log(x / y) for x, y in zip(smooth(a), smooth(b)))


def report(records):
    ref = json.loads(Path(__file__).with_name("reference.json").read_text())
    rows = list(records)
    result = dict(
        window=len(rows),
        minimum=50,
        reference_years=ref["years"],
        reference_count=ref["n"],
        reference_sha256=ref["source_sha256"],
        status="insufficient" if len(rows) < 50 else "available",
        attribution="PSI uses training deciles with 0.5 added per bin. Saved scenarios may be selected or repeated. No failure probability or model error is inferred.",
        features=[],
    )
    if len(rows) < 50:
        return result
    for i, (key, definition) in enumerate(ref["features"].items()):
        counts = histogram((row[i] for row in rows), definition["cuts"])
        result["features"].append(
            dict(
                feature=key,
                psi=round(psi(definition["counts"], counts), 6),
                observed=counts,
                reference=definition["counts"],
                cuts=definition["cuts"],
            )
        )
    result["features"].sort(key=lambda r: -r["psi"])
    return result
