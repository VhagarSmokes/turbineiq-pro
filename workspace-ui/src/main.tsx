import React,{useState,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {defaults,Inputs,cash,sample} from './finance'
type Key=keyof Inputs
const fields:[Key,string,number,number][]=[
 ['energy','Output per running hour · MWh',.1,1000],['tariff','Tariff · ₹/kWh',0,100],
 ['heat','Heat rate · GJ/MWh',3.6,35],['gas','Fuel price · ₹/GJ',0,5000],
 ['other','Nonfuel variable cost · ₹/kWh',0,50],['maintenance','Annual maintenance · ₹',0,1e10],
 ['hours','Scheduled hours / year',0,8760],['outage','Downtime hours / year',0,8760],['spread','Price uncertainty · ±%',0,90]]
const money=(x:number)=>'₹'+Math.round(x).toLocaleString('en-IN')
const cr=(x:number)=>'₹'+(x/1e7).toFixed(2)+' cr'
const host=window as typeof window & {
 financeSummary:()=>string, financeRecord:()=>[string,string][],labEnergy:()=>number, refreshedFinance?:()=>void
}
function App(){
 const [p,set]=useState(defaults),[empty,unset]=useState<Key[]>([]),[message,msg]=useState('')
 const valid=fields.every(([key,,min,max])=>p[key]>=min&&p[key]<=max)&&p.hours>=p.outage&&empty.length===0
 const c=cash(p),sim=useMemo(()=>sample(p),[p])
 const warning='Enter values within the indicated limits. Downtime cannot exceed scheduled hours.'
 host.financeSummary=()=>valid?'Annual scenario at '+p.energy+' MWh per running hour and '+c.netHours+' operating hours. Revenue '+money(c.revenue)+', fuel '+money(c.fuel)+', other variable cost '+money(c.otherCost)+', maintenance '+money(p.maintenance)+'. Margin after maintenance '+money(c.margin)+'. Price simulation P5 / P50 / P95 '+sim.percentiles.map(cr).join(' / ')+'.':warning
 host.financeRecord=()=>valid?fields.map(([k,label])=>[label,String(p[k])]):[]
 function useLab(){
  const energy=host.labEnergy()
  if(!(energy>=.1&&energy<=1000)){msg('Set a valid output in Scenario lab first.');return}
  set({...p,energy});unset(empty.filter(k=>k!=='energy'));msg('Copied the scenario output. This study keeps its own fuel and price assumptions.')
 }
 const amounts=[['Annual revenue',c.revenue],['Fuel expense',c.fuel],['Other variable costs',c.otherCost],['Maintenance',p.maintenance],['Margin forgone during downtime',c.lost]] as const
 return <>
 <div className="pageTitle"><div className="kicker">Annual scenario · illustrative INR</div><h1>Energy economics</h1><p>How much could one year of generation contribute after fuel, variable costs and maintenance? Change a price to see how the range shifts.</p></div>
 <div className="cols financeGrid"><article><div className="line"><h2>Assumptions</h2><button onClick={()=>{set(defaults);unset([]);msg('Defaults restored.')}}>Reset</button></div>
 <p>This independent study assumes constant hourly output. Copy only the electricity yield from Scenario lab, or enter your own.</p>
 <button className="copyOutput" onClick={useLab}>Use scenario output</button><small aria-live="polite">{message}</small>
 <div className="rates">{fields.map(([k,name,min,max])=><label key={k}>{name}<input type="number" step="any" min={min} max={max} value={empty.includes(k)?'':p[k]} onChange={e=>{unset(e.target.value===''?[...new Set([...empty,k])]:empty.filter(x=>x!==k));set({...p,[k]:+e.target.value});msg('')}}/><small>{min} – {max.toLocaleString('en-IN')}</small></label>)}</div>
 <details><summary>How to read the assumptions</summary><p>Heat rate measures fuel energy per unit of electricity. Fuel cost per MWh equals heat rate times fuel price. Tariff and nonfuel cost are per kWh, so multiply each by 1,000 for a MWh.</p></details>
 </article>
 {valid?<div className="financeCards"><article><small>Annual margin after maintenance</small><h2 className="profit">{cr(c.margin)}</h2>
 <p>{c.mwh.toLocaleString('en-IN')} MWh at {money(c.unit)} contribution per MWh</p>
 {amounts.map(([label,v])=><div className="line lineItem" key={label}><span>{label}</span><b>{money(v)}</b></div>)}
 <small>Lost contribution is already reflected in the running hours. A negative value indicates avoided losses. Excludes financing, other fixed costs, tax and emissions charges.</small>
 </article>
 <article><h2>How uncertain is the margin?</h2><p>3,000 simulated years with tariff and fuel price varying independently and uniformly within ±{p.spread}% of the selected values. Other assumptions stay fixed.</p>
 <div className="hist" role="img" aria-label="Distribution of yearly margins">{sim.counts.map((n,i)=><span key={i} title={cr(sim.low+(sim.high-sim.low)*(i+.5)/24)+' midpoint · '+n+' trials'} style={{height:100*n/Math.max(...sim.counts)+'%'}}/>)}</div>
 <div className="line"><small>{cr(sim.low)}</small><small>{cr(sim.high)}</small></div>
 <div className="quantiles">{sim.percentiles.map((v,i)=><div key={i}><small>{['5th','Median','95th'][i]}</small><b>{cr(v)}</b></div>)}</div>
 <p>{(sim.negative*100).toFixed(1)}% of these trials have a negative margin. This is a sensitivity exercise with a fixed random seed.</p>
 <div className="explainer">A 10% fuel price increase alone changes annual margin by {money(-c.fuel*.1)}. Up to ten additional downtime hours change it by {money(-Math.min(10,c.netHours)*c.unit)}.</div>
 </article></div>:<article role="alert">{warning}</article>}
 </div></>
}
createRoot(document.getElementById('finance')!).render(<App/>)
