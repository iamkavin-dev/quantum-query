import assert from 'node:assert/strict'
import {test} from 'node:test'
import {summarizeArena} from '../src/utils/arenaDecision.ts'
const row=(name,score,ms)=>({name,score,ms,bits:0})
test('chooses the fastest measured classical method reaching the quality target',()=>{
 const rows=[row('Greedy',9,2),row('Exact',10,10),row('Random',7,1),row('QAOA · best sampled',9.5,100)]
 assert.equal(summarizeArena(rows,.9).winner.name,'Greedy')
 const high=summarizeArena(rows,.96)
 assert.equal(high.winner.name,'Exact')
 assert.equal(high.simulationReached,false)
 assert.equal(high.gap,.5)
})
test('handles empty benchmarks and empty graphs without fabricated measurements',()=>{
 assert.equal(summarizeArena([],1),null)
 const summary=summarizeArena([row('Exact enumeration',0,NaN),row('QAOA',0,0)],1)
 assert.equal(summary.target,0)
 assert.equal(summary.winner,undefined)
 assert.equal(summary.simulationReached,true)
})
