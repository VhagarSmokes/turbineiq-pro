import {cash,sample,defaults} from './src/finance.ts'
import assert from 'node:assert/strict'
const d=cash(defaults)
assert.equal(d.unit,1500)
assert.equal(d.margin,135*7880*1500-5000000)
assert.equal(cash({...defaults,outage:8000}).margin,-5000000)
assert.equal(cash({...defaults,tariff:0}).revenue,0)
assert.deepEqual(sample({...defaults,spread:0}).percentiles,Array(3).fill(d.margin))
assert.equal(sample(defaults).counts.reduce((x,y)=>x+y),3000)
assert.deepEqual(sample(defaults),sample(defaults))
console.log("7 finance assertions passed")
