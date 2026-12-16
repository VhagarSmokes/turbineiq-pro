import json,zipfile,sys
import pandas as pd,numpy as np
from xgboost import XGBRegressor
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score,mean_absolute_error,root_mean_squared_error
import shap
z=zipfile.ZipFile(sys.argv[1])
d=pd.concat([pd.read_csv(z.open(f'gt_{y}.csv')).assign(year=y) for y in range(2011,2016)]).dropna().drop_duplicates()
f=list(d.columns[:9])
d['DeltaT']=d.TIT-d.TAT
f+=['DeltaT']
a,b=d[d.year<2015],d[d.year==2015]
x,t=a[f],b[f]
out=dict(features=f,train=len(a),test=len(b),bounds=[[float(x[k].min()),float(x[k].max())] for k in f],corr=d[f+['CO','NOX']].corr()[['CO','NOX']].round(3).to_dict())
flags=IsolationForest(random_state=42,contamination=.02).fit(x).predict(t)<0
out['flags']=int(flags.sum())
ids=np.sort(np.r_[np.where(flags)[0][:25],np.where(~flags)[0][:75]])
out['samples']=t.iloc[ids].values.tolist()
out['alerts']=flags[ids].tolist()
for k in ['CO','NOX']:
 m=XGBRegressor(n_estimators=100,max_depth=4,learning_rate=.09,n_jobs=2,random_state=42,base_score=0.0).fit(x,a[k])
 pred=m.predict(t)
 e=shap.TreeExplainer(m)(t.iloc[ids])
 assert np.allclose(e.values.sum(1)+e.base_values,pred[ids],atol=.001)
 def metrics(p):
    return [float(fn(b[k],p)) for fn in [mean_absolute_error,root_mean_squared_error,r2_score]]
 out[k]=dict(metrics=metrics(pred),baseline=metrics(LinearRegression().fit(x,a[k]).predict(t)),trees=[json.loads(s) for s in m.get_booster().get_dump(dump_format='json')],effects=e.values.tolist(),base=float(e.base_values[0]),actual=b[k].iloc[ids].tolist(),pred=pred[ids].tolist())
 print(k,out[k]['metrics'])
def bands(b):
    return [dict(n=len(group),CO=group.CO.mean(),NOX=group.NOX.mean()) for _,group in
        b.groupby(pd.cut(b.TIT,[-np.inf,1030,1050,1070,1090,np.inf]),observed=False)]
out['bands']=bands(b)
json.dump(out,open('public/model.json','w'),allow_nan=False)
