import sys
sys.path.insert(0,'research')
from data import *
a,b,r=read()
model=json.loads(Path('public/model.json').read_text())
print(r['counts'])
for key in TARGETS:
 x=np.column_stack((np.ones(len(a)),a[FEATURES]))
 y=np.column_stack((np.ones(len(b)),b[FEATURES]))@np.linalg.lstsq(x,a[key],rcond=None)[0]
 diff=y-b[key]
 vals=[abs(diff).mean(),np.sqrt((diff**2).mean()),1-(diff**2).sum()/((b[key]-b[key].mean())**2).sum()]
 assert np.allclose(vals,model[key]['baseline'])
 print(key, vals)
print('Annual duplicates')
for yr in range(2011,2016):
 with zipfile.ZipFile(ARCHIVE) as z:print(yr,pd.read_csv(z.open(f'gt_{yr}.csv')).duplicated().sum())
for group,expected in zip(b.groupby(pd.cut(b.TIT,[-np.inf,1030,1050,1070,1090,np.inf]),observed=True),model['bands']):
 g=group[1]
 assert len(g)==expected['n'] and all(abs(g[k].mean()-expected[k])<1e-6 for k in TARGETS)
print('5 bands verified')
