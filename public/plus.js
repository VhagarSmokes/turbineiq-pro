let study,previous,lastGood,editing=false
function rememberEdit(){if(valid(values()))previous=values();editing=false}
const routes={overview:'Overview',parts:'Machine atlas',twin:'3D turbine',thermo:'Brayton cycle',engineering:'Combustion & swirl',lab:'Scenario lab',compare:'Saved scenarios',optimize:'Pareto explorer',finance:'Energy economics',report:'Model comparison',anomalies:'Anomaly detection',explorer:'Dataset explorer',copilot:'TurbineIQ Copilot',summary:'Reports',settings:'Settings'}
const stages=[
 ['Air intake','Atmospheric pressure, temperature and humidity affect the incoming air.','explorer',0],
 ['Compressor','Rotating blades add work to the air. Pressure and temperature rise.','thermo',8],
 ['Combustor','Fuel releases heat. Local mixing and flame temperature influence CO and NOx.','engineering',5],
 ['Power turbine','Expanding gases do work on the rotor, driving the compressor and generator.','twin',6],
 ['Exhaust','Gases leave through a diffuser. Explore measured pollutant concentrations.','report',4],
 ['Generator','Shaft work becomes electrical energy. Explore what a change in yield could earn.','finance',7]]
const title=(tag,text)=>'<div class="pageTitle"><div class="kicker">'+tag+'</div><h1>'+text+'</h1></div>'
function toolsOpen(){$('query').value='';filterTools();$('toolsMenu').showModal();$('query').focus()}
function filterTools(){
 $('toolLinks').innerHTML=Object.entries(routes).filter(([key,name])=>(key+name).toLowerCase().includes($('query').value.toLowerCase().trim())).map(([key,name])=>'<a href="#'+key+'" onclick="$(\'toolsMenu\').close()">'+name+' ›</a>').join('')||'No matching tools'
}
function getLocal(k,f){try{return JSON.parse(localStorage.getItem('tiq-'+k))??f}catch{return f}}
function put(k,value){try{localStorage.setItem('tiq-'+k,JSON.stringify(value));return true}catch{return false}}
function theme(light){document.documentElement.dataset.theme=light?'light':'dark';put('light',light)}
function mode(advanced){document.documentElement.dataset.view=advanced?'advanced':'guided';put('advanced',advanced)}
function valid(x){return Array.isArray(x)&&x.length===9&&!constraint(x)&&x.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)}
function scored(x,k){return predict(k,[...x,x[5]-x[6]])}
function stored(){const a=getLocal('cases',[]);return Array.isArray(a)?a.filter(valid).slice(0,12):[]}
function storeCase(){
 const x=values()
 $('savedMsg').textContent=!valid(x)?'Check the nine readings and physical limits.':put('cases',[x,...stored()].slice(0,12))?'Saved in this browser. Open Compare saved.':'Browser storage is unavailable.'
}
function applyCase(x){if(!valid(x))return;rememberEdit();x.forEach((v,i)=>{$('f'+i).value=v;$('r'+i).value=v});update()}
function undoCase(){if(!previous)return $('savedMsg').textContent='Change a reading first.';let curr=values();applyCase(previous);previous=valid(curr)?curr:null;$('savedMsg').textContent='Restored previous inputs.'}
function compareSaved(){
 let a=stored()
 $('compare').innerHTML=title('Browser storage · Last 12 saves','Compare scenarios')+'<a class="back" href="#lab">← Edit the current scenario</a><article style="margin-top:18px">'+(!a.length?'Save a set of inputs in Scenario lab to compare it here.':'<div class="tablewrap"><table><tr><th>Reading</th>'+a.map((_,i)=>'<th><button onclick="applyCase(stored()['+i+']);location.hash=\'lab\'">Load '+(i+1)+'</button></th>').join('')+'</tr>'+[...names.slice(0,9),'CO mg/m³','NOx mg/m³'].map((n,i)=>'<tr><td>'+n+'</td>'+a.map(x=>'<td>'+fmt(i<9?x[i]:scored(x,gases[i-9]))+'</td>').join('')+'</tr>').join('')+'</table></div>')+'</article>'
}
window.labEnergy=()=>values()[7]
function explain(key){
 const x=values(),a=study.anomalies[idx]
 if(key==='cycle')return window.thermoSummary()
 if(key==='cost')return window.financeSummary?.()||'Open Energy economics to configure assumptions.'
 if(key==='flag')return 'Case '+(idx+1)+' · '+a.flags.filter(Boolean).length+' of three detectors flagged this record. Isolation Forest, local outlier factor and one-class SVM score different patterns. No failure labels are available.'
 if(key==='lab')return valid(x)?'At '+x[7]+' MWh the current scenario estimates '+gases.map(k=>short(k)+' '+fmt(scored(x,k))+' mg/m³').join(' and ')+'. This estimates associations only.':'Complete the nine inputs first.'
 return gases.map(k=>{const m=d[k],effects=m.effects[idx],j=effects.map(Math.abs).indexOf(Math.max(...effects.map(Math.abs)));return short(k)+' differed from the measured value by '+signed(m.pred[idx]-m.actual[idx])+' mg/m³. The largest model contribution came from '+names[j].toLowerCase()+' ('+signed(effects[j])+' mg/m³).'}).join(' ')
}
function reportView(){
 const x=values()
 if(!valid(x)){
  $('summary').innerHTML=title('Incomplete scenario','Check the nine readings')+'<article>Complete all nine sensor inputs before exporting. <a class="back" href="#lab">Return to Scenario lab</a></article>'
  return
 }
 const sim=window.financeRecord?.()||[]
 $('summary').innerHTML=title('Engineering brief · Case '+(idx+1),'Emissions & energy report')+
 '<div class="row saveBar"><button class="primary" onclick="window.print()">Print / Save PDF</button><button onclick="downloadCSV()" '+(valid(x)?'':'disabled')+'>Scenario CSV</button>'+($('save').hidden?'':'<button onclick="excel()">Excel workbook</button>')+'</div><small id="xlsxStatus"></small>'+
 '<article><h2>Recorded case '+(idx+1)+'</h2><table><tr><th>Gas · mg/m³</th><th>Predicted</th><th>Measured</th></tr>'+gases.map(k=>'<tr><td>'+short(k)+'</td><td>'+fmt(d[k].pred[idx])+'</td><td>'+fmt(d[k].actual[idx])+'</td></tr>').join('')+'</table><p>'+explain('case')+'</p><p>'+explain('flag')+'</p><div class="cols">'+$('why').innerHTML+'</div></article>'+
 '<article><h2>Inputs and scenario</h2><p>'+explain('lab')+'</p><p>'+$('notice').textContent+'</p><table><tr><th>Sensor</th><th>Recorded</th><th>Scenario</th></tr>'+x.map((v,i)=>'<tr><td>'+names[i]+' ('+units[i]+')</td><td>'+d.samples[idx][i]+'</td><td>'+fmt(v)+'</td></tr>').join('')+'</table></article>'+
 '<article><h2>Independent calculations</h2><p>Net work = turbine work − compressor work. Efficiency = net work / heat added.</p><p>'+explain('cycle')+'</p><p>'+explain('cost')+'</p><p>'+sim.map(([label,v])=>label+' = '+v).join(' · ')+'</p><p>Annual prices are illustrative. The cycle calculation and finance assumptions are separate from the measured case.</p></article><article><h2>XGBoost · 2015 test errors</h2><div class="cols">'+$('comparison').innerHTML+'</div><p>7,384 records. Linear regression had lower NOx error. The test year has previously been inspected. Research use only.</p></article>'
}
async function excel(){
 try{const r=await fetch('/report.xlsx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values())});if(!r.ok)throw Error()
 const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='TurbineIQ.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}catch{$('xlsxStatus').textContent='Check the API connection and all nine inputs.'}
}
function renderRoute(tab){
 $('crumbs').innerHTML=tab==='overview'?'':'<button onclick="toolsOpen()">All tools</button> / '+routes[tab]+' <a href="#overview">Case '+(idx+1)+'</a>'
 if(tab==='twin')openTwin()
 if(tab==='summary')reportView()
 if(tab==='compare')compareSaved()
 if(tab==='copilot'){$('coHeading').textContent='Case '+(idx+1)+' · Ask about your workspace';$('reply').textContent='Choose a topic or type a question.';$('conversation').replaceChildren()}
 if(tab==='parts')$('parts').innerHTML=title('Illustrated guide · Case '+(idx+1),'From inlet air to electricity')+'<p>Six conceptual renders. Sensor values refer to the selected historical case.</p><div class="atlas">'+stages.map(([name,desc,dest,i],j)=>'<article><img src="'+stageImages[j]+'" alt="'+name+' illustration"><div class="kicker">0'+(j+1)+'</div><h2>'+name+'</h2><p>'+desc+'</p><div class="explainer">'+names[i]+' · '+d.samples[idx][i]+' '+units[i]+'</div><a href="#'+dest+'">'+routes[dest]+' ›</a></article>').join('')+'</div>'
}
const stageImages=Array.from({length:6},(_,i)=>'assets/stage'+i+'.webp')
function initPlus(){
 $('stageGrid').innerHTML=stages.map(([name,,dest],i)=>'<a class="stageLink" href="#'+dest+'"><img src="'+stageImages[i]+'" alt=""><span>'+name+'</span></a>').join('')+'<a class="atlasLink" href="#parts">Open machine atlas ›</a>'
 setupCopilot()
 theme(getLocal('light',false));mode(getLocal('advanced',false))
 $('settings').innerHTML=title('Preferences','Settings')+'<article><label><input type="checkbox" onchange="theme(this.checked)" '+(getLocal('light',false)?'checked':'')+'> Light theme</label><br><label><input type="checkbox" onchange="mode(this.checked)" '+(getLocal('advanced',false)?'checked':'')+'> Advanced view · display sensor codes alongside input labels</label><p>Use Ctrl + K to search the workspace. Press Escape to exit search.</p></article>'
 document.querySelectorAll('#fields .field label').forEach(el=>{const i=+el.htmlFor.slice(1);el.insertAdjacentHTML('beforeend','<span class="advanced"> · '+d.features[i]+'</span>')})
 for(const ev of ['change','focusout','pointerup'])$('fields').addEventListener(ev,()=>editing=false)
 document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();toolsOpen()}})
 $('query').onkeydown=e=>{if(e.key==='Enter')$('toolLinks').querySelector('a')?.click()}
}
function setupCopilot(){
 $('copilot').innerHTML=title('Offline · guided Q&A','TurbineIQ Copilot')+
 '<article><h2 id="coHeading"></h2><p>Ask about emissions, the edited scenario, unusual readings, cycle efficiency or annual margin. Answers use local calculations and keyword matching. Open Voice for the optional Vapi assistant.</p><div class="row saveBar" id="prompts"></div><form id="askForm"><input id="question" type="text" maxlength="300" aria-label="Question" placeholder="Why is NOx off?" required><button class="primary">Ask</button></form><div class="explainer" aria-live="polite" id="reply">Choose a topic above or type a question.</div><div id="conversation"></div></article>'
 for(const text of ['Why this estimate?','My scenario','Unusual pattern?','Cycle efficiency','Annual margin','Best model?']){
  let b=document.createElement('button');b.textContent=text;b.onclick=()=>ask(text);$('prompts').append(b)
 }
 $('askForm').onsubmit=e=>{e.preventDefault();ask($('question').value);$('question').value=''}
}
function ask(text){
 const q=text.trim().toLowerCase(),alt=q.match(/case\s*#?\s*(\d+)/)
 let answer,link='overview',i=alt?+alt[1]-1:idx
 if(i<0||i>=100)answer='Use a case number from 1 to 100.'
 else if(alt&&/cycle|annual|finance|margin|scenario|edited/.test(q))answer='Case numbers refer to recorded emissions. For a hypothetical scenario, choose the baseline in Overview and edit it in Scenario lab. The cycle and annual calculations use separate assumptions.'
 else if(/scenario|edited|what if|what happens|my inputs/.test(q)){answer=explain('lab')+' '+$('notice').textContent+' Change the values in Scenario lab to try another combination.';link='lab'}
 else if(/unusual|flag|anomal|fault|fail/.test(q)){const a=study.anomalies[i];answer='Case '+(i+1)+' · '+['Isolation Forest','Local Outlier Factor','One-class SVM'].map((n,j)=>n+' '+(a.flags[j]?'flagged':'clear')).join(', ')+'. These are unusual patterns, not confirmed failures.';link='anomalies'}
 else if(/cycle|efficien|brayton|compressor|thermo|net work/.test(q)){answer=explain('cycle')+' Efficiency divides net work by heat input. These are separate hypothetical cycle inputs.';link='thermo'}
 else if(/margin|cost|profit|revenue|tariff|annual|money|finance/.test(q)){answer=explain('cost')+' The annual model has its own price and energy settings.';link='finance'}
 else if(/best|model comparison|accuracy|rmse|mae|validation/.test(q)){answer=gases.map(k=>short(k)+' mean absolute error on 2015 data in mg/m³ — reference XGBoost '+fmt(d[k].metrics[0])+', linear regression '+fmt(d[k].baseline[0])+'.').join(' ')+' Lower is better.';link='report'}
 else if(/pareto|optim/.test(q)){answer='The frontier keeps recorded cases where no other eligible case improves one objective without worsening another. Tighten the output floor to see which remain.';link='optimize'}
 else if(/swirl|combust|flame/.test(q)){answer='Hot flame regions can raise thermal NOx. Incomplete combustion can leave more CO. The swirl diagram illustrates gas paths and does not change the recorded data.';link='engineering'}
 else if(/estimate|shap|predict|emission|nitrogen|carbon|nox|noₓ|\bco\b|case|reading/.test(q)){
  const keys=/nox|noₓ|nitrogen/.test(q)&&!(/\bco\b|carbon/.test(q))?['NOX']:/\bco\b|carbon/.test(q)&&!/nox|noₓ|nitrogen/.test(q)?['CO']:gases
  answer='Case '+(i+1)+' · '+keys.map(k=>{let m=d[k],a=m.effects[i],j=a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs)));return short(k)+' estimate '+fmt(m.pred[i])+', measured '+fmt(m.actual[i])+' mg/m³. Largest SHAP contribution from '+names[j].toLowerCase()+' ('+signed(a[j])+' mg/m³ relative to baseline).'}).join(' ')+' Contributions explain the estimate, not the cause of an error.'
 }else answer='I couldn’t match that question. Try “Explain NOx in case 58”, “My scenario”, “Cycle efficiency” or “Best model?”.'
 const box=$('reply')
 if(box.querySelector('b')){const old=document.createElement('p');old.textContent=box.querySelector('b').textContent+' · '+box.querySelector('p').textContent;$('conversation').prepend(old);if($('conversation').childElementCount>4)$('conversation').lastChild.remove()}
 box.replaceChildren()
 let h=document.createElement('b'),p=document.createElement('p'),a=document.createElement('a')
 h.textContent=text;p.textContent=answer;a.textContent='Open '+routes[link];a.className='back';a.href='#'+link
 if(alt&&i>=0&&i<100&&['overview','anomalies'].includes(link))a.onclick=()=>pick(i)
 box.append(h,p,a)
}
