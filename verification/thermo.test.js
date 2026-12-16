const {thermoCycle:cycle}=require('../public/thermo.js'),assert=require('node:assert/strict')
const f={t1:300,t3:1400,eta_c:.84,eta_t:.88,rp:10}
assert(Math.abs(cycle(f).net-262.80416)<.001)
for(let rp=2;rp<=35;rp++){
 const ideal=cycle({...f,rp,eta_c:1,eta_t:1}), real=cycle({...f,rp})
 assert(Math.abs(ideal.efficiency-(1-rp**(-2/7)))<1e-9)
 assert(Math.abs(real.net-(real.qin-real.qout))<1e-8)
 assert(real.efficiency<ideal.efficiency)
}
assert.throws(()=>cycle({...f,rp:0}))
console.log('Brayton checks passed')
