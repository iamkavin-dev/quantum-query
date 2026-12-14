import assert from 'node:assert/strict'
import {test} from 'node:test'
import {nextAngles,bestTrial} from '../src/utils/hybridSearch.ts'
import {probabilities,triangle,allCosts} from '../src/utils/simulation.ts'
test('bounded deterministic proposals optimize actual circuit expectation',()=>{
 const costs=allCosts(triangle)
 function run(seed){
  const history=[]
  for(let i=0;i<24;i++){
   const a=nextAngles(history,seed,1,24)
   assert.ok(Math.abs(a.gamma)<=2*Math.PI&&Math.abs(a.beta)<=2*Math.PI)
   const p=probabilities(triangle,[a.gamma,a.beta],costs)
   history.push({...a,expected:p.reduce((s,v,j)=>s+v*costs[j],0)})
  }
  return history
 }
 const trials=run(42)
 assert.deepEqual(trials,run(42))
 assert.notDeepEqual(trials,run(77))
 assert.ok(bestTrial(trials).expected>trials[0].expected)
 assert.ok(bestTrial(trials).expected<=2+1e-9)
})

test('weighted and sub-unit inputs maintain physically correct parameter scaling',()=>{
 for(const weight of [.05,1,3]){
   const graph={nodes:2,edges:[{u:0,v:1,weight}]},costs=allCosts(graph)
   const history=[]
   for(let i=0;i<24;i++){
     const angles=nextAngles(history,42,weight,24)
     const probs=probabilities(graph,[angles.gamma,angles.beta],costs)
     history.push({...angles,expected:probs.reduce((s,v,j)=>s+v*costs[j],0)})
   }
   assert.ok(Math.abs(history[0].expected-weight/2)<1e-10)
   assert.ok(Math.abs(bestTrial(history).expected-weight)<1e-10)
 }
})
