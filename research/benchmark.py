"""Reproduce the turbine study with forward validation. See docs/ML.md."""
from data import read, np, pd, Path, json, FEATURES, KEYS, TARGETS
from anomaly import anomalies
from time import perf_counter
from sklearn.linear_model import LinearRegression,Ridge
from sklearn.metrics import mean_absolute_error as mae,median_absolute_error,root_mean_squared_error,r2_score
from sklearn.preprocessing import StandardScaler
from sklearn.feature_selection import SelectKBest,f_regression
from sklearn.pipeline import make_pipeline
from sklearn.ensemble import RandomForestRegressor,ExtraTreesRegressor,GradientBoostingRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.svm import LinearSVR
from sklearn.compose import TransformedTargetRegressor
from xgboost import XGBRegressor
from catboost import CatBoostRegressor
from lightgbm import LGBMRegressor
import optuna, shap
from sklearn.base import clone
optuna.logging.set_verbosity(optuna.logging.WARNING)
OUT=Path(__file__).parent

def xgb(**options):
    params=dict(n_estimators=100,max_depth=4,learning_rate=.09,n_jobs=1,random_state=42,base_score=0.0)
    params.update(options)
    return XGBRegressor(**params)

def methods():
    seed=dict(random_state=42)
    forest_opts=dict(n_estimators=44,max_depth=11,min_samples_leaf=5,n_jobs=1,**seed)
    return {
        'Linear':LinearRegression(),
        'Ridge':make_pipeline(StandardScaler(),Ridge(alpha=10)),
        'Top 6 Ridge':make_pipeline(SelectKBest(f_regression,k=6),StandardScaler(),Ridge(alpha=10)),
        'XGBoost':xgb(),
        'LightGBM':LGBMRegressor(num_leaves=18,n_estimators=100,learning_rate=.07,n_jobs=1,verbosity=-1,**seed),
        'CatBoost':CatBoostRegressor(iterations=120,depth=5,learning_rate=.08,thread_count=1,verbose=False,allow_writing_files=False,random_seed=42),
        'Linear SVR':make_pipeline(StandardScaler(),LinearSVR(dual='auto',loss='squared_epsilon_insensitive',epsilon=.1,max_iter=5000,**seed)),
        'Extra Trees':ExtraTreesRegressor(**forest_opts),
        'Random Forest':RandomForestRegressor(**forest_opts),
        'Gradient Boosting':GradientBoostingRegressor(n_estimators=65,max_depth=3,subsample=.65,**seed),
        'Neural net':TransformedTargetRegressor(regressor=make_pipeline(StandardScaler(),MLPRegressor(hidden_layer_sizes=(32,16),max_iter=140,batch_size=256,tol=.0005,**seed)),transformer=StandardScaler())
    }

def forward(model,a,key):
    fold_maes=[];errors=[]
    for y in (2012,2013,2014):
        fit,val=a[a.year<y],a[a.year==y]
        p=clone(model).fit(fit[KEYS],fit[key]).predict(val[KEYS])
        delta=p-val[key].to_numpy()
        fold_maes.append(float(np.mean(np.abs(delta))))
        errors.append(delta)
    return fold_maes,np.concatenate(errors)

def tune(a,key):
    opt=optuna.create_study(direction='minimize',sampler=optuna.samplers.TPESampler(seed=42,n_startup_trials=4))
    def objective(t):
        folds,_=forward(xgb(n_estimators=t.suggest_int('n_estimators',40,180,step=20),
                            max_depth=t.suggest_int('max_depth',2,6),
                            learning_rate=t.suggest_float('learning_rate',.04,.18,log=True),
                            min_child_weight=t.suggest_int('min_child_weight',2,35),
                            reg_lambda=t.suggest_float('reg_lambda',.5,50,log=True)),a,key)
        return np.mean(folds)
    opt.optimize(objective,n_trials=10)
    return opt.best_params,[dict(params=t.params,cv=t.value) for t in opt.trials]

