import test from 'node:test'
import assert from 'node:assert/strict'
import {bloch,gateNames,probability,qubitState,sample,simulate,transform} from '../src/utils/foundationQuantum.ts'

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} ≈ ${expected}`)
test('prepared states stay normalized and relative phase reaches the expected axis',()=>{
 const state=qubitState(90,90)
 near(state.reduce((sum,z)=>sum+probability(z),0),1)
 bloch(state).forEach((value,i)=>near(value,[0,1,0][i]))
})
test('all supported gates preserve norm; phase and rotations have the expected outcomes',()=>{
 const state=qubitState(63,29)
 for(const gate of gateNames) near(transform(state,gate,37).reduce((sum,z)=>sum+probability(z),0),1)
 near(bloch(transform(qubitState(90,0),'S',0))[1],1)
 near(bloch(transform(qubitState(0,0),'RX',90))[1],-1)
 near(probability(transform(qubitState(0,0),'X',0)[1]),1)
})
test('Bell circuit correlates both qubits and samples only supported states',()=>{
 const bell=simulate(2,[{gate:'H',target:0},{gate:'CNOT',target:1,control:0}])
 bell.map(probability).forEach((value,i)=>near(value,[.5,0,0,.5][i]))
 assert.deepEqual(sample(bell,3,()=>.25),[3,0,0,0])
 assert.deepEqual(sample(bell,3,()=>.75),[0,0,0,3])
})
test('CNOT supports reverse direction and rejects equal wire indices',()=>{
 const output=simulate(3,[{gate:'X',target:2},{gate:'CNOT',control:2,target:0}])
 near(probability(output[5]),1)
 assert.throws(()=>simulate(2,[{gate:'CNOT',control:0,target:0}]),RangeError)
})
