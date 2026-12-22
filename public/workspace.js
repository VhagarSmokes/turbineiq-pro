function constraint(x){
 if (x[0]<=-273.15||x[6]<=-273.15||x[5]<=x[6])return 'Use temperatures above absolute zero and an inlet hotter than the outlet.'
 if(x[1]<=0||x[4]<=0||x[8]<=0||x[3]<0)return 'Use positive pressures and a nonnegative filter pressure drop.'
 if(x[2]<0||x[2]>100||x[7]<0)return 'Humidity must be between 0 and 100%. Energy must be nonnegative.'
 return ''
}
function workspace(){
 const api=window.runService
 $('save').hidden=$('historyOpen').hidden=!api
 $('modeLabel').textContent=api?'Scenario database · '+api.storage:(location.protocol==='file:'?'Offline · browser storage':'Browser storage')
 $('historyOpen').onclick=()=>{$('historyPanel').showModal();listRuns()}
 const links=Array.from(document.querySelectorAll('.workstrip a'))
 function mark(){for(const a of links)if(a.hash===(location.hash||'#overview'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 window.addEventListener('hashchange',mark);mark()
}
async function listRuns(){
 const rows=$('runRows'), status=$('runStatus')
 status.textContent='Reading the latest saved scenarios…'; rows.replaceChildren()
 try{
  const res=await fetch('/runs?limit=25')
  if(!res.ok)throw Error()
  const data=await res.json()
  status.textContent=data.length?'Newest first · Up to 25 runs · CO and NOx in mg/m³':'No runs yet. Use Save run in Scenario lab.'
  for(const run of data){
   const line=document.createElement('div');line.className='runLine'
   const caption=document.createElement('small'), title=document.createElement('input')
   caption.textContent='#'+run.id+' · '+new Date(run.created).toLocaleString()+' · CO '+fmt(run.results.CO)+' / NOx '+fmt(run.results.NOX)+(run.model!==runService.model?' · Different model version':'')
   title.placeholder='Run '+run.id;title.setAttribute('aria-label','Name run '+run.id);title.value=run.label;title.maxLength=80
   line.append(caption,title)
   function add(name,action){
    const b=document.createElement('button');b.textContent=name;b.onclick=async()=>{
     b.disabled=true
     try{await action()}catch{status.textContent='Could not change this run. Check the name and connection.'}finally{b.disabled=false}
    };line.append(b)
   }
   async function change(method){
    const r=await fetch('/runs/'+run.id,{method,headers:{'Content-Type':'application/json'},body:method==='PATCH'?JSON.stringify({label:title.value}):undefined})
    if(!r.ok)throw Error()
    await listRuns()
   }
   add('Load',()=>{applyCase(run.values);$('historyPanel').close();$('receipt').textContent='Loaded run '+run.id+' using the current model.'})
   add('Rename',()=>change('PATCH'))
   add('Delete',()=>{if(confirm('Delete run '+run.id+' from the database?'))return change('DELETE')})
   rows.append(line)
  }
 }catch{status.textContent='Could not read the scenario database.'}
}
