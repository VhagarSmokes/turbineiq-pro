async function loadStudio(){
 try{
  const [model,archive]=await Promise.all(['model','study'].map(async key=>{
   const r=await fetch(key+'.json')
   if(key==='model'&&r.headers.get('X-TurbineIQ')==='runs-v1'){
    try{const h=await fetch('/health',{signal:AbortSignal.timeout(2000)})
     if(h.ok)window.runService=await h.json()
    }catch{/* The static studio works without database access. */}
   }
   return r.json()
  }))
  study=archive;init(model)
 }catch(e){$('pending').textContent='Open offline.html or run preview.py. '+e.message;console.error(e)}
}
loadStudio()
