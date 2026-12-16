from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
from PIL import Image,ImageChops
import io
with sync_playwright() as p:
 opts={} if not os.getenv('TIQ_BROWSER') else dict(executable_path=os.environ['TIQ_BROWSER'],args=['--single-process','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 b=p.chromium.launch(**opts)
 t=b.new_page(viewport=dict(width=800,height=780))
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(60000)
 t.goto(Path('offline.html').resolve().as_uri()+'#twin')
 t.wait_for_selector('#tw-canvas')
 def frame():
    t.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    return Image.open(io.BytesIO(t.locator('#tw-canvas').screenshot())).convert('RGB')
 def change(label,prev):
    current=frame()
    diff=ImageChops.difference(current,prev).getbbox()
    print(label,diff,flush=True)
    assert diff
    return current
 img=frame()
 Path('../evidence').mkdir(exist_ok=True)
 img.save(Path('../evidence/rotor.png'))
 for s in ['cut','split','heat','reset']:
    t.click('#tw-'+s)
    img=change(s,img)
 for i in range(6):
    t.click('#tw-part'+str(i))
    assert 'COMPONENT 0'+str(i+1) in t.inner_text('#tw-detail')
 print('6 selections OK',flush=True)
 t.click('#tw-reset')
 img=frame()
 box=t.locator('#tw-canvas').bounding_box()
 x,y=box['x']+box['width']/2,box['y']+box['height']/2
 t.mouse.move(x,y);t.mouse.down();t.mouse.move(x+55,y+22);t.mouse.up()
 img=change('drag',img)
 t.mouse.wheel(0,-150)
 img=change('zoom',img)
 t.click('#tw-full')
 t.wait_for_function("document.fullscreenElement || document.querySelector('.tw-max')")
 t.click('#tw-full')
 t.wait_for_function("!document.fullscreenElement && !document.querySelector('.tw-max')")
 print('fullscreen OK',flush=True)
 t.click('#tw-play')
 t.wait_for_timeout(600)
 t.click('#tw-play')
 img=change('play',img)
 assert not ImageChops.difference(img,frame()).getbbox()
 print('pause stable',errors,flush=True)
 assert not errors
 b.close()
