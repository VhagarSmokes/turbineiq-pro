"""Directly exercise plotted SVG points, table links, range selectors and Copilot guidance."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 opts={} if not os.getenv('TIQ_BROWSER') else dict(executable_path=os.environ['TIQ_BROWSER'],args=['--single-process','--no-zygote','--disable-gpu','--no-sandbox'])
 b=p.chromium.launch(**opts)
 t=b.new_page(viewport=dict(width=1440,height=960))
 t.set_default_timeout(8000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('offline.html').resolve().as_uri())
 t.wait_for_selector('#charts article')
 def go(k):
  t.evaluate("k=>location.hash=k",k)
  t.wait_for_selector('#'+k)
 go('optimize')
 t.select_option('#a-choice',index=2)
 assert t.inner_text('#a-trades [data-a=overview]').endswith(str(int(t.input_value('#a-choice'))+1))
 point=t.locator('#a-trades circle.a-point').last
 v=point.get_attribute('data-index')
 point.click()
 assert t.input_value('#a-choice')==v
 go('anomalies')
 t.locator('#anomalies circle.a-point').last.click()
 assert 'Case 100' in t.inner_text('#a-diagnostics')
 sensor=t.locator('#a-diagnostics table button').first
 v=sensor.get_attribute('data-index');sensor.click()
 assert t.input_value('#a-sensor')==v
 go('explorer')
 t.select_option('#a-range',index=2)
 assert 'Inside' in t.inner_text('#a-list') and 'Outside' not in t.inner_text('#a-list')
 t.select_option('#a-range',index=0)
 t.fill('#a-search','116.27')
 assert '116.27' in t.inner_text('#a-list')
 row=t.locator('#a-list button').first
 v=row.get_attribute('data-index');row.click()
 t.wait_for_selector('#overview')
 assert t.input_value('#cases')==v
 go('copilot')
 for q,expected in [('Pareto','frontier'),('swirl','gas paths'),('annual margin case 57','separate assumptions'),('What is CO in case 100?','13.07')]:
  t.fill('#question',q);t.press('#question','Enter')
  assert expected in t.inner_text('#reply p'),t.inner_text('#reply p')
 assert not errors,errors
 print('Plotted selection, sensor shortcuts, data lookup and Copilot branches passed')
 b.close()
