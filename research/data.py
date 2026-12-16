"""Rebuild a verified study dataset. Run from the project root."""
import os
for var in ["OMP_NUM_THREADS","OPENBLAS_NUM_THREADS","MKL_NUM_THREADS","NUMEXPR_NUM_THREADS"]:
    os.environ[var] = "1"
import numpy as np
import pandas as pd
import json, zipfile, hashlib
from pathlib import Path

ARCHIVE=Path(__file__).with_name('uci.zip')
FEATURES="AT AP AH AFDP GTEP TIT TAT TEY CDP".split()
TARGETS=['CO','NOX']
KEYS=FEATURES+['DeltaT']
def read():
    frames=[]
    with zipfile.ZipFile(ARCHIVE) as z:
        for year in range(2011,2016):
            frame=pd.read_csv(z.open(f'gt_{year}.csv'))
            if frame.columns.tolist()!=FEATURES+TARGETS:
                raise ValueError(f"Invalid UCI schema in {year}")
            frames.append(frame.apply(pd.to_numeric, errors='coerce').assign(year=year))
    raw=pd.concat(frames,ignore_index=True).replace([np.inf,-np.inf],np.nan)
    valid=raw.dropna()
    clean=valid.drop_duplicates().copy()
    if (clean[['AP','AH','TEY','CDP','CO','NOX']]<0).any().any():
        raise ValueError("Negative absolute sensor or target")
    clean['DeltaT']=clean.TIT-clean.TAT
    a,b=clean[clean.year<2015],clean[clean.year==2015]
    counts=dict(raw=len(raw),missing=len(raw)-len(valid),duplicates=len(valid)-len(clean),clean=len(clean),train=len(a),test=len(b))
    audit=dict(counts=counts,sha256=hashlib.sha256(ARCHIVE.read_bytes()).hexdigest())
    audit['annual']=[dict(year=year,n=len(g),**g[FEATURES+TARGETS].mean().round(5).to_dict()) for year,g in clean.groupby('year')]
    audit['drift']=[dict(feature=k,trainMean=a[k].mean(),testMean=b[k].mean(),shift=(b[k].mean()-a[k].mean())/a[k].std(),trainSD=a[k].std(),testSD=b[k].std(),outOfRange=int((~b[k].between(a[k].min(),a[k].max())).sum())) for k in KEYS+TARGETS]
    audit['rank']=int(np.linalg.matrix_rank(a[KEYS].to_numpy()))
    audit['correlated']=[dict(a=f,b=g,r=a[f].corr(a[g])) for i,f in enumerate(FEATURES) for g in FEATURES[:i] if abs(a[f].corr(a[g]))>.85]
    audit['outliers']={}
    for k in FEATURES+TARGETS:
        q1,q3=a[k].quantile([.25,.75])
        delta=1.5*(q3-q1)
        audit['outliers'][k]=int((~a[k].between(q1-delta,q3+delta)).sum())
    return a,b,audit
