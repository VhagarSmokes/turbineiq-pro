"""A fixed parameter schedule, independent of both model scores and Optuna."""
from pathlib import Path
import hashlib
import json

SCHEDULE = Path(__file__).with_name('trial_schedule.json')
SCHEDULE_SHA = '2d1595bd07b5dbebc0b447521a79d3d598ad242571942dc941dde83c6b0357fc'


def decode_protocol(raw, gas):
    if hashlib.sha256(raw).hexdigest() != SCHEDULE_SHA:
        raise ValueError("Trial schedule changed. Review and version a new protocol first.")
    if gas not in ('CO', 'NOX'):
        raise ValueError('Unknown target')
    return json.loads(raw)[gas]


def load_protocol(gas):
    return decode_protocol(SCHEDULE.read_bytes(), gas)
