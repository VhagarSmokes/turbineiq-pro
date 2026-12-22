const profile={name:'TurbineIQ',accent:'#ffac74',bottom:14,
 intro:'Ask about recorded emissions, model accuracy, anomalies or the Brayton cycle.',
 scope:'The assistant reads historical demonstration cases and illustrative calculations. Scenario edits stay on screen. Do not describe sensitive plant data on a call.',
 examples:['NOx in case 58','Check anomalies','Cycle efficiency','Fuel flow','Best pressure ratio','Model accuracy'],
 usage:'caseNumber is optional, from 1 to 100. Only use it for recorded case questions.',
 topics:{emissions:'Recorded CO and NOx estimates versus measurements with SHAP',anomaly:'Anomaly detectors for recorded case',cycle:'Current Brayton simulation',fuel:'Energy, power and consumption at the current design',optimum:'Constrained grid choice',accuracy:'Test set model comparison',scenario:'Local scenario preview only'},
 fields:{caseNumber:{type:'integer',minimum:1,maximum:100}}}
function parse(q){
 const id=q.match(/\bcase\s*#?\s*(-?\d+)/)
 const topic=/anomal|flag|fault|unusual/.test(q)?'anomaly':/model|accuracy|mae|rmse/.test(q)?'accuracy':/optim|best pressure|best ratio/.test(q)?'optimum':/fuel|heat rate|power/.test(q)?'fuel':/cycle|efficien|thermal|net work|brayton/.test(q)?'cycle':/scenario|edited/.test(q)?'scenario':/case|emission|no[xₓ]|\bco\b|carbon|nitrogen|predict|shap/.test(q)?'emissions':''
 return id?{topic,caseNumber:Number(id[1])}:{topic}
}
function execute({topic,caseNumber}){
 if(!d?.samples)throw Error('Wait for the cases to load.')
 const n=caseNumber??idx+1,i=n-1
 const result=(text,link,source,share=true)=>({text,source,share,open:()=>{if(link==='overview'||link==='anomalies')pick(i);location.hash=link}})
 if(caseNumber&&!['emissions','anomaly'].includes(topic))throw Error('Case numbers apply only to historical measurements and flags.')
 if(topic==='emissions'){
  const lines=['CO','NOX'].map(k=>{
   const m=d[k],w=m.effects[i].map(Math.abs),j=w.indexOf(Math.max(...w))
   return (k==='CO'?'Carbon monoxide':'Nitrogen oxides')+' predicted '+m.pred[i].toFixed(2)+', measured '+m.actual[i].toFixed(2)+'. Largest attribution was '+names[j].toLowerCase()+'.'
  })
  return result('Case '+n+' in milligrams per cubic metre. '+lines.join(' '),'overview','2015 sample · model.json · SHAP')
 }
 if(topic==='anomaly'){
  const list=['Isolation Forest','Local Outlier Factor','One-class SVM'].filter((_,j)=>study.anomalies[i].flags[j])
  return result('Case '+n+'. '+(list.length?'Flagged by '+list.join(' and '):'No detector flagged this case')+'. Flags alone cannot diagnose failures.','anomalies','study.json · historical sample')
 }
 if(topic==='accuracy')return result(['CO','NOX'].map(k=>k+' mean absolute error for XGBoost was '+d[k].metrics[0].toFixed(2)+' versus '+d[k].baseline[0].toFixed(2)+' for linear regression.').join(' ')+' Units are milligrams per cubic metre.','report','2015 evaluation · 7,384 records')
 if(topic==='scenario'){
  const x=values()
  if(!valid(x))throw Error('Check the current scenario readings.')
  return result('Edited predictions in milligrams per cubic metre. CO '+scored(x,'CO').toFixed(2)+', NOx '+scored(x,'NOX').toFixed(2)+'. '+document.getElementById('notice').textContent,'lab','Scenario lab · private',false)
 }
 if(!window.thermoState())throw Error('Check the cycle inputs first.')
 if(topic==='cycle')return result(window.thermoSummary(),'thermo','Air-standard simulation')
 const plant=window.powerStudy()
 if(!plant)throw Error('Check the power inputs in Brayton cycle.')
 if(topic==='optimum')return result(plant.summary,'thermo','Pressure ratio sweep · 331 grid points')
 return result(plant.output,'thermo','Brayton simulation · lower heating value basis')
}
module.exports={profile,parse,execute}
