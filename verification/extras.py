from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 opts={} if not os.getenv('TIQ_BROWSER') else dict(executable_path=os.environ['TIQ_BROWSER'],args=['--single-process','--no-zygote','--disable-gpu','--no-sandbox'])
 b=p.chromium.launch(**opts)
 t=b.new_page(viewport=dict(width=390,height=850))
 t.set_default_timeout(12000)
 t.add_init_script("""const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type,...args) { return type==="webgl2" ? null : original.call(this,type,...args) }""")
 t.goto(Path('offline.html').resolve().as_uri())
 t.wait_for_selector('#charts article')
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.click('button[aria-label="Quick guide"]')
 t.click('#guide button[aria-label=Close]')
 assert not t.is_visible('#guide')
 t.click('#toolbox');t.fill('#query','bogus');assert 'No matching' in t.inner_text('#toolLinks')
 t.click('#toolsMenu button');assert not t.is_visible('#toolsMenu')
 def go(k):
  t.evaluate("k=>location.hash=k",k)
  t.wait_for_selector('#'+k)
 for k,selector in [('overview','.stageLink'),('parts','.atlas a')]:
  for i in range(6):
   go(k)
   el=t.locator(selector).nth(i)
   dest=el.get_attribute('href')
   el.click();t.wait_for_selector(dest+' h1')
 print('12 stage destinations verified')
 for k in t.evaluate('Object.keys(routes)'):
  go(k)
  assert t.evaluate("document.documentElement.scrollWidth")<=390,k
  for node in t.locator('#'+k+' summary').all():
   node.click()
   assert node.evaluate("n=>n.parentElement.open && n.parentElement.innerText.length>n.innerText.length"),k
   node.click()
  if k=='twin':
   t.wait_for_selector('.tw-still');assert not t.is_visible('#tw-tools')
   t.click('#tw-part0');assert 'COMPONENT 01' in t.inner_text('#tw-detail')
 print('All details and WebGL fallback checked')
 go('lab');t.fill('#cost','4');t.fill('#price','-1');assert 'Use rates' in t.inner_text('#money')
 t.fill('#price','0');assert '₹0' in t.inner_text('#money')
 t.fill('#f7','123');t.click('button:has-text("Save locally")')
 t.reload();go('compare');assert '123.00' in t.inner_text('#compare')
 go('settings')
 for x in t.locator('#settings input').all():x.check()
 t.reload();go('lab')
 assert t.locator('.advanced').first.is_visible() and t.evaluate('document.documentElement.dataset.theme')=='light'
 go('overview')
 for i in range(100):
  t.select_option('#cases',str(i))
  assert t.evaluate("document.querySelector('#flag').innerText.startsWith(study.anomalies[idx].flags.filter(Boolean).length+' of 3')")
 print('Persistence and 100 detector labels OK')
 assert not errors,errors
 b.close()
