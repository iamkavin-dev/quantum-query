import {useEffect,useMemo,useState} from 'react'
import {allCosts,probabilities,qaoa} from '../utils/simulation'
import {Trace} from '../components/Visuals'
import type {Graph} from '../types/lab'

export default function HybridLoop({graph}:{graph:Graph}){
 const [cursor,C]=useState(0),[playing,P]=useState(false),[pace,T]=useState(1)
 const run=useMemo(()=>qaoa(graph,1,128,42),[graph])
 const end=Math.max(0,run.history.length-1)
 const frame=Math.min(end,cursor)
 const step=end?Math.min(4,Math.floor(frame/end*5)):0
 useEffect(()=>{
  if(!playing||frame>=end)return
  const timer=window.setTimeout(()=>C(Math.min(end,frame+Math.max(1,Math.ceil(end/45)))),180/pace)
  return()=>window.clearTimeout(timer)
 },[playing,frame,end,pace])
 const costs=allCosts(graph)
 const initial=probabilities(graph,[0,0],costs).reduce((n,p,i)=>n+p*costs[i],0)
 const steps=[['Prepare','Apply Hadamard gates to put all assignments into an equal superposition.',`Initial expected cut: ${initial.toFixed(3)}`],['Encode','The cost phase changes each assignment’s phase in proportion to its cut weight.',`Optimized gamma: ${run.params[0].toFixed(3)} rad`],['Mix','Rotate each qubit about X so phases can interfere and change measurement probabilities.',`Optimized beta: ${run.params[1].toFixed(3)} rad`],['Update','A classical search tests new parameters and keeps those that increase the expected cut.',`Best expected cut: ${run.expected.toFixed(3)}`],['Measure','Sample circuit outcomes and score each partition using the original graph.',`Best sampled cut: ${run.best.toFixed(3)} from 128 shots`]]
 return <><section className="title"><div className="kicker">10 / LEARN THE LOOP</div><h1>Hybrid Loop</h1><p>Walk through a real depth-1 browser simulation on the current graph.</p></section><div className="grid"><section className="card"><div className="actions">{steps.map(([name],i)=><button key={name} aria-pressed={i===step} onClick={()=>{P(false);C(i===4?end:Math.ceil(end*i/5))}}>{i+1}. {name}</button>)}</div><div className="actions"><button className="primary" onClick={()=>{if(frame===end){C(0);P(true)}else P(!playing)}}>{frame===end?'Replay':playing?'Pause':'Play loop'}</button><button onClick={()=>{P(false);C(0)}}>Reset</button><label>Playback speed<select value={pace} onChange={e=>T(+e.target.value)}><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option></select></label></div><progress value={frame+1} max={end+1} aria-label="Optimizer replay progress"/><h2>{steps[step][0]}</h2><p>{steps[step][1]}</p><strong>{steps[step][2]}</strong></section><section className="card"><h2>Best expected cut</h2><Trace values={run.history.slice(0,frame+1)}/><p>Evaluation {frame+1} / {end+1} · Best recorded expectation: {run.history[frame].toFixed(3)}</p><p>The steps explain the workflow while playback reveals the recorded optimizer evaluations.</p><p>Parameter selection uses exact probabilities, not the final 128 measurement samples.</p></section></div></>
}
