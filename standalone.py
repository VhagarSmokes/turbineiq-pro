from pathlib import Path
import re,base64
p=Path(__file__).resolve().parent/'public'
def read(f):return (p/f).read_text(encoding='utf8')
def uri(f,mime):return 'data:'+mime+';base64,'+base64.b64encode((p/f).read_bytes()).decode()
s=read('index.html')
s=re.sub(r'<link rel="stylesheet" href="(.*?)">',lambda m:'<style>'+read(m[1])+'</style>',s)
s=s.replace('assets/inter.woff2',uri('assets/inter.woff2','font/woff2')).replace('assets/turbine.webp',uri('assets/turbine.webp','image/webp'))
def inline(m):
 js=read(m[1])
 if m[1]=='boot.js':js='study='+read('study.json')+';init('+read('model.json')+')'
 if m[1]=='plus.js':
    import json
    js=js.replace("Array.from({length:6},(_,i)=>'assets/stage'+i+'.webp')",json.dumps([uri('assets/stage%d.webp'%i,'image/webp') for i in range(6)]))
 return '<script>'+js.replace('</script','<\\/script')+'</script>'
s=re.sub(r'<script src="(.*?)"></script>',inline,s)
(p.parent/'offline.html').write_text(s+'<!-- '+read('NOTICE.txt')+'\n'+''.join(f.read_text() for f in sorted((p/'assets').glob('*LICENSE*')))+' -->',encoding='utf8')
