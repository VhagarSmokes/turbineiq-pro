// Local reports use exported experiment data, never values interpolated from uploaded text.
;(() => {
'use strict'
const el=id=>document.getElementById(id)
let cases, winners, imported=[], currentPage=0, active=false
const n=(x,p=2)=>Number.isFinite(x)?x.toFixed(p):'–'
const sign=x=>(x>0?'+':'')+n(x)
const unitMoney=x=>'₹'+Math.round(x).toLocaleString('en-IN')
const html=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const asRows=(heads,items,css='')=>'<div class="a-scroller" tabindex="0"><table class="'+css+'"><thead><tr>'+heads.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+items.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const on=(id,event,fn)=>el(id).addEventListener(event,fn)
const button=(txt,action,i)=>'<button data-a="'+action+'" data-index="'+i+'">'+txt+'</button>'
const screen=(id,k,title,desc,body)=>{
 const s=el(id)
 s.classList.add('a-page')
 s.innerHTML='<div class="pageTitle"><div class="kicker">'+k+'</div><h1>'+title+'</h1><p>'+desc+'</p></div>'+body
}
const detectors=['Isolation Forest','Local Outlier Factor','One-Class SVM']
const dot=(color,text)=>'<span class="a-key"><i style="background:var(--'+color+')"></i>'+text+'</span>'
function csv(filename,data){
 const raw=data.map(row=>row.map(v=>String(v??'')).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([raw],{type:'text/csv;charset=utf-8'}))
 a.download='TurbineIQ-'+filename+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function chart(points,xLabel,yLabel,{trace=false,padZero=false,hline=null,base=null}={}){
 if(!points.length)return ''
 const ys=points.map(p=>p.y)
 if(hline!==null)ys.push(hline)
 if(base!==null)ys.push(base)
 if(padZero)ys.push(0)
 const xs=points.map(p=>p.x)
 const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys)
 const x=a=>55+(xmax===xmin?235:(a-xmin)/(xmax-xmin)*470)
 const y=b=>230-(ymax===ymin?105:(b-ymin)/(ymax-ymin)*202)
 const ax=a=>Number(a.toFixed(2))
 let s='<svg viewBox="0 0 572 297" class="a-chart" role="img" aria-label="'+html(yLabel+' versus '+xLabel)+'"><text class="a-axis" x="4" y="12">'+html(yLabel)+'</text>'
 for(let i=0;i<5;i++){
   const yy=230-i*50.5
   s+='<path d="M55 '+yy+'h470" class="a-lines"/><text text-anchor="end" x="50" y="'+(yy+4)+'">'+ax(ymin+(ymax-ymin)*i/4)+'</text>'
   s+='<text text-anchor="middle" x="'+(55+i*117.5)+'" y="256">'+ax(xmin+(xmax-xmin)*i/4)+'</text>'
 }
 if(hline!==null)s+='<path d="M55 '+y(hline)+'h470" stroke="var(--orange)" stroke-dasharray="5 5"/>'
 if(base!==null)s+='<path d="M55 '+y(base)+'h470" stroke="var(--orange)" stroke-dasharray="5 5"/>'
 if(trace)s+='<polyline stroke="var(--blue)" stroke-width="2.2" fill="none" points="'+points.map(p=>x(p.x)+','+y(p.y)).join(' ')+'"/>'
 return s+points.map(p=>'<circle '+(p.sel?'class="a-point" data-a="'+p.sel+'" data-index="'+p.i+'"':'')+' cx="'+x(p.x)+'" cy="'+y(p.y)+'" r="'+(p.focus?8:p.r||4)+'" fill="var(--'+(p.col||'blue')+')" '+(p.focus?'style="stroke:var(--ink);stroke-width:2.5"':'')+'><title>'+html(p.tip||n(p.x)+' → '+n(p.y))+'</title></circle>').join('')+'<text class="a-axis" x="290" y="286" text-anchor="middle">'+html(xLabel)+'</text></svg>'
}
const allowed=s=>s.every((v,j)=>v>=d.bounds[j][0]&&v<=d.bounds[j][1])
const reading=(x,i)=>({x,i,mwh:x[7],co:d.CO.pred[i],no:d.NOX.pred[i],out:!allowed(x),a:study.anomalies[i],count:study.anomalies[i].flags.filter(Boolean).length})
const maxOf=(list,key)=>Math.max(...list.map(p=>p[key]))
function planner(){
 const mx=Math.ceil(maxOf(cases,'mwh'))
 screen('optimize','DESIGN STUDY &nbsp; / &nbsp; 2015','Trade-off explorer','Compare actual operating conditions. The search keeps recorded sensor combinations intact and excludes cases outside the training ranges.',`
 <article>
 <div class="a-line"><h2>Choose constraints</h2><button id="a-reset">Reset constraints</button></div>
 <div class="a-controls">
 <label>Output floor · MWh<input id="a-yield" type="number" min="0" max="${mx}" value="110" step="any"></label>
 <label>CO ceiling · mg/m³<input id="a-co" type="number" min="0" value="${Math.ceil(maxOf(cases,'co'))}" step="any"></label>
 <label>NOx ceiling · mg/m³<input id="a-no" type="number" min="0" value="${Math.ceil(maxOf(cases,'no'))}" step="any"></label>
 <label>Net rate · ₹/kWh<input id="a-rate" type="number" min="-100" max="100" step="any" value="1.5"></label>
 </div>
 <div class="a-line"><label class="a-check"><input type="checkbox" id="a-safe" checked>Exclude cases flagged by any detector</label>
 <label class="a-check"><input type="checkbox" id="a-guard">Apply upper error bands to ceilings</label></div>
 <p class="a-caption">The net rate is tariff minus variable cost. Set it between −100 and 100. Ceilings are hypothetical research filters, not regulatory limits.</p>
 </article>
 <div id="a-trades"></div>
 <details><summary>Search method and limitations</summary><p>We check all 100 selected cases. A case stays on the Pareto frontier if no feasible alternative equals or improves every objective while improving at least one. Lower predicted CO and NOx, higher recorded output and higher estimated contribution margin are preferred. At a fixed positive net rate, margin and energy rank identically.</p>
 <p>Try raising the minimum output to see which alternatives disappear. Error bands add the 90th percentile of earlier absolute model errors to the concentration estimates before screening. These bands do not guarantee a limit under changing conditions. Sample coverage is limited, and the selected comparison changes with your filters. Never use these cases as control settings.</p></details>`)
 const inputs=Array.from(el('optimize').querySelectorAll('input'))
 inputs.forEach(input=>input.addEventListener('input',()=>trade()))
 on('a-reset','click',()=>{inputs.forEach(input=>input.type==='checkbox'?input.checked=input.defaultChecked:input.value=input.defaultValue);trade()})
}
function trade(focus=null){
 const [floor,c,nx,rate]=['yield','co','no','rate'].map(s=>el('a-'+s).valueAsNumber)
 const target=el('a-trades')
 if(![floor,c,nx,rate].every(Number.isFinite)||Math.min(floor,c,nx)<0||Math.abs(rate)>100){
    target.innerHTML='<div class="a-highlight">Enter nonnegative output and ceilings, and a net rate from −100 to 100.</div>';return
 }
 const margin=p=>p.mwh*1000*rate,guard=el('a-guard').checked?1:0
 const eligible=cases.filter(p=>!p.out&&(!el('a-safe').checked||!p.count)&&p.mwh>=floor&&p.co+guard*study.CO.interval<=c&&p.no+guard*study.NOX.interval<=nx)
 if(!eligible.length){target.innerHTML='<div class="a-highlight">No recorded case meets all constraints. Lower the output floor, raise the ceilings or reset constraints.</div>';return}
 const dominates=(a,b)=>a.co<=b.co&&a.no<=b.no&&a.mwh>=b.mwh&&margin(a)>=margin(b)&&(a.co<b.co||a.no<b.no||a.mwh>b.mwh)
 winners=eligible.filter(p=>!eligible.some(q=>dominates(q,p))).sort((a,b)=>a.co-b.co)
 const base=cases[idx],sel=eligible.find(p=>p.i===focus)||winners[0]
 const points=eligible.map(p=>({x:p.mwh,y:p.no,tip:'Case '+(p.i+1)+' · '+n(p.mwh)+' MWh · CO '+n(p.co)+' · NOx '+n(p.no),i:p.i,focus:p===sel,sel:'trade',col:winners.includes(p)?'orange':'soft',r:winners.includes(p)?6:3})).sort((a,b)=>a.r-b.r)
 const approx=(x,k)=>n(Math.max(0,x-study[k].interval))+' – '+n(x+study[k].interval)
 target.innerHTML=`
 <div class="a-card-list">
 <article><div class="a-line"><h2>Pareto frontier</h2><span class="a-badge">${winners.length} of ${eligible.length} eligible</span></div>
 <p>This view shows two of four objectives. Select a point or a row below.</p>
 ${chart(points,'Recorded electricity output · MWh','Predicted NOx · mg/m³')}
 <div class="a-line">${dot('orange','On frontier')}${dot('soft','Other eligible cases')}<small>Ring = selected</small></div></article>
 <article>
 <div class="a-line"><h2>Case ${sel.i+1}</h2><select id="a-choice" aria-label="Compare eligible case">${eligible.map(a=>'<option value="'+a.i+'" '+(a===sel?'selected':'')+'>Case '+(a.i+1)+'</option>').join('')}</select></div>
 <p>${winners.includes(sel)?'On the frontier':'Dominated alternative'} · compared with case ${idx+1}.</p>
 ${asRows(['Metric','Base','Selected'],[['CO · mg/m³',n(base.co),n(sel.co)],['NOx · mg/m³',n(base.no),n(sel.no)],['Output · MWh',n(base.mwh),n(sel.mwh)],['Margin',unitMoney(margin(base)),unitMoney(margin(sel))]],'a-compact')}
 <p class="a-caption">The baseline is the recorded overview case. It may fall outside your constraints.</p>
 <div class="a-highlight">Indicative ranges · mg/m³<br>CO &nbsp; ${approx(sel.co,'CO')}<br>NOx &nbsp; ${approx(sel.no,'NOX')}</div>
 ${button('Inspect case '+(sel.i+1),'overview',sel.i)}
 </article></div>
 <article><h2>Frontier cases</h2><p>Sorted by estimated CO. Both gas estimates use the dashboard’s XGBoost models, in mg/m³.</p>
 ${asRows(['Compare','CO','NOx','MWh','Margin'],winners.map(p=>[button('Case '+(p.i+1),'trade',p.i),n(p.co),n(p.no),n(p.mwh),unitMoney(margin(p))]))}</article>`
 on('a-choice','change',e=>{trade(+e.target.value);el('a-choice').focus({preventScroll:true})})
}
function monitors(){
 screen('anomalies','CONDITION MONITORING &nbsp; / &nbsp; 2015','Unusual operating patterns','Three detectors compare sensor combinations with historical operation. A flagged case deserves review, but it cannot establish equipment damage.',`
 <article>
 <div class="a-line"><h2>Detector agreement</h2><button id="a-outliers">Export scores</button></div>
 <p>Each cell is one selected record. Darker neutral cells have no flags. Stronger orange means more detectors agree. Choose a case to inspect it.</p>
 <label>Show cases <select id="a-filter"><option value="all">All cases</option><option value="any">Any flag</option><option value="3">All three flags</option><option value="0">No flags</option></select></label> <small id="a-count"></small>
 <div class="a-heat">${cases.map(p=>'<button data-n="'+p.count+'" data-a="monitor" data-index="'+p.i+'" aria-label="Case '+(p.i+1)+', '+p.count+' detectors flagged" title="'+p.count+' of 3 flags">'+(p.i+1)+'</button>').join('')}</div>
 <p class="a-caption">These 100 selected cases deliberately include 25 Isolation Forest flags. In the full test year, ${study.allFlagged} of ${d.test.toLocaleString()} records triggered all three detectors.</p>
 </article>
 <div id="a-diagnostics" class="cols a-box"></div>
 <article><div class="a-line"><h2>Sensor control chart · all 100 cases</h2><select id="a-sensor" aria-label="Control chart sensor">${names.slice(0,9).map((name,j)=>'<option value="'+j+'">'+name+'</option>').join('')}</select></div>
 <div class="cols"><div id="a-history"></div><div class="a-panel a-pad"><h3>Reading the chart</h3><p>The line connects sampled cases in file order. These are not evenly spaced observations. The scale counts standard deviations from the training average.</p><p>Dashed lines mark ±3 standard deviations as a descriptive screen. Operating regimes may differ. Even an ordinary individual reading can form an unusual combination with other sensors.</p><p id="a-z"></p></div></div></article>`)
 on('a-sensor','change',()=>monitor(+el('a-sensor').dataset.selected))
 const filteredCases=()=>cases.filter(p=>{const v=el('a-filter').value;return v==='all'||(v==='any'?p.count>0:p.count===+v)})
 function filterCases(){
  const rows=filteredCases(),ids=rows.map(p=>p.i)
  el('a-count').textContent=rows.length+' of 100 cases · export includes visible cases'
  el('anomalies').querySelectorAll('[data-n]').forEach(cell=>cell.hidden=!ids.includes(+cell.dataset.index))
  const selected=+el('a-sensor').dataset.selected;monitor(ids.includes(selected)?selected:ids[0])
 }
 on('a-filter','change',filterCases)
 filterCases()
 on('a-outliers','click',()=>csv('anomalies',[['case','source_row','IF_pct','LOF_pct','SVM_pct','IF_flag','LOF_flag','SVM_flag',...d.features.slice(0,9).map(k=>k+'_z')],...filteredCases().map(p=>[p.i+1,p.a.row,...p.a.scores,...p.a.flags,...p.a.z])]))
}
function monitor(i){
 const r=cases[i],a=r.a,sensor=el('a-sensor'),j=+sensor.value
 sensor.dataset.selected=i
 el('anomalies').querySelectorAll('[data-n]').forEach((cell,k)=>cell.setAttribute('aria-pressed',k===i?'true':'false'))
 const zs=a.z.map((v,k)=>[v,k]).sort((x,y)=>Math.abs(y[0])-Math.abs(x[0]))
 el('a-diagnostics').innerHTML=`<article><div class="a-line"><h2>Case ${i+1} · detector scores</h2><span class="a-badge">${r.count} / 3 flagged</span></div>
 <p>A score of 98 puts a case above about 98% of training scores for that model.</p>
 ${a.scores.map((s,k)=>bar(detectors[k],n(s,1)+(a.flags[k]?' · flagged':''),s,a.flags[k]?'var(--orange)':'var(--blue)')).join('')}
 <div class="a-pad">${button('Open case in overview','overview',i)}</div></article>
 <article><h2>Largest sensor departures</h2><p>These readings differ most from their historical means. They help explain context without attributing a cause.</p>
 ${asRows(['Sensor','Value','Std. dev.'],zs.slice(0,4).map(([v,k])=>[button(d.features[k],'sensor',k),n(r.x[k])+' '+units[k],sign(v)]),'a-compact')}
 <p class="a-caption">Choose a sensor code to view its history below. ${r.out?'At least one model input falls outside the training range.':'All model inputs are inside their individual training ranges.'}</p></article>`
 const history=cases.map(p=>({x:p.i+1,y:p.a.z[j],tip:'Case '+(p.i+1)+' · '+sign(p.a.z[j]),focus:p===r,sel:el('a-filter').value==='all'?'monitor':null,i:p.i,r:2.7,col:Math.abs(p.a.z[j])>3?'orange':'blue'}))
 el('a-history').innerHTML=chart(history,'Case number','Standard deviations',{trace:true,hline:3,base:-3})
 el('a-z').textContent='Case '+(i+1)+' · '+names[j]+' '+n(r.x[j])+' '+units[j]+' ('+sign(a.z[j])+' standard deviations).'
}
const columns=()=>[...d.features.slice(0,9),'CO','NOX']
function explorer(){
 screen('explorer','DATA LAB &nbsp; / &nbsp; RECORDS','Dataset explorer','Inspect the 100 historical examples or score your own comma-separated sensor readings directly in this browser.',`
 <article>
 <div class="a-line"><h2>Import a sensor file</h2><button id="a-template">Download example</button></div>
 <p>Include ${d.features.slice(0,9).join(', ')}. Measured CO and NOX are optional. Rows with missing or nonnumeric sensor values are skipped. Use a plain CSV with decimal points and no quoted fields.</p>
 <label>CSV · up to 2 MB and 10,000 rows<input class="a-files" id="a-file" type="file" accept=".csv,text/csv"></label>
 <div class="a-file-msg" role="status" id="a-parse"></div>
 </article>
 <article class="a-box"><div class="a-line"><h2>Compare readings</h2><button id="a-export">Export filtered CSV</button></div>
 <div class="a-controls">
 <label>Input set<select id="a-source"><option>2015 examples</option><option disabled>Imported readings</option></select></label>
 <label>Find a row or value<input type="search" id="a-search" placeholder="e.g. 116.27"></label>
 <label>Training range<select id="a-range"><option>All rows</option><option>Outside</option><option>Inside</option></select></label>
 </div>
 <div id="a-list"></div>
 <div class="a-line a-pad"><button id="a-prev">Previous</button><small id="a-index"></small><button id="a-next">Next</button></div>
 <p class="a-caption">Output is MWh. Measured and predicted concentrations are mg/m³. A range warning means an individual value falls beyond the training data. No detector is run on imports.</p>
 <details><summary>Column names and units</summary>${asRows(['Code','Sensor','Unit'],d.features.slice(0,9).map((k,i)=>[k,names[i],units[i]]))}</details></article>`)
 const src=el('a-source'),query=el('a-search'),range=el('a-range')
 on('a-template','click',()=>csv('example',[columns(),...cases.slice(0,4).map(p=>[...p.x.slice(0,9),d.CO.actual[p.i],d.NOX.actual[p.i]])]))
 const filtered=()=> (src.selectedIndex?imported:cases).filter(p=>(!range.selectedIndex||p.out===(range.selectedIndex===1))&&[p.i+1,...p.x.slice(0,9),p.co,p.no,...actual(p)].join(' ').includes(query.value.trim()))
 const actual=p=>p.measured||[d.CO.actual[p.i],d.NOX.actual[p.i]]
 function draw(){
   const rs=filtered(),len=rs.length
   const start=10*currentPage
   el('a-prev').disabled=!start;el('a-next').disabled=start+10>=len;el('a-export').disabled=!len
   el('a-index').textContent=len?(start+1)+'–'+Math.min(start+10,len)+' of '+len:'No matching rows'
   el('a-list').innerHTML=len?asRows(['Row','Range','MWh','CO est.','CO obs.','NOx est.','NOx obs.',...d.features.slice(0,9).filter(k=>k!=='TEY')],rs.slice(start,start+10).map(p=>[p.measured?p.i+1:button(p.i+1,'overview',p.i),p.out?'Outside':'Inside',p.x[7],n(p.co),n(actual(p)[0]),n(p.no),n(actual(p)[1]),...p.x.slice(0,9).filter((_,i)=>i!==7)])):''
 }
 on('a-export','click',()=>csv('records',[['row',...columns(),'pred_CO','pred_NOX','outside'],...filtered().map(p=>[p.i+1,...p.x.slice(0,9),...actual(p),p.co,p.no,p.out])]))
 on('a-prev','click',()=>{currentPage--;draw()});on('a-next','click',()=>{currentPage++;draw()})
 for(const c of [src,query,range])c.addEventListener('input',()=>{currentPage=0;draw()})
 on('a-file','change',async e=>{
  const file=e.target.files[0]
  if(!file)return
  const message=el('a-parse')
  try{
   if(file.size>2000000)throw Error('Select a CSV up to 2 MB.')
   const rows=(await file.text()).trim().split(/\r?\n/)
   const headers=rows.shift().split(',').map(x=>x.trim().toUpperCase())
   const positions=columns().map(x=>headers.indexOf(x))
   if(positions.slice(0,9).includes(-1)||new Set(headers).size!==headers.length)throw Error('Check the nine required column names and remove duplicate headers.')
   if(rows.length>10000)throw Error('Select at most 10,000 rows.')
   const batch=[]
   message.textContent='Checking and scoring rows…'
   for(let i=0;i<rows.length;i++){
    if(i%500===0)await new Promise(r=>setTimeout(r,0))
    const cells=rows[i].split(',')
    if(cells.length!==headers.length)continue
    const nums=positions.map(j=>{
      const raw=cells[j]?.trim()
      return raw&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)&&Math.abs(+raw)<1e6?+raw:null
    })
    const x=nums.slice(0,9)
    if(x.includes(null))continue
    x.push(x[5]-x[6])
    batch.push({x,i,co:predict('CO',x),no:predict('NOX',x),measured:nums.slice(9),out:!allowed(x)})
   }
   if(!batch.length)throw Error('No valid records found. Check the downloadable example.')
   imported=batch;src.options[1].disabled=false;src.selectedIndex=1;currentPage=0;query.value='';range.selectedIndex=0
   draw()
   message.textContent=batch.length+' rows scored · '+(rows.length-batch.length)+' skipped · '+batch.filter(p=>p.out).length+' outside training ranges.'
  }catch(error){message.textContent=error.message+' Current table unchanged.'}
  finally{e.target.value=''}
 })
 draw()
}
function researchPanel(){
 const r=el('report');r.classList.add('a-page')
 const box=document.createElement('article')
 box.innerHTML=`<div class="a-line"><h2>Forward validation · 12 candidates</h2>
 <select id="a-gas" aria-label="Benchmark gas"><option value="CO">CO</option><option value="NOX">NOx</option></select></div>
 <p>The selection score averages the three year-by-year errors for 2012–2014. Each fold trains only on earlier years. The 2015 test year had already been inspected in the original project. Interpret it as a retrospective comparison.</p>
 <div id="a-metrics"></div><button class="a-pad" id="a-download">Download benchmarks</button>
 <div id="a-curves"></div>`
 r.querySelector('#stats').after(box)
 const heads=['Model','CV MAE','2012','2013','2014','Test MAE','RMSE','R²','Median AE','NRMSE','Fit s','Batch ms']
 const fields=m=>[m.name,m.cv,...m.folds,m.mae,m.rmse,m.r2,m.medae,m.nrmse,m.fitSeconds,m.predictMs]
 on('a-download','click',()=>csv('benchmarks',[['gas',...heads],...['CO','NOX'].flatMap(k=>study[k].models.map(m=>[k,...fields(m)]))]))
 function render(){
   const k=el('a-gas').value,b=study[k],q=b.models[0],p=b.pdp
   el('a-metrics').innerHTML=`<div class="a-highlight">${short(k)} selection · <strong>${q.name}</strong> averaged ${n(q.cv,3)} mg/m³ error in validation and ${n(q.mae,3)} mg/m³ in 2015. The dashboard retains the original XGBoost estimates so explanations and scenarios stay comparable.</div>
   ${asRows(heads,b.models.map(m=>fields(m).map(v=>typeof v==='number'?n(v,3):v)))}
   <p class="a-caption">All concentrations and errors use mg/m³. R² and NRMSE are dimensionless. NRMSE divides RMSE by the observed test range. Prediction time covers the entire test batch. Scroll sideways for more metrics.</p>
   <details><summary>How the models were selected</summary><p>Optuna evaluated ${b.trials.length} combinations on the same validation folds, which can make the winning score optimistic. The six-feature Ridge model selected ${b.selectedFeatures.join(', ')} on the final training split. The design matrix has rank ${study.rank} for ten columns because temperature drop is a linear combination of inlet and outlet temperatures.</p>
   ${asRows(['Tuned XGBoost parameter','Selected value'],Object.entries(b.bestParams).map(([key,v])=>[key,n(v,4)]))}</details>`
   const h=b.histogram,ah=b.humidity
   el('a-curves').innerHTML=`
   <h2 class="a-pad">Dashboard XGBoost · ${short(k)} diagnostics</h2>
   <p>Adding and subtracting ${n(b.interval)} mg/m³ captures the 90th percentile of earlier absolute errors. It covered ${n(100*b.coverage,1)}% of 2015 readings. The observed mean prediction minus measurement was ${sign(b.bias)} mg/m³.</p>
   <div class="cols a-pad">
   <div class="a-panel"><h3>Learning curve</h3>${chart(b.learning.map(o=>({x:o.n,y:o.mae})),'Earlier training rows','2014 MAE · mg/m³',{trace:true})}<small>Each point uses the first N rows, so the time periods covered also change.</small></div>
   <div class="a-panel"><h3>Partial dependence</h3>${chart(p.feature.map((x,i)=>({x,y:p.values[i]})),names[d.features.indexOf(p.name)]+' · '+units[d.features.indexOf(p.name)],'Mean estimate · mg/m³',{trace:true})}<small>One input varies across 512 training rows. Temperature drop is recalculated. Some combinations may be unrealistic.</small></div>
   <div class="a-panel"><h3>Residual distribution</h3>${chart(h.counts.map((y,i)=>({x:(h.edges[i]+h.edges[i+1])/2,y,tip:n(h.edges[i])+' to '+n(h.edges[i+1])+' · '+y+' readings'})),'Estimate minus measurement · mg/m³','2015 count per bin',{trace:true,padZero:true})}<small>Each point shows a bin midpoint. Positive errors mean overestimation.</small></div>
   <div class="a-panel"><h3>Top SHAP inputs</h3><p>Average absolute contribution across 2015, in mg/m³.</p>${b.importance.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]).slice(0,5).map(([v,i])=>bar(names[i],n(v),100*v/Math.max(...b.importance),color(k))).join('')}</div>
   </div>
   <h2 class="a-pad">Did plant conditions change?</h2>
   <p>Mean measured NOx fell from ${n(study.annual[2].NOX)} in 2013 to ${n(study.annual[3].NOX)} in 2014 and ${n(study.annual[4].NOX)} mg/m³ in 2015. A model fitted on the earlier mix may overestimate later emissions.</p>
   <p>For humidity below the training 10th percentile (${n(ah.humidityThreshold)}%), ${short(k)} MAE was ${n(ah.lowHumidity.mae)} mg/m³ versus ${n(ah.rest.mae)} for the rest. This comparison cannot establish a cause.</p>
   <details><summary>View sensor and target drift</summary><p>Shift is the change in mean divided by the training standard deviation. The last column counts test readings outside the training range.</p>${asRows(['Variable','Training mean','2015 mean','Shift','Outside'],study.drift.map(t=>[t.feature,n(t.trainMean),n(t.testMean),sign(t.shift),t.outOfRange]))}</details>`
 }
 on('a-gas','change',render);render()
}
window.initAnalysis=function(){
 if(active)return
 cases=d.samples.map(reading)
 planner();monitors();explorer();researchPanel()
 document.addEventListener('click',event=>{
   const node=event.target.closest('[data-a]')
   if(!node)return
   const i=+node.dataset.index
   switch(node.dataset.a){
    case 'trade': trade(i);break
    case 'overview':pick(i);location.hash='overview';break
    case 'sensor':el('a-sensor').value=i;monitor(+el('a-sensor').dataset.selected);break
    case 'monitor':monitor(i);break
   }
 })
 active=true
 window.refreshAnalysis()
}
window.refreshAnalysis=function(){
 if(!active)return
 trade();el('a-filter').value='all';el('a-filter').dispatchEvent(new Event('change'));monitor(idx)
}
})()
