"""Independent, read-only benchmark audit. Run from project root with numpy and pandas."""
from data import read, FEATURES, KEYS, TARGETS, np, json, Path

def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

def tree_sum(trees, x):
    out = np.zeros(len(x))
    def visit(node, idx):
        if 'leaf' in node:
            out[idx] += node['leaf']
            return
        left = x[idx, KEYS.index(node['split'])] < np.float32(node['split_condition'])
        children = {c['nodeid']: c for c in node['children']}
        visit(children[node['yes']], idx[left])
        visit(children[node['no']], idx[~left])
    for tree in trees:
        visit(tree, np.arange(len(x)))
    return out

def main():
    a,b,audit = read()
    study = load('public/study.json')
    demo = load('public/model.json')
    assert audit['counts']==study['counts']
    assert audit['sha256']==study['sha256']
    assert int(a.year.max()) < int(b.year.min()) == 2015
    assert len(set(map(tuple,a[FEATURES+TARGETS].values)) & set(map(tuple,b[FEATURES+TARGETS].values))) == 0
    assert study['rank']==audit['rank']==9
    assert demo['features']==KEYS
    assert not set(KEYS).intersection(TARGETS)
    ids = np.array(study['selected']) - 1
    assert len(ids)==100 and (np.diff(ids)>0).all()
    assert np.allclose(b.iloc[ids][KEYS],demo['samples'])
    assert study['anomalies']==load('research/diagnostics.json')['anomalies']
    assert [z['flags'][0] for z in study['anomalies']]==demo['alerts']
    assert [z['row'] for z in study['anomalies']]==study['selected']
    assert sum(demo['alerts'])==25
    assert study['flagCounts'][0]==demo['flags']
    for key in TARGETS:
        s=study[key]
        assert s==load('research/'+key+'.json')
        assert len(s['models'])==12
        assert len(s['trials'])==10
        assert min(s['trials'],key=lambda t:t['cv'])['params']==s['bestParams']
        assert s['winner']==min(s['models'],key=lambda row:row['cv'])['name']
        truth=b[key].to_numpy()
        for row in s['models']:
            assert len(row['folds'])==3
            assert np.isclose(row['cv'], np.mean(row['folds']))
            assert np.isclose(row['nrmse'],row['rmse']/np.ptp(truth))
            assert np.isclose(row['r2'],1-row['rmse']**2/np.var(truth))
        predictions=tree_sum(demo[key]['trees'], b[KEYS].to_numpy(dtype=np.float32))
        residual=predictions-truth
        metrics=[np.abs(residual).mean(),np.sqrt(np.mean(residual**2)),1-np.mean(residual**2)/np.var(truth)]
        assert np.allclose(metrics,demo[key]['metrics'],atol=1e-4)
        assert np.allclose(predictions[ids],demo[key]['pred'],atol=.001)
        assert np.allclose(residual[ids],s['residuals'],atol=.001)
        assert np.allclose(truth[ids],demo[key]['actual'])
        assert np.allclose(predictions[ids],np.array(demo[key]['effects']).sum(axis=1)+demo[key]['base'],atol=.001)
        assert np.isclose(np.mean(residual),s['bias'],atol=.001)
        assert np.isclose(np.mean(np.abs(residual)<=s['interval']),s['coverage'],atol=.0002)
        print(f'{key} | {len(truth)} test rows | reference MAE {metrics[0]:.4f} | CV winner {s["winner"]}')
    print('Study audit passed')

if __name__=='__main__':
    main()
