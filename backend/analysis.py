"""Pure inference, input screening and illustrative engineering calculations."""
import csv
import hashlib
import io
import json
import math
from pathlib import Path
from statistics import mean
from struct import pack, unpack
from typing import Annotated

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
MODEL_BYTES = (PUBLIC / 'model.json').read_bytes()
MODEL_HASH = hashlib.sha256(MODEL_BYTES).hexdigest()
d = json.loads(MODEL_BYTES)
study = json.loads((PUBLIC / 'study.json').read_bytes()) if (PUBLIC / 'study.json').exists() else {}
SENSORS = d['features'][:9]
GASES = ('CO', 'NOX')
Reading = Annotated[float, Field(strict=True, allow_inf_nan=False, gt=-1e6, lt=1e6)]
SensorList = Annotated[list[Reading], Field(min_length=9, max_length=9)]


def single(v):
    # XGBoost JSON split thresholds and input features use IEEE float32.
    return unpack('f', pack('f', v))[0]


def flatten(node):
    if 'leaf' in node:
        return node['leaf']
    branches = {child['nodeid']: flatten(child) for child in node['children']}
    return (d['features'].index(node['split']), single(node['split_condition']),
            branches[node['yes']], branches[node['no']])


TREES = {k: [flatten(t) for t in d[k]['trees']] for k in GASES}


def features(values):
    return [*values, values[5] - values[6]]


def outside(values):
    return [key for key, v, (lo, hi) in zip(d['features'], features(values), d['bounds'])
            if not lo <= v <= hi]


def score(values):
    row = list(map(single, features(values)))

    def leaf(node):
        while isinstance(node, tuple):
            index, cutoff, less, greater = node
            node = less if row[index] < cutoff else greater
        return node
    return {k: sum(map(leaf, trees)) for k, trees in TREES.items()}


class StrictParameters(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False, strict=True)


class Cycle(StrictParameters):
    t1: float = Field(300, ge=250, le=335, description='Intake temperature in K')
    t3: float = Field(1400, ge=1000, le=1750, description='Turbine inlet temperature in K')
    rp: float = Field(10, ge=2, le=35, description='Pressure ratio')
    eta_c: float = Field(.84, ge=.70, le=1)
    eta_t: float = Field(.88, ge=.70, le=1)

    def compute(self):
        ratio = self.rp ** (2/7)
        t2 = self.t1 * (1 + (ratio - 1) / self.eta_c)
        t4 = self.t3 * (1 - self.eta_t * (1 - 1/ratio))
        cp = 1.005
        wc, wt = cp*(t2-self.t1), cp*(self.t3-t4)
        qin, qout = cp*(self.t3-t2), cp*(t4-self.t1)
        if qin <= 0:
            raise HTTPException(422, 'Heat addition must be positive.')
        return dict(**self.model_dump(), t2=t2, t4=t4, wc=wc, wt=wt, net=wt-wc,
                    qin=qin, qout=qout, efficiency=(wt-wc)/qin, bwr=wc/wt,
                    producing=wt > wc, units='K, kJ/kg, dimensionless ratios')


class Finance(StrictParameters):
    mwh: float = Field(gt=0, le=1e6, description='Output per operating hour')
    tariff: float = Field(5, ge=0, le=1e4, description='INR/kWh')
    variable_cost: float = Field(3.5, ge=0, le=1e4, description='INR/kWh excluding fuel')
    fuel_cost: float = Field(0, ge=0, le=1e4, description='INR/kWh of output')
    scheduled_hours: float = Field(8000, gt=0, le=8760)
    downtime_hours: float = Field(0, ge=0, le=8760)
    maintenance: float = Field(0, ge=0, le=1e12, description='Annual INR')

    def compute(self):
        if self.downtime_hours > self.scheduled_hours:
            raise HTTPException(422, 'Downtime exceeds scheduled hours.')
        energy = self.mwh * 1000 * (self.scheduled_hours - self.downtime_hours)
        unit_margin = self.tariff - self.fuel_cost - self.variable_cost
        return dict(kwh=energy, revenue=energy*self.tariff,
                    fuel=energy*self.fuel_cost, variable=energy*self.variable_cost,
                    contribution=energy*unit_margin, after_maintenance=energy*unit_margin-self.maintenance,
                    foregone_contribution=1000*self.mwh*self.downtime_hours*unit_margin,
                    currency='INR', period='annual')


def summarize_csv(payload):
    """Strict in-memory parsing. No file names, executable cells, archives or persistence."""
    try:
        reader = csv.reader(io.StringIO(payload.decode('utf-8-sig'), newline=''), strict=True)
        keys = [k.strip().upper() for k in next(reader)]
        if len(set(keys)) != len(keys) or not set(SENSORS).issubset(keys):
            raise HTTPException(422, 'Expected unique headers including '+','.join(SENSORS))
        if set(keys) - set(SENSORS + ['YEAR', 'CO', 'NOX']):
            raise HTTPException(422, 'Only sensor, CO, NOX and YEAR columns are accepted.')
        rows, seen = [], set()
        bad = duplicates = 0
        for number, values in enumerate(reader, start=1):
            if number > 50000:
                raise HTTPException(413, 'Maximum 50,000 rows.')
            try:
                row = tuple(map(float, values))
                if len(row) != len(keys) or not all(math.isfinite(x) and abs(x)<1e6 for x in row):
                    raise ValueError
            except ValueError:
                bad += 1
                continue
            if row in seen:
                duplicates += 1
                continue
            seen.add(row)
            rows.append(dict(zip(keys, row)))
    except (UnicodeError, csv.Error, StopIteration) as exc:
        raise HTTPException(422, 'Expected an uncompressed UTF-8 CSV.') from exc
    if not rows:
        raise HTTPException(422, 'No complete numeric records.')
    sample = [[r[k] for k in SENSORS] for r in rows]
    return dict(rows=len(rows), invalid=bad, duplicates=duplicates,
                outside=sum(bool(outside(s)) for s in sample),
                summary={k: dict(min=min(c), mean=mean(c), max=max(c))
                         for k, c in zip(keys, zip(*(r.values() for r in rows)))},
                first=sample[0], first_prediction=score(sample[0]))
