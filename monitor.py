"""Versioned local registry and scheduled labelled performance check. No network."""

import argparse, json, sqlite3, zipfile
from pathlib import Path
from backend.quality import evaluate
from backend.analysis import MODEL_BYTES, MODEL_HASH
from hashlib import sha256


def record(folder, output):
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (MODEL_HASH + ".json")
    if not path.exists():
        path.write_bytes(MODEL_BYTES)
    if sha256(path.read_bytes()).hexdigest() != MODEL_HASH:
        raise ValueError("Snapshot integrity failure")
    db = sqlite3.connect(folder / "registry.sqlite3")
    try:
        with db:
            db.execute("PRAGMA foreign_keys=ON")
            db.execute(
                "CREATE TABLE IF NOT EXISTS models(digest TEXT PRIMARY KEY, artifact TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)"
            )
            db.execute(
                "CREATE TABLE IF NOT EXISTS evaluations(id INTEGER PRIMARY KEY,model TEXT REFERENCES models(digest),batch TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,metrics TEXT)"
            )
            db.execute(
                "INSERT OR IGNORE INTO models(digest,artifact) VALUES(?,?)",
                (MODEL_HASH, path.name),
            )
            return db.execute(
                "INSERT INTO evaluations(model,batch,metrics) VALUES(?,?,?)",
                (MODEL_HASH, output["batch"], json.dumps(output, allow_nan=False)),
            ).lastrowid
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", type=Path)
    parser.add_argument("--registry", type=Path, default=Path("private/registry"))
    parser.add_argument("--output", type=Path, default=Path("quality.json"))
    parser.add_argument(
        "--embed",
        action="store_true",
        help="Refresh the historic public dashboard from UCI only",
    )
    args = parser.parse_args()
    if args.csv and args.embed:
        parser.error("Only the supplied public reference can be embedded")
    if args.csv:
        raw = args.csv.read_bytes()
    else:
        with zipfile.ZipFile("research/uci.zip") as z:
            raw = z.read("gt_2015.csv")
    out = evaluate(raw)
    out["source"] = "Operator-provided CSV" if args.csv else "UCI 2015 replay"
    out["evaluation_id"] = record(args.registry, out)
    args.output.write_text(json.dumps(out, indent=2, allow_nan=False) + "\n")
    print(
        out["source"],
        out["rows"],
        "rows",
        [(g, round(r["mae"], 5), r["state"]) for g, r in out["results"].items()],
    )
    if not args.csv:
        assert out["rows"] == 7384
        assert all(abs(r["mae_delta"]) < 0.0001 for r in out["results"].values())

        if args.embed:
            js = Path("public/quality.js")
            payload = {k: v for k, v in out.items() if k != "evaluation_id"}
            js.write_text(
                "const qualityReference="
                + json.dumps(payload, separators=(",", ":"), allow_nan=False)
                + ";\n"
                + js.read_text().split("\n", 1)[1]
            )
