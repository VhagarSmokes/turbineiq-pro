from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 t=b.new_page(viewport=dict(width=1440,height=1100))
 t.on('pageerror',lambda e:print('ERROR',str(e)[:160]))
 t.on('console',lambda e:print(e.text[:120]) if e.type=='error' else None)
 t.set_default_timeout(30000)
 t.set_default_timeout(4500)
 def go(k):
    t.evaluate('k=>location.hash=k',k);t.wait_for_selector('#'+k)
 def check(id):return t.inner_text('#'+id)
 for path in [Path('offline.html').resolve().as_uri(),'http://127.0.0.1:8080']:
    print(path);t.goto(path);t.wait_for_selector('#charts article')
    t.click('#toolbox');t.fill('#query','copilot');t.press('#query','Enter')
    t.wait_for_selector('#reply')
    for btn in t.locator('#prompts button').all():
        was=check('reply');btn.click();assert check('reply')!=was;print(check('reply')[:35])
    t.fill('#question','Explain NOx in case 100');t.press('#question','Enter');assert '107.45' in check('reply')
    t.click('#reply a');assert t.input_value('#cases')=='99'
    go('lab');v=t.input_value('#f7');t.fill('#f7','130');t.get_by_text('Undo edit').click();assert t.input_value('#f7')==v
    t.fill('#f7','130');t.get_by_text('Save locally',exact=True).click()
    go('compare');t.click('#compare button');assert t.input_value('#f7')=='130'
    go('finance');t.click('.copyOutput');assert t.input_value('#finance input')=='130'
    go('thermo');v=check('tc-primary');t.click('#tc-ideal');assert v!=check('tc-primary');t.click('#tc-reset');assert v==check('tc-primary')
    go('engineering');t.fill('#rotation','0');assert '0.90' in check('flowValues')
    go('optimize');v=check('a-trades');t.fill('#a-co','0');assert check('a-trades')!=v;t.click('#a-reset')
    go('anomalies');v=check('a-z');t.select_option('#a-sensor',index=2);assert v!=check('a-z')
    go('report');v=check('a-metrics');t.select_option('#a-gas','NOX');assert v!=check('a-metrics')
    go('explorer')
    with t.expect_download() as dw:t.click('#a-template')
    t.set_input_files('#a-file',dict(name='test.csv',mimeType='text/csv',buffer=dw.value.path().read_bytes()));t.wait_for_timeout(300);print(check('a-parse')[:80])
    go('summary');print(check('summary')[:60]);t.pdf(path='../check.pdf')
    go('settings');t.locator('#settings input').first.check();assert t.evaluate('document.documentElement.dataset.theme')=='light'
    print('PASS')
 b.close()
