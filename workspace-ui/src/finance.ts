export const defaults={energy:135,tariff:5,heat:10,gas:300,other:.5,hours:8000,outage:120,maintenance:5000000,spread:15}
export type Inputs=typeof defaults
export function cash(p:Inputs) {
  const netHours=p.hours-p.outage, mwh=netHours*p.energy
  const variable=p.gas*p.heat+1000*p.other, unit=1000*p.tariff-variable
  const revenue=mwh*1000*p.tariff,fuel=mwh*p.heat*p.gas,otherCost=mwh*1000*p.other
  return {mwh,netHours,revenue,fuel,otherCost,unit,lost:p.energy*p.outage*unit,margin:mwh*unit-p.maintenance}
}
// Repeatable independent uniform draws. One price pair per simulated year.
export function sample(p:Inputs,n=3000) {
 let seed=9827
 const draw=()=>1+((seed=seed*16807%2147483647)/2147483647*2-1)*p.spread/100
 const sims=Array.from({length:n},()=>cash({...p,gas:p.gas*draw(),tariff:p.tariff*draw()}).margin).sort((a,b)=>a-b)
 const low=sims[0], high=sims[n-1],counts=Array(24).fill(0) as number[]
 for (const x of sims) counts[high===low?12:Math.min(23,Math.floor(24*(x-low)/(high-low)))]++
 return {low,high,counts,percentiles:[.05,.5,.95].map(q=>sims[Math.floor(q*n)]),negative:sims.filter(v=>v<0).length/n}
}
