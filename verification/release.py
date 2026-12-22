"""Run from project root. Requires Playwright Chromium and PyMuPDF."""
import csv,io,os,sys,subprocess,tempfile,urllib.request,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz
out=Path(os.getenv("TIQ_OUTPUT","../evidence"))
out.mkdir(exist_ok=True)
def check(page,link,width,api=False):
 t=page
 t.set_default_timeout(10000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_viewport_size(dict(width=width,height=960))
 t.goto(link)
 t.wait_for_selector('#charts article')
 t.evaluate('document.fonts.ready')
 L=t.locator
 click=t.click
 txt=t.inner_text
 def go(k):
  click('#toolbox')
  click('#toolLinks a[href="#'+k+'"]')
  t.wait_for_selector('#'+k)
  assert t.evaluate('document.documentElement.scrollWidth')<=width,(k,width)
 def download(sel):
  with t.expect_download() as dw:click(sel)
  return dw.value.path().read_bytes()
 def table(sel):
  rows=list(csv.reader(io.StringIO(download(sel).decode())))
  assert len({len(x) for x in rows})==1
  return rows
 def snap(n):
  if link.startswith('file'):t.screenshot(path=out/f'{n}-{width}.png')
 print('CHECK',link,width,flush=True)
 assert '10.66' in txt('#recap')
 if api:
  import openpyxl
  go('lab');click('#save');t.wait_for_function("document.querySelector('#receipt').textContent.includes('Saved run')")
  click('#historyOpen');t.fill('.runLine input','Heat study');click('.runLine button:text("Rename")')
  t.wait_for_function("document.querySelector('.runLine input')?.defaultValue==='' && document.querySelectorAll('.runLine button')[1]?.disabled===false")
  click('#historyPanel button:text("Close")');click('#historyOpen')
  t.wait_for_function("document.querySelector('.runLine input')?.value==='Heat study'")
  click('.runLine button:text("Load")');assert 'Loaded run' in txt('#receipt')
  t.on('dialog',lambda alert:alert.accept())
  click('#historyOpen');click('.runLine button:text("Delete")');t.wait_for_function("document.querySelector('#runStatus').textContent.includes('No runs')")
  click('#historyPanel button:text("Close")')
  go('summary');book=openpyxl.load_workbook(io.BytesIO(download('button:has-text("Excel workbook")')))
  assert abs(book['Scenario']['B2'].value-4.52)<.01 and len(book.worksheets)==5
  print('Excel+API save PASS');return
 snap('Overview')
 click('[aria-label="Next case"]');assert t.input_value('#cases')=='58'
 click('[aria-label="Previous case"]');assert t.input_value('#cases')=='57'
 t.select_option('#cases','99');assert '107.45' in txt('#charts')
 L('.chart').first.hover();assert 'Predicted' in txt('.axis')
 L('.chart').first.click();assert t.input_value('#cases')!='99'
 click('.lead .quiet');click('#guide .primary');assert t.input_value('#cases')=='57'
 assert t.evaluate("d.samples.every((s,i)=>gases.every(k=>Math.abs(predict(k,s)-d[k].pred[i])<.001))")
 for h in L('#overview summary').all():h.click();assert h.evaluate("s=>s.parentElement.open")
 go('parts');assert t.evaluate("[...document.querySelectorAll('#parts img')].every(s=>s.naturalWidth>0)")
 go('lab')
 assert L('#save').is_hidden()
 v=t.input_value('#f7');t.fill('#f7','130');t.focus('#f0');click('button:has-text("Undo edit")');assert t.input_value('#f7')==v
 for i in range(9):
  r='#r'+str(i);f='#f'+str(i)
  t.fill(r,t.get_attribute(r,'max'));assert abs(float(t.input_value(f))-float(t.input_value(r)))<.0001
 click('#lab [data-icon=reset]')
 t.fill('#f0','-70');assert 'Outside training' in txt('#notice')
 t.fill('#f0','');assert L('#csv').is_disabled()
 go('summary');assert 'Complete all nine' in txt('#summary') and 'NaN' not in txt('#summary')
 go('lab');click('#lab [data-icon=reset]');t.fill('#f7','130')
 t.fill('#price','5');t.fill('#cost','3');assert '2,60,000' in txt('#money')
 assert float(table('#csv')[1][8])==130
 click('button:has-text("Save locally")');t.fill('#f7','140');go('compare');click('#compare button');assert t.input_value('#f7')=='130'
 print('Cases, scenario, save, load, undo and invalid states OK',flush=True)
 go('finance');f=L('#finance input');f.nth(1).fill('');f.nth(2).fill('11')
 assert f.nth(1).input_value()=='' and L('.profit').count()==0
 click('#finance .line button');assert '159.07' in txt('.profit')
 click('.copyOutput');assert f.first.input_value()=='130'
 for j,num in enumerate([120,6,11,280,.6,4000000,7600,50,5]):
  old=txt('.financeCards');f.nth(j).fill(str(num));assert txt('.financeCards')!=old,j
 click('#finance .line button')
 go('thermo');assert '262.8' in txt('#tc-primary')
 for k,val in zip(['rp','t1','t3','eta_c','eta_t'],['11','305','1450','87','90']):
  t.fill('#tc-slider-'+k,val);assert t.input_value('#tc-'+k)==val
 t.fill('#tc-rp','0');assert L('#tc-more').is_hidden()
 click('#tc-reset');click('#tc-ideal');assert '48.2' in txt('#tc-primary')
 click('#tc-reset');snap('Thermodynamics')
 go('engineering');t.select_option('#gas','NOX');assert '98.42' in txt('#bins')
 t.fill('#rotation','0');assert '0.90' in txt('#flowValues')
 t.fill('#rotation','2');assert '2.01' in txt('#flowValues')
 for k,val in zip(['afr','speed','peak','spread'],['17.16','45','1800','55']):
  before=t.evaluate("document.querySelector('#tc-canvas').toDataURL().slice(0,8000)")+txt('#tc-mix')
  t.fill('#tc-'+k,val)
  assert before!=t.evaluate("document.querySelector('#tc-canvas').toDataURL().slice(0,8000)")+txt('#tc-mix')
 assert '20.0 ms' in txt('#tc-mix') and '160 kW' in txt('#tc-mix')
 click('#tc-clear');assert '30.0 ms' in txt('#tc-mix')
 print('Finance and engineering OK',flush=True)
 go('anomalies')
 for k in ['any','3','0','all']:
  t.select_option('#a-filter',k)
  count=L('.a-heat button:visible').count()
  rows=table('#a-outliers')[1:]
  assert len(rows)==count and count>0
  assert all(k=='all' or (row[5:8].count('true')>0 if k=='any' else row[5:8].count('true')==int(k)) for row in rows)
 click('.a-heat button[data-index="99"]');assert 'Case 100' in txt('#a-diagnostics')
 t.select_option('#a-sensor','2');assert 'Relative humidity' in txt('#a-z')
 L('#a-diagnostics table button').first.click()
 click('#a-diagnostics [data-a=overview]');assert t.input_value('#cases')=='99'
 go('optimize');assert '6 of 50' in txt('#a-trades')
 for name,val in [('yield','145'),('co','5'),('no','70'),('rate','-1')]:
  before=txt('#a-trades');t.fill('#a-'+name,val);assert txt('#a-trades')!=before,name
  click('#a-reset')
 for key in ['safe','guard']:
  if key=='guard':t.fill('#a-no','75')
  before=txt('#a-trades');click('#a-'+key);assert txt('#a-trades')!=before,key
  click('#a-reset')
 t.fill('#a-co','0');assert 'No recorded' in txt('#a-trades');click('#a-reset')
 t.select_option('#a-choice',index=2)
 L('#a-trades table button').last.click()
 expected=int(t.input_value('#a-choice'))
 click('#a-trades [data-a=overview]');assert int(t.input_value('#cases'))==expected
 go('report');t.select_option('#a-gas','NOX');assert '6.088' in txt('#a-metrics')
 assert len(table('#a-download'))==25
 go('explorer');click('#a-next');assert '11' in txt('#a-index');click('#a-prev')
 t.select_option('#a-range',index=1);assert all(row[-1]=='true' for row in table('#a-export')[1:])
 t.fill('#a-search','unmatched');assert L('#a-export').is_disabled()
 for data,msg in [(b'invalid','Check the nine'),(download('#a-template'),'4 rows scored')]:
  t.set_input_files('#a-file',dict(name='read.csv',mimeType='text/csv',buffer=data))
  t.wait_for_function("msg=>document.getElementById('a-parse').innerText.includes(msg)",arg=msg)
 assert len(table('#a-export'))==5
 t.select_option('#a-source',index=0);assert len(table('#a-export'))==101
 print('Filters, model comparison, Pareto, CSV OK',flush=True)
 t.keyboard.press('Control+k');t.fill('#query','copilot');t.press('#query','Enter')
 t.wait_for_selector('#prompts')
 for button,word in zip(L('#prompts button').all(),['SHAP','MWh','Isolation','Net work','Revenue','linear']):
  button.click();assert word in txt('#reply p'),word
 for q,expected in [('case 0','1 to 100'),('xyz','couldn’t'),('NOx case 100','107.45')]:
  t.fill('#question',q);t.press('#question','Enter');assert expected in txt('#reply p')
 click('#reply a');assert t.input_value('#cases')=='99'
 go('settings')
 for el in L('#settings input').all():el.check()
 go('lab');assert L('.advanced').first.is_visible()
 t.reload();t.wait_for_selector('#f7')
 assert t.evaluate('document.documentElement.dataset.theme')=='light'
 go('settings')
 for el in L('#settings input').all():el.uncheck()
 go('summary')
 assert '4.52' in txt('#summary') and len(table('#summary .saveBar button:last-child'))==2
 t.evaluate("window.print=()=>window.didPrint=true")
 click('#summary .primary');assert t.evaluate('window.didPrint')
 pdf=t.pdf(format='A4',print_background=True)
 doc=fitz.open(stream=pdf,filetype='pdf');words=' '.join(p.get_text() for p in doc)
 assert all(x in words for x in ['4.52','81.07','Independent calculations','NOx']) and 'NaN' not in words
 (out/'Sample.pdf').write_bytes(pdf)
 assert not errors,errors
 print('PASS',width,len(doc),'PDF pages',flush=True)
with sync_playwright() as p:
 opts={} if not os.getenv('TIQ_BROWSER') else dict(executable_path=os.environ['TIQ_BROWSER'],args=['--single-process','--disable-gpu','--no-zygote','--no-sandbox'])
 b=p.chromium.launch(**opts)
 with tempfile.TemporaryDirectory() as tmp:
  server=subprocess.Popen([sys.executable,'preview.py','--no-browser'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  try:
   url=server.stdout.readline().split()[-1]
   for link,w in [(Path('offline.html').resolve().as_uri(),1440),(url,375),(url,1440),(Path('offline.html').resolve().as_uri(),375)]:
    page=b.new_page(viewport={'width':w,'height':960})
    check(page,link,w)
    pass
  finally:server.terminate();server.wait()
  api=subprocess.Popen([sys.executable,'-m','uvicorn','app:app','--port','8000'],env={**os.environ,'DATABASE_URL':'sqlite:///'+tmp+'/audit.sqlite3'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  try:
   for _ in range(80):
    try:
     if urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=.5).status==200:break
    except OSError:time.sleep(.2)
   check(b.new_page(),'http://127.0.0.1:8000',1440,True)
  finally:api.terminate();api.wait()
 b.close()
