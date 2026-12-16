from data import read, FEATURES, KEYS, np, json, Path
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler
def anomalies(a,b):
    z=StandardScaler().fit(a[FEATURES])
    x,t=z.transform(a[FEATURES]),z.transform(b[FEATURES])
    models=[
        (IsolationForest(random_state=42,contamination=.02),a[KEYS],b[KEYS]),
        (LocalOutlierFactor(novelty=True,n_neighbors=25,contamination=.02,n_jobs=1),x,t),
        (OneClassSVM(nu=.02,kernel='rbf',gamma='scale',cache_size=400),x,t)
    ]
    flags=[];scores=[]
    for m,train,test in models:
        m.fit(train)
        ref=np.sort(-m.negative_outlier_factor_ if hasattr(m,'negative_outlier_factor_') else -m.score_samples(train))
        obs=-m.score_samples(test)
        scores.append(np.searchsorted(ref,obs,side='right')*100/len(ref))
        flags.append(m.predict(test)<0)
        print(type(m).__name__,int(flags[-1].sum()),flush=True)
    ids=np.sort(np.r_[np.where(flags[0])[0][:25],np.where(~flags[0])[0][:75]])
    assert np.allclose(b.iloc[ids][KEYS].to_numpy(),json.loads(Path('public/model.json').read_text())['samples'])
    checks=[dict(row=int(i)+1,scores=np.round(np.array(scores)[:,i],5).tolist(),flags=np.array(flags)[:,i].tolist(),z=np.round(t[i],4).tolist()) for i in ids]
    return dict(anomalies=checks,selected=(ids+1).tolist(),flagCounts=np.sum(flags,axis=1).tolist(),allFlagged=int(np.all(flags,axis=0).sum()))
if __name__=='__main__':
    a,b,out=read()
    out.update(anomalies(a,b))
    Path('research/diagnostics.json').write_text(json.dumps(out,allow_nan=False))
