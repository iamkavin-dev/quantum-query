import assert from 'node:assert/strict'
import {test} from 'node:test'
import {allCosts,classical,generate,probabilities,qaoa,qubit,readoutNoise,triangle,validateGraph} from '../src/utils/simulation.ts'
const single = {nodes:2,edges:[{u:0,v:1,weight:1}]}
test('Bell state correlates both outcomes',()=>{
 assert.deepEqual(qubit('Bell',0).probabilities.map(({value})=>value),[.5,0,0,.5])
})
test('rotation gives expected probabilities',()=>{
 assert.ok(Math.abs(qubit('RY',90).probabilities[1].value-.5)<1e-12)
})
test('graph validation, seeded generation, and triangle optimum',()=>{
 assert.deepEqual(generate(5,.6,true,42),generate(5,.6,true,42))
 assert.equal(validateGraph({nodes:2,edges:[{u:0,v:1,weight:1},{u:1,v:0,weight:2}]}),false)
 assert.equal(classical(triangle,42)[0].score,2)
 assert.deepEqual(allCosts(single),[0,1,1,0])
})
test('statevector stays normalized and QAOA finds a single-edge optimal cut',()=>{
 const p=probabilities(single,[.7,.4,.3,.5])
 assert.ok(Math.abs(p.reduce((n,v)=>n+v,0)-1)<1e-12)
 const result=qaoa(single,1,512,42)
 assert.equal(result.best,1)
 assert.ok(result.chance>.95)
 assert.deepEqual(result.counts,qaoa(single,1,512,42).counts)
})
test('100% unbiased readout at flip rate 0.5 has half probability of a cut',()=>{
 assert.ok(Math.abs(readoutNoise(single,[.7,.4],.5).chance-.5)<1e-12)
})

const {applyEdge,sameGraph}=await import('../src/utils/workspace.ts')
test('edge editing changes a weight without adding a duplicate',()=>{
 const edited=applyEdge(triangle,{u:1,v:0,weight:4},'0:1')
 assert.equal(edited.edges.length,triangle.edges.length)
 assert.equal(edited.edges[0].weight,4)
 assert.equal(triangle.edges[0].weight,1)
 assert.throws(()=>applyEdge(edited,{u:1,v:0,weight:2},null),/already exists/)
 assert.throws(()=>applyEdge(edited,{u:0,v:0,weight:2},null),/different nodes/)
})
test('comparison detects equal undirected graphs and weight differences',()=>{
 const other={nodes:triangle.nodes,edges:[...triangle.edges].reverse().map(e=>({u:e.v,v:e.u,weight:e.weight}))}
 assert.ok(sameGraph(triangle,other))
 assert.equal(sameGraph(triangle,applyEdge(other,{u:0,v:1,weight:2},'0:1')),false)
})
