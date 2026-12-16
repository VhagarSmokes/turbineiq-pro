"""From the unzipped project root, exercise offline and HTTP delivery without a running server."""
import os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def exercise(page, url, width):
    errors = []
    page.on("pageerror",lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.set_viewport_size({"width":width,"height":910})
    page.goto(url)
    page.wait_for_selector('#charts article')
    assert '10.66' in page.inner_text('#recap')
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    page.select_option('#cases','99')
    assert '107.45' in page.inner_text('#charts')
    page.click('nav a[href="#lab"]')
    v = page.input_value('#f7')
    page.fill('#f7','130')
    assert '1,95,000' in page.inner_text('#money')
    page.click('button:has-text("Undo edit")')
    assert page.input_value('#f7') == v
    page.click('a[href="#compare"]')
    page.wait_for_selector('#compare')
    page.click('#compare .back')
    page.wait_for_selector('#lab')
    page.click('#lab .back[href="#overview"]')
    page.select_option('#cases','57')
    page.keyboard.press('Control+k')
    page.fill('#query','copilot')
    page.press('#query','Enter')
    page.fill('#question','NOx case 100')
    page.click('#askForm button')
    assert '107.45' in page.inner_text('#reply p')
    page.fill('#question','Any flag in case 100?')
    page.click('#askForm button')
    assert 'Case 100' in page.inner_text('#reply p')
    page.click('#reply a')
    page.wait_for_selector('#anomalies')
    assert 'Case 100' in page.inner_text('#a-diagnostics')
    page.click('#crumbs a')
    assert page.input_value('#cases') == '99'
    page.click('.actions button[data-icon=export]')
    page.wait_for_selector('#summary')
    assert '107.45' in page.inner_text('#summary')
    page.click('.brand')
    page.wait_for_selector('#overview')
    page.click('.atlasLink')
    page.wait_for_selector('#parts')
    page.click('#crumbs button')
    page.keyboard.press('Escape')
    assert not page.is_visible('#toolsMenu')
    page.click('nav a[href="#twin"]')
    page.wait_for_selector('#tw-detail')
    page.click('nav a[href="#overview"]')
    page.wait_for_selector('#overview')
    assert not errors, errors
    print('PASS',url,width,'case, scenario, undo, Copilot, linked anomaly, report and navigation',flush=True)

with sync_playwright() as p:
    opts = {} if not os.getenv('TIQ_BROWSER') else dict(executable_path=os.environ['TIQ_BROWSER'],args=['--single-process','--disable-gpu','--no-zygote','--no-sandbox'])
    browser = p.chromium.launch(**opts)
    server = subprocess.Popen([sys.executable,'preview.py','--no-browser'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        address = server.stdout.readline().split()[-1]
        for target,width in [(Path('offline.html').resolve().as_uri(),375),(address,1440)]:
            exercise(browser.new_page(),target,width)
    finally:
        server.terminate()
        server.wait()
        browser.close()
