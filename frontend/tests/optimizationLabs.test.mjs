import assert from 'node:assert/strict'
import {test} from 'node:test'
import {classical,triangle,allCosts} from '../src/utils/simulation.ts'
import {relaxation} from '../src/utils/relaxation.ts'

test('Max-Cut traces are reproducible, monotonic and match final scores',()=>{
 const traces={}
 const rows=classical(triangle,42,(name,score)=>(traces[name]??=[]).push(score))
 const withoutTrace=classical(triangle,42)
 assert.equal(rows[0].score,2)
 assert.equal(traces['Exact enumeration'].length,8)
 assert.equal(traces.Annealing.length,240)
 assert.equal(traces['Random sampling'].length,64)
 rows.forEach(({name,score,bits},i)=>{
   assert.equal(traces[name].at(-1),score)
   assert.equal(score,allCosts(triangle)[bits])
   assert.equal(score,withoutTrace[i].score)
   assert.equal(bits,withoutTrace[i].bits)
   assert.ok(traces[name].every((v,k,a)=>k===0||v>=a[k-1]))
 })
})
test('amplitude damping relaxes |+⟩ to |0⟩, phase damping loses coherence only',()=>{
 assert.deepEqual(relaxation('amplitude',1),{p1:0,coherence:0,purity:1})
 assert.deepEqual(relaxation('phase',1),{p1:.5,coherence:0,purity:.5})
 assert.deepEqual(relaxation('combined',0),{p1:.5,coherence:.5,purity:1})
 assert.deepEqual(relaxation('combined',.5),{p1:.25,coherence:.25,purity:.75})
})
