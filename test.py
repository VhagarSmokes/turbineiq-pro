"""SQLite by default. TURBINEIQ_TEST_DATABASE_URL explicitly selects a disposable test DB."""
import io
import os
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient
from openpyxl import load_workbook


def run():
    from app import app, TOKEN
    from backend.analysis import d, score, SENSORS
    from backend.storage import engine, migrate
    headers = {'x-api-key': TOKEN} if TOKEN else {}
    with TestClient(app, base_url='http://localhost', headers=headers) as c:
        migrate(engine)
        assert c.get('/').status_code == 200
        assert c.get('/health').json()['storage'] == engine.dialect.name
        assert c.get('/metrics').json()['test'] == 7384
        assert len(c.get('/anomalies').json()['cases']) == 100
        assert c.get('/openapi.json').status_code == 200
        for i, sample in enumerate(d['samples']):
            v = sample[:9]
            for k, estimate in score(v).items():
                assert abs(estimate - d[k]['pred'][i]) < .001
                assert abs(estimate - d[k]['base'] - sum(d[k]['effects'][i])) < .001
        v = d['samples'][57][:9]
        before = c.get('/monitoring').json()['window']
        assert c.post('/score',json=v).json()['CO']==score(v)['CO']
        assert c.get('/monitoring').json()['window']==before
        for col,val in [(1,0),(2,101),(3,-1),(7,-1),(5,v[6]),(0,-274)]:
            bad=v.copy()
            bad[col]=val
            assert c.post('/predict',json=bad).status_code==422
        assert 'AT' in c.post('/score',json=[-70,*v[1:]]).json()['outside']
        result = c.post('/predict',json=v)
        assert c.get('/monitoring').json()['window']==before+1
        assert result.status_code == 200, result.text
        report = result.json()
        uri = '/runs/'+str(report['id'])
        assert c.get(uri).json()['results']['CO'] == report['CO']
        assert c.get('/runs').json()[0]['values'] == v
        assert c.patch(uri, json={'label':'Case 58'}).json()['label']=='Case 58'
        assert c.delete(uri).status_code == 204
        assert c.get(uri).status_code == 404
        assert c.post('/predict',json=[]).status_code == 422
        assert c.post('/predict',json=['bad']*9).status_code == 422
        assert c.post('/predict',json=v,headers={'origin':'https://example.org'}).status_code == 403
        assert c.post('/predict',content=b' '*16385).status_code == 413
        content = ','.join(SENSORS)+'\n'+(','.join(map(str,v))+'\n')*2+'invalid\n'
        csv_result = c.post('/datasets',content=content,headers={'Content-Type':'text/csv'}).json()
        assert (csv_result['rows'],csv_result['duplicates'],csv_result['invalid']) == (1,1,1)
        assert c.post('/datasets',content='bad',headers={'Content-Type':'text/csv'}).status_code == 422
        assert c.post('/datasets',content='bad',headers={'Content-Type':'text/plain'}).status_code == 415
        assert c.post('/thermo', json={'rp':0}).status_code == 422
        ideal = c.post('/thermo', json={'eta_c':1,'eta_t':1}).json()
        assert abs(ideal['efficiency']-(1-10**(-2/7)))<1e-10
        real = c.post('/thermo',json={}).json()
        assert abs(real['net']-real['qin']+real['qout'])<1e-9
        assert real['efficiency']<ideal['efficiency']
        cash = c.post('/finance',json={'mwh':135,'downtime_hours':120,'maintenance':5000000,
            'variable_cost':.5,'fuel_cost':3}).json()
        assert cash['after_maintenance']==135*7880*1500-5000000
        assert c.post('/finance',json={'mwh':120,'downtime_hours':8500}).status_code==422
        book=load_workbook(io.BytesIO(c.post('/report.xlsx',json=v).content))
        assert len(book.sheetnames)==5 and len(book['Scenario']._charts)==1
        assert abs(book['Scenario']['B2'].value-report['CO'])<.001
        assert 'Attribution' not in load_workbook(io.BytesIO(c.post('/report.xlsx',json=[1]*9).content)).sheetnames
        print('Passed',engine.dialect.name,'API, DB, engineering, workbook, upload, validation and 100 dual-output predictions + SHAP.')


if __name__=='__main__':
    with TemporaryDirectory() as directory:
        os.environ['DATABASE_URL']=os.getenv('TURBINEIQ_TEST_DATABASE_URL') or 'sqlite:///'+directory.replace(chr(92),'/')+'/test.sqlite3'
        os.environ['TURBINEIQ_MIGRATE']='1'
        run()
