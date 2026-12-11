import {useState} from 'react'
import {Bars,GraphPlot,Trace} from '../components/Visuals'
import {bitsLabel,qaoa} from '../utils/simulation'
import {api,apiConfigured,ApiUnavailable,errorText,solve,toRun} from '../services/api'
import type {Graph,Run,Saved} from '../types/lab'
export default function QAOALab({graph,onSave}:{graph:Graph;onSave:(s:Saved)=>void}) {
  const [depth,D]=useState(1),[shots,S]=useState(512),[seed,B]=useState(42),[run,R]=useState<{result:Run,depth:number,shots:number}|null>(null),[saved,V]=useState(false)
  const [busy,Bu]=useState(false),[error,E]=useState(''),[persist,P]=useState(false)
  async function runSimulation(){
    Bu(true);E('');V(false);R(null)
    try{
      const result=await solve({graph,depth,shots,seed,noise:0},persist)
      R({result:toRun(result),depth,shots});V(result.id!==undefined)
    }catch(err){
      if(err instanceof ApiUnavailable&&!persist) R({result:qaoa(graph,depth,shots,seed),depth,shots})
      else E(errorText(err))
    }finally{Bu(false)}
  }
  async function recommend(){try{E('');const result=await api<{depth:number;shots:number;seed:number}>('/recommend',graph);D(result.depth);S(result.shots);B(result.seed)}catch(err){E(errorText(err))}}
  return <><section className="title"><div className="kicker">03 / OPTIMIZE</div><h1>QAOA Laboratory</h1><p>Optimize the current Max-Cut graph using an ideal statevector simulation and seeded parameter search.</p></section>
  <div className="grid"><section className="card"><h2>Experiment settings</h2><p>{graph.nodes} nodes · {graph.edges.length} weighted edges</p><div className="fields"><label>Depth<select value={depth} onChange={e=>D(+e.target.value)}><option>1</option><option>2</option><option>3</option></select></label><label>Shots<select value={shots} onChange={e=>S(+e.target.value)}><option>128</option><option>512</option><option>1024</option></select></label><label>Seed<input type="number" value={seed} onChange={e=>B(+e.target.value)}/></label></div>
  {apiConfigured&&<label className="check"><input disabled={busy} type="checkbox" checked={persist} onChange={e=>P(e.target.checked)}/> Save this run to backend history</label>}
  <div className="actions"><button className="primary" disabled={busy} onClick={()=>void runSimulation()}>{busy?'Running…':'Run simulation'}</button>{apiConfigured&&<button disabled={busy} onClick={()=>void recommend()}>Suggest settings</button>}{run&&<button disabled={saved} onClick={()=>{onSave({id:crypto.randomUUID(),date:new Date().toISOString(),graph,depth:run.depth,shots:run.shots,result:run.result});V(true)}}>{saved?'Saved':'Save in this browser'}</button>}</div>
  {error&&<p role="alert" className="error">{error}</p>}{run&&<p role="status">Engine: {run.result.engine??'Browser statevector'}</p>}
  {run&&<dl className="stats"><div><dt>Best sampled cut</dt><dd>{run.result.best.toFixed(2)}</dd></div><div><dt>Expected cut</dt><dd>{run.result.expected.toFixed(3)}</dd></div><div><dt>Optimal outcome {run.result.engine?'sample rate':'probability'}</dt><dd>{(100*run.result.chance).toFixed(1)}%</dd></div></dl>}</section>
  <section className="card"><h2>{run?'Best sampled partition':'Current graph'}</h2><GraphPlot graph={graph} bits={run?.result.bits}/>{run&&<p>Bitstring <code>{bitsLabel(run.result.bits,graph.nodes)}</code> · rightmost bit is node 0.</p>}</section></div>
  {run&&<div className="grid"><section className="card"><h2>Most sampled outcomes</h2><p>Up to 12 outcomes of {run.shots} total shots.</p><Bars rows={run.result.counts}/></section><section className="card"><h2>Optimizer trace</h2><Trace values={run.result.history}/><p>Best expected cut so far, plotted by evaluation.</p><pre>{run.result.circuit??('H on all qubits → '+Array.from({length:run.depth},(_,i)=>`cost γ=${run.result.params[2*i].toFixed(3)}, mixer β=${run.result.params[2*i+1].toFixed(3)}`).join('\n→ ')+'\n→ measure')}</pre></section></div>}</>
}
