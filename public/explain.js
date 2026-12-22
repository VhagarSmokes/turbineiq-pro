/* Single-reference Shapley attribution over the changed raw inputs.
   Every coalition is evaluated. DeltaT is always derived from the two temperatures. */
function explainPair(base, target, model, feasible = () => true) {
 const active = target.map((v,i)=>v!==base[i]?i:-1).filter(i=>i>=0)
 const n=active.length, size=1<<n
 const factorial=[1]
 for(let j=1;j<=n;j++)factorial.push(factorial.at(-1)*j)
 const outputs=[], effects=target.map(()=>0)
 for(let mask=0;mask<size;mask++){
  const row=base.slice()
  active.forEach((i,j)=>{if(mask&(1<<j))row[i]=target[i]})
  if(!feasible(row))throw Error('Some intermediate combinations fail the input checks. Try a smaller change.')
  outputs.push(model(row.concat(row[5]-row[6])))
 }
 for(let j=0;j<n;j++){
  const bit=1<<j
  for(let mask=0;mask<size;mask++)if(!(mask&bit)){
   let k=0
   for(let m=mask;m;m&=m-1)k++
   const w=factorial[k]*factorial[n-k-1]/factorial[n]
   effects[active[j]]+=w*(outputs[mask|bit]-outputs[mask])
  }
 }
 const check=outputs[0]+effects.reduce((x,y)=>x+y,0)-outputs.at(-1)
 if(!Number.isFinite(check)||Math.abs(check)>1e-7)throw Error('The contributions did not reconcile. Check the model.')
 return {original:outputs[0],scenario:outputs.at(-1),changed:active,combinations:size,effects,check}
}
function scenarioBreakdown(){
 const x=values(),out=$('editAnalysis')
 if(!valid(x))return
 try{
  const base=d.samples[idx].slice(0,9)
  const source='Case '+(idx+1)
  const reports=gases.map(k=>explainPair(base,x,row=>predict(k,row),valid))
  if(!reports[0].changed.length){out.textContent='Change a reading to compare with '+source+'.';return}
  out.innerHTML='<p>'+source+' · '+reports[0].combinations+' combinations per gas. These values explain the model change in mg/m³. They do not establish cause or safe plant settings.</p><div class="cols">'+reports.map((r,j)=>{
   const largest=Math.max(1e-10,...r.effects.map(Math.abs))
   return '<div>'+gasTitle(gases[j])+'<p>'+fmt(r.original)+' → '+fmt(r.scenario)+' mg/m³</p>'+
    r.changed.slice().sort((a,b)=>Math.abs(r.effects[b])-Math.abs(r.effects[a])).map(i=>bar(names[i],signed(r.effects[i]),100*Math.abs(r.effects[i])/largest,r.effects[i]>=0?'var(--orange)':'var(--blue)')).join('')+'</div>'
  }).join('')+'</div><button id="saveExplanation">Export contributions</button>'
  $('saveExplanation').onclick=()=>{
   const data={source,reference:base,scenario:x,features:d.features.slice(0,9),model:qualityReference.model,units:'mg/m³',CO:reports[0],NOX:reports[1]}
   const a=document.createElement('a')
   a.download='scenario-shapley.json'
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  }
 }catch(err){out.textContent=err.message}
}
if(typeof module!=='undefined') module.exports={explainPair}
