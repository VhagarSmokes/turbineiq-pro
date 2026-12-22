"""Independent labelled-batch evaluation using the actual exported trees."""

from .analysis import SENSORS, GASES, d, features, score, MODEL_HASH
from .drift import report
from statistics import mean
import csv, hashlib, math, io


def metrics(pairs):
    n = len(pairs)
    if not n:
        return {}
    errors = [p - y for y, p in pairs]
    avg = mean(y for y, _ in pairs)
    total = sum((y - avg) ** 2 for y, _ in pairs)
    mse = sum(e * e for e in errors) / n
    return dict(
        n=n,
        mae=mean(map(abs, errors)),
        bias=mean(errors),
        mse=mse,
        rmse=mse**0.5,
        r2=1 - n * mse / total if total else None,
        p95_absolute=sorted(map(abs, errors))[math.ceil(0.95 * n) - 1],
    )


def evaluate(raw):
    if not raw or len(raw) > 5000000:
        raise ValueError("Use up to 5 MB of labelled CSV.")
    reader = csv.reader(io.StringIO(raw.decode("utf-8-sig")), strict=True)
    fields = [k.upper().strip() for k in next(reader, [])]
    required = set(SENSORS + list(GASES))
    if (
        len(set(fields)) != len(fields)
        or not required.issubset(fields)
        or set(fields) - required - {"YEAR"}
    ):
        raise ValueError("Include the nine sensors plus CO and NOX. YEAR is optional.")
    seen = set()
    data = []
    pairs: dict[str, list[tuple[float, float]]] = {g: [] for g in GASES}
    n_dup = 0
    for i, source in enumerate(reader, 2):
        if i > 10001:
            raise ValueError("Use at most 10,000 rows per evaluation.")
        values = tuple(map(float, source))
        if len(values) != len(fields) or not all(
            math.isfinite(v) and abs(v) < 1e6 for v in values
        ):
            raise ValueError("Invalid number or width in row " + str(i))
        if values in seen:
            n_dup += 1
            continue
        seen.add(values)
        m = dict(zip(fields, values))
        row = [m[k] for k in SENSORS]
        t, p, h, drop, ex, hot, cold, energy, cdp = row
        if (
            min(t, cold) <= -273.15
            or hot <= cold
            or min(p, ex, cdp) <= 0
            or not 0 <= h <= 100
            or min(drop, energy, m["CO"], m["NOX"]) < 0
        ):
            raise ValueError("Nonphysical reading in row " + str(i))
        data.append(features(row))
        prediction = score(row)
        for gas in GASES:
            pairs[gas].append((m[gas], prediction[gas]))
    if not data:
        raise ValueError("No labelled rows.")
    n = len(data)
    results = {}
    for gas in GASES:
        vals = pairs[gas]
        reference = d[gas]["metrics"][0]
        stats = metrics(vals)
        stats.update(
            reference_mae=reference,
            mae_delta=stats["mae"] - reference,
            relative_change_pct=100 * (stats["mae"] / reference - 1),
            state="insufficient"
            if n < 50
            else ("review" if stats["mae"] > 1.2 * reference else "within rule"),
        )
        if n >= 100:
            k = n // 3
            residuals = sorted(abs(y - p) for y, p in vals[:k])
            radius = residuals[min(k, math.ceil((k + 1) * 0.90)) - 1]
            stats["interval"] = dict(
                calibration=k,
                test=n - k,
                radius=radius,
                coverage=mean(abs(y - p) <= radius for y, p in vals[k:]),
            )
        stats["by_load"] = {
            f"{a}–{b if b < 1e6 else 'max'}": metrics(
                [v for v, r in zip(vals, data) if a <= r[7] < b]
            )
            for a, b in [(0, 120), (120, 140), (140, 1e6)]
        }
        results[gas] = stats
    return dict(
        model=MODEL_HASH,
        batch=hashlib.sha256(raw).hexdigest(),
        rows=n,
        duplicates=n_dup,
        results=results,
        shift=report(data),
        method="2015 MAE reference. Review if batch MAE increases by over 20% with at least 50 distinct rows. This is a screening rule. Intervals use absolute residuals from the first third of the input order, tested on the remainder. Exchangeability and future coverage are not guaranteed.",
    )