def diagnostics(a,b,k,m,p,ids,oof):
    delta=p-b[k].to_numpy()
    radius=float(np.quantile(np.abs(oof),.9,method='higher'))
    e=shap.TreeExplainer(m)(b[KEYS])
    assert np.allclose(e.values.sum(1)+e.base_values,p,atol=.001)
    imp=np.abs(e.values).mean(axis=0)
    feature=FEATURES[int(np.argmax(imp[:9]))]
    sample=a[KEYS].sample(512,random_state=42).copy()
    xs=a[feature].quantile(np.linspace(.05,.95,19)).to_numpy()
    ys=[]
    for x in xs:
        sample[feature]=x
        sample['DeltaT']=sample.TIT-sample.TAT
        ys.append(float(m.predict(sample).mean()))
    train,val=a[a.year<2014],a[a.year==2014]
    learning=[]
    for n in [1000,3000,6000,10000,15000,len(train)]:
        q=train.iloc[:n]
        pred=clone(m).fit(q[KEYS],q[k]).predict(val[KEYS])
        learning.append(dict(n=n,mae=mae(val[k],pred)))
    hist,edges=np.histogram(delta,bins=22)
    def residual_by(mask):
        g=delta[mask]
        return dict(n=len(g),bias=g.mean(),mae=np.abs(g).mean())
    low=a.AH.quantile(.1)
    checks=dict(humidityThreshold=low,lowHumidity=residual_by(b.AH<low),rest=residual_by(b.AH>=low))
    return dict(interval=radius,coverage=float(np.mean(np.abs(delta)<=radius)),
                bias=delta.mean(),importance=imp.tolist(),residuals=delta[ids].tolist(),
                histogram=dict(counts=hist.tolist(),edges=edges.tolist()),
                humidity=checks,learning=learning,pdp=dict(name=feature,feature=xs.tolist(),values=ys))

def run_target(k):
    a,b,_=read()
    info=json.loads((OUT/'diagnostics.json').read_text())
    ids=np.array(info['selected'])-1
    candidates=methods()
    params,trials=tune(a,k)
    candidates['Optuna XGB']=xgb(**params)
    cv={}
    for name,prototype in candidates.items():
        folds,oof=forward(prototype,a,k)
        cv[name]=dict(name=name,cv=np.mean(folds),folds=folds)
        if name=='XGBoost':
            reference=oof
        print(k,name,cv[name]['cv'],flush=True)
    winner=min(cv,key=lambda name:cv[name]['cv'])
    result=dict(winner=winner,trials=trials,bestParams=params)
    for name,m in candidates.items():
        then=perf_counter()
        m.fit(a[KEYS],a[k])
        elapsed=perf_counter()-then
        x=b[KEYS]
        then=perf_counter()
        p=m.predict(x)
        ms=1000*(perf_counter()-then)
        y=b[k].to_numpy()
        rmse=root_mean_squared_error(y,p)
        cv[name].update(mae=mae(y,p),rmse=rmse,r2=r2_score(y,p),medae=median_absolute_error(y,p),nrmse=rmse/np.ptp(y),fitSeconds=elapsed,predictMs=ms)
        if name=='Top 6 Ridge':
            result['selectedFeatures']=list(m[0].get_feature_names_out())
        if name=='XGBoost':
            result.update(diagnostics(a,b,k,m,p,ids,reference))
            demo=json.loads(Path('public/model.json').read_text())
            assert np.allclose(p[ids],demo[k]['pred'],atol=.001)
        if name==winner:
            result['winnerPred']=p[ids].tolist()
        print(k,name,cv[name]['mae'],flush=True)
    result['models']=sorted(cv.values(),key=lambda v:v['cv'])
    (OUT/(k+'.json')).write_text(json.dumps(result,allow_nan=False))

def assemble():
    out=json.loads((OUT/'diagnostics.json').read_text())
    for k in TARGETS:
        out[k]=json.loads((OUT/(k+'.json')).read_text())
    Path('public/study.json').write_text(json.dumps(out,allow_nan=False,separators=(',',':')))

if __name__=='__main__':
    import sys
    if len(sys.argv)>1 and sys.argv[1] in TARGETS:
        run_target(sys.argv[1])
    elif len(sys.argv)>1 and sys.argv[1]=='assemble':
        assemble()
    else:
        a,b,out=read()
        out.update(anomalies(a,b))
        (OUT/'diagnostics.json').write_text(json.dumps(out,allow_nan=False))
        for k in TARGETS:
            run_target(k)
        assemble()
