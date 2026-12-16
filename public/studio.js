const $=id=>document.getElementById(id)
const fmt=v=>v.toFixed(2), signed=v=>(v>0?'+':'')+fmt(v)
const gases=['CO','NOX'], short=k=>k==='CO'?'CO':'NOx'
const color=k=>k==='CO'?'var(--orange)':'var(--blue)'
const names=['Ambient temperature','Atmospheric pressure','Relative humidity','Air filter pressure drop','Exhaust pressure','Turbine inlet temperature','Turbine outlet temperature','Electricity output','Compressor discharge pressure','Turbine temperature drop']
const units=['°C','mbar','%','mbar','mbar','°C','°C','MWh','mbar','K']
const icons={
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2M12 17h.01',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',arrow:'M4 12h16m-7-7 7 7-7 7',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
 pulse:'M2 12h5l3-9 4 18 3-9h5'
}
const icon=k=>'<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+icons[k]+'"/></svg>'
$('rotor').innerHTML=Array.from({length:10},(_,i)=>'<path fill="#ff904f" transform="rotate('+i*36+')" d="M0-5Q9-11 4-19L-3-19Q3-11-3-5Z"/>').join('')+'<circle r="3" fill="#ff904f"/>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
let d,idx=57
function predict(k,x){
 return d[k].trees.reduce((sum,n)=>{
 while(n.children){
 const id=Math.fround(x[d.features.indexOf(n.split)])<Math.fround(n.split_condition)?n.yes:n.no
 n=n.children.find(c=>c.nodeid===id)
 }
 return sum+n.leaf
 },0)
}
function navigate(){
 const tab=Object.keys(routes).includes(location.hash.slice(1))?location.hash.slice(1):'overview'
 document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!==tab)
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+tab))
 renderRoute(tab); window.scrollTo(0,0)
}
function init(data){
 d=data
 $('cases').innerHTML=d.samples.map((_,i)=>'<option value="'+i+'">Case '+(i+1)+' of 100'+(study.anomalies[i].flags.some(Boolean)?' • Flagged':'')+'</option>').join('')
 $('fields').innerHTML=[7,5,6,0,1,2,3,4,8].map(i=>{
 const [min,max]=d.bounds[i]
 return '<div class="field"><div class="line"><label for="f'+i+'">'+names[i]+' <small>('+units[i]+')</small></label><input id="f'+i+'" type="number" step="any" oninput="syncField('+i+',false)"></div><input aria-label="Adjust '+names[i]+'" type="range" min="'+min+'" max="'+max+'" step="any" id="r'+i+'" oninput="syncField('+i+',true)"><div class="line"><small>'+min+'</small><small>'+max+'</small></div></div>'
 }).join('')
 $('save').hidden=!(['localhost','127.0.0.1'].includes(location.hostname)&&location.port==='8000')
 pick(57);report();bands();flow();initThermo();initAnalysis();initPlus()
 $('pending').hidden=true
 window.addEventListener('hashchange',navigate)
 navigate()
}
const gasTitle=k=>'<div class="row"><span class="code '+(k==='CO'?'':'blue')+'">'+short(k)+'</span><h3>'+(k==='CO'?'Carbon monoxide':'Nitrogen oxides')+'</h3></div>'
const tile=(a,b)=>'<div class="tile"><small>'+a+'</small><b>'+b+'</b></div>'
const bar=(label,val,width,c)=>'<div class="effect" style="--accent:'+c+'"><div class="line"><span>'+label+'</span><span>'+val+'</span></div><div class="track"><div style="width:'+width+'%"></div></div></div>'
function plot(k){
 const m=d[k],lo=k==='CO'?0:Math.floor(Math.min(...m.pred,...m.actual)/10)*10
 const hi=Math.ceil(Math.max(...m.pred,...m.actual)/(k==='CO'?2:10))*(k==='CO'?2:10)
 const x=i=>34+488*i/99,y=v=>120-110*(v-lo)/(hi-lo)
 const path=a=>a.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ')
 const actual=path(m.actual),pred=path(m.pred)
 const grid=[0,.5,1].map(f=>'<path d="M34 '+(120-f*110)+'h488" stroke="#2b3747" stroke-dasharray="3 4"/><text x="0" y="'+(124-f*110)+'">'+(lo+(hi-lo)*f)+'</text>').join('')
 const ticks=[0,24,49,74,99].map(i=>'<text text-anchor="middle" x="'+x(i)+'" y="141">'+(i+1)+'</text>').join('')
 const diff=m.pred[idx]-m.actual[idx]
 return '<article style="--accent:'+color(k)+'"><div class="line">'+gasTitle(k)+'<span class="unit">mg/m³</span></div>'+
 '<div class="figures"><div><small>Predicted</small><b>'+fmt(m.pred[idx])+'</b></div><div><small>Measured</small><b>'+fmt(m.actual[idx])+'</b></div><span class="delta">'+fmt(Math.abs(diff))+(diff>0?' above':diff<0?' below':' equal')+'</span></div>'+
 '<svg class="chart" role="img" aria-label="'+short(k)+' estimates and measurements across 100 selected cases" viewBox="0 0 538 150" onclick="selectPoint(event)" onpointermove="hover(event)" onpointerleave="this.nextElementSibling.textContent=axisLabel">'+
 '<defs><linearGradient id="fade'+k+'" x2="0" y2="1"><stop stop-color="'+color(k)+'" stop-opacity=".24"/><stop offset="1" stop-color="'+color(k)+'" stop-opacity="0"/></linearGradient></defs>'+
 grid+ticks+'<path d="'+pred+'L522 120H34Z" fill="url(#fade'+k+')"/><path d="'+actual+'" stroke="#c6d1e0" stroke-width="1.6" stroke-dasharray="5 4" fill="none"/><path d="'+pred+'" stroke="'+color(k)+'" stroke-width="2.1" fill="none" stroke-linejoin="round"/>'+
 '<path d="M'+x(idx)+' 3V123" stroke="#99aabb" stroke-dasharray="3 3"/>'+['actual','pred'].map((a,j)=>'<circle cx="'+x(idx)+'" cy="'+y(m[a][idx])+'" r="4.7" fill="'+(j?color(k):'#edf3ff')+'" stroke="#121a25" stroke-width="2"/>').join('')+'</svg><small class="axis" data-gas="'+k+'">'+axisLabel+'</small></article>'
}
const axisLabel='Case number  ·  Selected 2015 records'
function point(e){let box=e.currentTarget.getBoundingClientRect();return Math.max(0,Math.min(99,Math.round(((e.clientX-box.left)*538/box.width-34)*99/488)))}
function selectPoint(e){pick(point(e))}
function hover(e){const i=point(e),label=e.currentTarget.nextElementSibling,m=d[label.dataset.gas];label.textContent='Case '+(i+1)+'  ·  Predicted '+fmt(m.pred[i])+'  ·  Measured '+fmt(m.actual[i])}
function pick(i){
 idx=(i+100)%100
 $('cases').value=idx
 $('charts').innerHTML=gases.map(plot).join('')
 $('recap').innerHTML=icon('pulse')+'<span><b>Case '+(idx+1)+'</b> &nbsp; '+gases.map(k=>{let v=d[k].pred[idx]-d[k].actual[idx];return short(k)+' was '+fmt(Math.abs(v))+' mg/m³ '+(v>0?'above':'below')+' its measurement'}).join('. ')+'. <a class="back" href="#engineering">Explore the physics →</a></span>'
 const flags=study.anomalies[idx].flags.filter(Boolean).length
 $('flag').textContent=flags+' of 3 detectors flagged this case'
 $('flag').className=flags?'warn':''
 $('readings').innerHTML=d.samples[idx].slice(0,9).map((v,j)=>tile(names[j],v+' '+units[j])).join('')
 $('why').innerHTML=gases.map(k=>{
 const m=d[k],a=m.effects[idx].map((v,j)=>[names[j],v]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 return '<article>'+gasTitle(k)+'<p>Baseline '+fmt(m.base)+' → estimate '+fmt(m.pred[idx])+' mg/m³</p>'+a.slice(0,3).map(([name,v])=>bar(name,signed(v),100*Math.abs(v/a[0][1]),v>0?'var(--orange)':'var(--blue)')).join('')+'<p>Other inputs combined &nbsp; '+signed(a.slice(3).reduce((s,p)=>s+p[1],0))+' mg/m³</p></article>'
 }).join('')
 resetLab();previous=null;$('savedMsg').textContent='';window.refreshAnalysis?.()
}
function resetLab(){rememberEdit();$('savedMsg').textContent=''
 $('scenarioIntro').textContent='Start with case '+(idx+1)+'. Try changing electricity output first. The other eight readings stay fixed.'
 d.samples[idx].slice(0,9).forEach((v,i)=>{$('f'+i).value=v;$('r'+i).value=v})
 update()
}
function syncField(i,slider){if(!editing){previous=lastGood;editing=true}$('savedMsg').textContent=''
 if(slider){const r=$('r'+i);$('f'+i).value=Math.max(+r.min,Math.min(+r.max,+r.valueAsNumber.toFixed(4)))}
 else $('r'+i).value=$('f'+i).value
 update()
}
const values=()=>Array.from({length:9},(_,i)=>$('f'+i).valueAsNumber)
function update(){
 let x=values()
 $('receipt').textContent=''
 if(valid(x))lastGood=x.slice()
 const ok=x.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)
 $('csv').disabled=$('save').disabled=!ok
 if(!ok){$('results').textContent='Complete all nine readings using finite values below one million.';$('money').textContent=$('notice').textContent='';return}
 x.push(x[5]-x[6])
 const outside=x.some((v,i)=>v<d.bounds[i][0]||v>d.bounds[i][1])
 $('results').innerHTML=gases.map(k=>{
 let v=predict(k,x)
 return '<div class="line"><div>'+short(k)+' · mg/m³<br><small>Original '+fmt(d[k].pred[idx])+'</small></div><div style="text-align:right"><b>'+fmt(v)+'</b><small>'+signed(v-d[k].pred[idx])+' change</small></div></div>'
 }).join('')
 $('notice').className=outside?'warn':''
 $('notice').textContent='Temperature drop '+fmt(x[9])+' K. '+(outside?'Outside training range. Treat this estimate as unreliable.':'Each reading is within its training range. The combination may still be unrealistic.')
 const price=$('price').valueAsNumber,cost=$('cost').valueAsNumber,rs=v=>'₹'+Math.round(v*x[7]*1000).toLocaleString('en-IN')
 $('money').innerHTML=price>=0&&price<=10000&&cost>=0&&cost<=10000&&x[7]>=0?'<div class="line"><span>Revenue</span>'+rs(price)+'</div><div class="line"><span>Variable cost</span>'+rs(cost)+'</div>Contribution margin<b class="total">'+rs(price-cost)+'</b>':'Use rates between ₹0 and ₹10,000 per kWh and nonnegative output.'
}
function downloadCSV(){
 const x=values();x.push(x[5]-x[6])
 const content=['case',...d.features,'CO_pred_mg_m3','NOX_pred_mg_m3'].join(',')+'\n'+[idx+1,...x,...gases.map(k=>predict(k,x))].join(',')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv'}));a.download='TurbineIQ-case-'+(idx+1)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function saveRun(){
 try{let res=await fetch('/predict',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values())})
 if(!res.ok)throw Error()
 $('receipt').textContent='Saved run '+(await res.json()).id
 }catch{$('receipt').textContent='Check the local API and database connection.'}
}
function report(){
 $('stats').innerHTML=tile('Training records',d.train.toLocaleString('en-US'))+tile('Test records',d.test.toLocaleString('en-US'))+tile('Unusual test records',d.flags)
 $('comparison').innerHTML=gases.map(k=>{
 const a=d[k].metrics[0],b=d[k].baseline[0],max=Math.max(a,b)
 return '<div>'+gasTitle(k)+'<p>Average absolute error · mg/m³</p>'+bar('XGBoost',fmt(a),100*a/max,color(k))+bar('Linear regression',fmt(b),100*b/max,'#b9c5d4')+'</div>'
 }).join('')
 $('scores').innerHTML='<tr><th>Gas / model</th><th>MAE</th><th>RMSE</th><th>R²</th></tr>'+gases.map(k=>['metrics','baseline'].map((m,j)=>'<tr><td>'+short(k)+' / '+(j?'Linear':'XGB')+'</td>'+d[k][m].map(v=>'<td>'+v.toFixed(3)+'</td>').join('')+'</tr>').join('')).join('')
 $('corr').innerHTML='<tr><th>Sensor or derived value</th><th>CO</th><th>NOx</th></tr>'+d.features.map((k,i)=>'<tr><td>'+names[i]+'</td><td>'+d.corr.CO[k]+'</td><td>'+d.corr.NOX[k]+'</td></tr>').join('')
}
function bands(){
 const k=$('gas').value,labels=['≤ 1,030','> 1,030 to 1,050','> 1,050 to 1,070','> 1,070 to 1,090','> 1,090'],max=Math.max(...d.bands.map(b=>b[k]))
 $('bins').innerHTML=d.bands.map((b,i)=>bar(labels[i]+' °C <small>('+b.n+' readings)</small>',fmt(b[k]),100*b[k]/max,color(k))).join('')
 $('insight').textContent=k==='CO'?'CO averaged 12.67 mg/m³ in the coolest group and 1.88 in the hottest. The coolest group contained only 85 records.':'NOx was lower on average in the hotter inlet groups. That may seem surprising given the role of hot flames in forming thermal NOx.'
}
function flow(){
 const q=+$('rotation').value,theta=9*q,side=[],end=[]
 for(let i=0;i<=300;i++){
   const f=i/300,angle=theta*f,dy=-43*Math.cos(angle),dx=43*Math.sin(angle)
   side.push((i?'L':'M')+(45+391*f+dx*.3)+' '+(99+dy))
   end.push((i?'L':'M')+(575+dx)+' '+(99+dy))
   if(i===300){
    $('sideDot').setAttribute('cx',436+dx*.3);$('sideDot').setAttribute('cy',99+dy)
    $('endDot').setAttribute('cx',575+dx);$('endDot').setAttribute('cy',99+dy)
   }
 }
 $('pathSide').setAttribute('d',side.join(' '))
 $('pathEnd').setAttribute('d',end.join(' '))
 $('flowValues').innerHTML=tile('Speed ratio',fmt(q))+tile('Turns',fmt(theta/(2*Math.PI)))+tile('Distance travelled',fmt(.9*Math.hypot(1,q))+' m')
 $('flowNote').textContent=q===0?'The air moves straight through the chamber. The dot in the end view stays in one place.':'The air follows a longer path, but takes the same time to reach the outlet. Real recirculation can change that timing, which matters for both mixing and emissions.'
}
