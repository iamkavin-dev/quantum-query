import {useMemo,useState} from 'react'
import {allCosts,probabilities,qaoa} from '../utils/simulation'
import {Trace} from '../components/Visuals'
import type {Graph} from '../types/lab'

export default function HybridLoop({graph}:{graph:Graph}){
 const [step,S]=useState(0)
 const run=useMemo(()=>qaoa(graph,1,128,42),[graph])
 const costs=allCosts(graph)
 const initial=probabilities(graph,[0,0],costs).reduce((n,p,i)=>n+p*costs[i],0)
 const steps=[['Prepare','Apply Hadamard gates to put all assignments into an equal superposition.',`Initial expected cut: ${initial.toFixed(3)}`],['Encode','The cost phase changes each assignment’s phase in proportion to its cut weight.',`Optimized gamma: ${run.params[0].toFixed(3)} rad`],['Mix','Rotate each qubit about X so phases can interfere and change measurement probabilities.',`Optimized beta: ${run.params[1].toFixed(3)} rad`],['Update','A classical search tests new parameters and keeps those that increase the expected cut.',`Best expected cut: ${run.expected.toFixed(3)}`],['Measure','Sample circuit outcomes and score each partition using the original graph.',`Best sampled cut: ${run.best.toFixed(3)} out of 128 shots`]]
 return <><section className="title"><div className="kicker">10 / LEARN THE LOOP</div><h1>Hybrid Loop</h1><p>Walk through a real depth-1 browser simulation on the current graph.</p></section><div className="grid"><section className="card"><div className="actions">{steps.map(([name],i)=><button key={name} aria-pressed={i===step} onClick={()=>S(i)}>{i+1}. {name}</button>)}</div><h2>{steps[step][0]}</h2><p>{steps[step][1]}</p><strong>{steps[step][2]}</strong></section><section className="card"><h2>Best expected cut</h2><Trace values={run.history}/><p>Parameter selection uses exact probabilities, not the final 128 measurement samples.</p></section></div></>
}
