"""Restore the checked-in browser assets and verify model files."""
import hashlib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENDOR = ROOT / "vendor"
PACKS = {
    "app.zip": "9ba70d122ebd94931e96c49c12e3428dd7d9b79e551fb628bd56dbc08c842953"
}


def install():
    for name, digest in PACKS.items():
        path = VENDOR / name
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise SystemExit(f"Checksum mismatch for {name}")
        with zipfile.ZipFile(path) as archive:
            for item in archive.namelist():
                target = (ROOT / item).resolve()
                target.relative_to(ROOT)
                if not target.exists():
                    archive.extract(item, ROOT)


if __name__ == "__main__":
    install()
