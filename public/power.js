/* Educational energy balance. No measured emissions enter this separate model. */
(function(root){
 const base=[['air','Air flow · kg/s',400,1,2000],['lhv','Fuel LHV · MJ/kg',48,10,130],['burn','Heat transfer · %',98,50,100],['generator','Shaft to electric · %',97,50,100],['aux','Auxiliary load · MW',2,0,500],['floor','Output minimum · MW',80,0,1000],['limit','Exhaust ceiling · K',890,250,2000],['hours','Run time · h/year',6000,0,8760]]
 const cycle=typeof window==='undefined'?require('./thermo.js').thermoCycle:window.thermoCycle
 function study(m,p,goal='efficiency'){
  for(const [k,label,,lo,hi] of base)if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw Error('Check '+label+' ('+lo+'–'+hi+').')
  const metrics=r=>{
   const thermal=r.qin*p.air/(10*p.burn)
   const power=r.net*p.air*p.generator/100000-p.aux
   if(power<=0||thermal<=0)return null
   return {ratio:r.rp,exhaust_K:r.t4,net_MW:power,fuel_kg_s:thermal/p.lhv,heat_kJ_kWh:3600*thermal/power,efficiency:power/thermal,annual_MWh:p.hours*power,annual_fuel_t:thermal/p.lhv*3.6*p.hours,feasible:r.t4<=p.limit&&power>=p.floor}
  }
  const now=metrics(m),rows=[]
  for(let i=20;i<=350;i++){
   try{const pt=metrics(cycle({...m,rp:i/10},true));if(pt)rows.push(pt)}catch{/* invalid heat addition */}
  }
  const valid=rows.filter(r=>r.feasible)
  const key=goal==='power'?'net_MW':'efficiency'
  const best=valid.reduce((b,r)=>!b||r[key]>b[key]?r:b,null)
  const output=now?'Net electric power '+now.net_MW.toFixed(2)+' megawatts, fuel '+now.fuel_kg_s.toFixed(3)+' kilograms per second and heat rate '+now.heat_kJ_kWh.toFixed(0)+' kilojoules per kilowatt hour.':'The chosen auxiliary load leaves no net power.'
  const summary=best?'Of 331 pressure ratios, '+valid.length+' meet both constraints. The best grid point for '+(goal==='power'?'net power':'net efficiency')+' is '+best.ratio.toFixed(1)+', with '+best.net_MW.toFixed(2)+' megawatts and '+(100*best.efficiency).toFixed(2)+' percent net efficiency.':'No pressure ratio meets the output and exhaust constraints.'
  return {now,rows,best,summary,output}
 }
 if(typeof window==='undefined'){module.exports={study,base};return}
 const by=id=>document.getElementById(id)
 let result=null
 root.powerStudy=()=>result
 root.updatePlant=()=>{
  const m=root.thermoState();result=null
  if(!by('plantNow')||!m)return
  const data=Object.fromEntries(base.map(([key])=>[key,by('power-'+key).valueAsNumber]))
  const apply=by('powerApply')
  by('powerCSV').disabled=true;apply.disabled=true;by('plantBest').textContent=''
  try{
   result=study(m,data,by('powerGoal').value)
   const {now,summary,best}=result
   const cell=(label,value)=>'<div class="tile"><small>'+label+'</small><b>'+value+'</b></div>'
   by('plantNow').innerHTML=now?'<div class="tiles">'+cell('Net MW',now.net_MW.toFixed(2))+cell('Fuel · kg/s',now.fuel_kg_s.toFixed(3))+cell('Heat rate · kJ/kWh',Math.round(now.heat_kJ_kWh))+cell('Net efficiency',(100*now.efficiency).toFixed(2)+'%')+cell('Annual MWh',Math.round(now.annual_MWh).toLocaleString())+cell('Fuel · tonnes/year',Math.round(now.annual_fuel_t).toLocaleString())+'</div><p>Current ratio '+m.rp.toFixed(1)+' · exhaust '+m.t4.toFixed(1)+' K · '+(now.feasible?'inside constraints':'outside constraints')+'</p>':result.output
   by('plantBest').textContent=summary
   apply.disabled=!best;by('powerCSV').disabled=!result.rows.length
  }catch(e){by('plantNow').textContent=e.message}
 }
 root.mountPlant=()=>{
  const panel=document.createElement('article');panel.id='plantPanel'
  panel.innerHTML='<div class="line"><h2>Power and fuel</h2><button id="powerReset">Reset</button></div><p>Scale the air-standard cycle to a hypothetical plant. Each constraint applies to the pressure ratio sweep.</p><div class="powerFields">'+base.map(([k,label,v,min,max])=>'<label>'+label+'<input required step="any" type="number" id="power-'+k+'" value="'+v+'" min="'+min+'" max="'+max+'"></label>').join('')+'</div><div id="plantNow" role="status"></div><div class="row"><label>Maximize <select id="powerGoal"><option value="efficiency">Net efficiency</option><option value="power">Net power</option></select></label><button id="powerApply">Use grid point</button><button id="powerCSV">Export sweep</button></div><p id="plantBest"></p><details><summary>Energy balance and limits</summary><p>Fuel power in MW equals air flow × heat supplied per kilogram ÷ heat transfer efficiency ÷ 1,000. Divide by fuel lower heating value to get kg/s. Generator output uses air flow × net work × generator efficiency ÷ 1,000, less auxiliaries. Heat rate equals 3,600 ÷ net efficiency. Constant gas properties, steady loads, zero bleed and negligible added fuel mass are assumed.</p><p>Pressure ratios 2.0–35.0 in steps of 0.1. CSV includes positive-power points, including infeasible ones. A grid maximum is illustrative. Confirm actual compressor maps, thermal limits and controls separately.</p></details>'
  by('tc-more').prepend(panel)
  panel.addEventListener('input',root.updatePlant)
  by('powerReset').onclick=()=>{for(const [k,,v] of base)by('power-'+k).value=v;by('powerGoal').value='efficiency';root.updatePlant()}
  by('powerApply').onclick=()=>{if(!result?.best)return;by('tc-rp').value=result.best.ratio;by('tc-rp').dispatchEvent(new Event('input',{bubbles:true}))}
  by('powerCSV').onclick=()=>{
   if(!result?.rows.length)return
   const settings=Object.fromEntries(base.map(([key])=>[key,by('power-'+key).valueAsNumber]))
   const {t1,t3,eta_c,eta_t}=root.thermoState()
   const rows=result.rows.map(r=>({...r,...settings,t1,t3,eta_c,eta_t}))
   const csv=[Object.keys(rows[0]),...rows.map(Object.values)].map(row=>row.join(',')).join('\n')
   const a=document.createElement('a');a.download='brayton-sweep.csv';a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  root.updatePlant()
 }
})(typeof window!=='undefined'?window:module.exports)
