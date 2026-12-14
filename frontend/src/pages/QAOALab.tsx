import {useMemo,useState} from 'react'
import {Bars,GraphPlot,Trace} from '../components/Visuals'
import {allCosts,bitsLabel,probabilities,qaoa} from '../utils/simulation'
import {api,apiConfigured,publicDemo,ApiUnavailable,errorText,solve,toRun} from '../services/api'
import type {Graph,Run,Saved} from '../types/lab'
function ParameterExplorer({graph}:{graph:Graph}) {
  const [gamma,G]=useState(.6),[beta,B]=useState(.35)
  const costs=useMemo(()=>allCosts(graph),[graph])
  const outcomes=useMemo(()=>{
    const p=probabilities(graph,[gamma,beta],costs)
    return {mean:p.reduce((total,v,i)=>total+v*costs[i],0),
      rows:Array.from(p,(value,i)=>({label:bitsLabel(i,graph.nodes),value}))
        .sort((a,b)=>b.value-a.value).slice(0,8)}
  },[graph,costs,gamma,beta])
  return <section className="card"><div className="kicker">IDEAL BROWSER STATEVECTOR · DEPTH 1</div><h2>Gamma and beta explorer</h2><p>Adjust the two circuit angles to see how they redistribute probability among the cuts. These exact probabilities do not change the optimizer settings above.</p>
    <div className="grid"><div>
     <label>Gamma: {gamma.toFixed(2)} rad<input type="range" min="-3.14" max="3.14" step=".01" value={gamma} onChange={e=>G(+e.target.value)}/></label>
     <label>Beta: {beta.toFixed(2)} rad<input type="range" min="-3.14" max="3.14" step=".01" value={beta} onChange={e=>B(+e.target.value)}/></label>
     <dl className="stats"><div><dt>Expected cut</dt><dd>{outcomes.mean.toFixed(3)}</dd></div></dl>
     <pre>{'H on all qubits → cost γ='+gamma.toFixed(2)+' → mixer β='+beta.toFixed(2)+' → measure'}</pre>
     <a href="#landscape">Open the energy landscape</a>
    </div><div><h3>Most probable outcomes</h3><Bars rows={outcomes.rows} percent/></div></div>
  </section>
}

export default function QAOALab({graph,onSave}:{graph:Graph;onSave:(s:Saved)=>void}) {
  const [depth,D]=useState(1),[shots,S]=useState(512),[seed,B]=useState(42),[run,R]=useState<{result:Run,depth:number,shots:number}|null>(null),[saved,V]=useState(false)
  const [busy,Bu]=useState(false),[error,E]=useState(''),[persist,P]=useState(false)
  async function runSimulation(){
    if(!Number.isInteger(seed)||seed<0||seed>2147483647){E('Use an integer seed from 0 to 2147483647.');return}
    Bu(true);E('');V(false);R(null)
    try{
      const result=await solve({graph,depth,shots,seed,noise:0},persist)
      R({result:toRun(result),depth,shots});V(result.id!==undefined)
    }catch(err){
      if(err instanceof ApiUnavailable&&!apiConfigured&&!persist) R({result:qaoa(graph,depth,shots,seed),depth,shots})
      else E(errorText(err))
    }finally{Bu(false)}
  }
  async function recommend(){try{E('');const result=await api<{depth:number;shots:number;seed:number}>('/recommend',graph);D(result.depth);S(result.shots);B(result.seed);R(null);V(false)}catch(err){E(errorText(err))}}
  return <><section className="title"><div className="kicker">03 / OPTIMIZE</div><h1>QAOA Laboratory</h1><p>Optimize the current Max-Cut graph using an ideal statevector simulation and seeded parameter search.</p></section>
  <div className="grid"><section className="card"><h2>Experiment settings</h2><p>{graph.nodes} nodes · {graph.edges.length} weighted edges</p><div className="fields"><label>Depth<select disabled={busy} value={depth} onChange={e=>{D(+e.target.value);R(null);V(false)}}><option>1</option><option>2</option><option>3</option></select></label><label>Shots<select disabled={busy} value={shots} onChange={e=>{S(+e.target.value);R(null);V(false)}}><option>128</option><option>512</option><option>1024</option></select></label><label>Seed<input type="number" min="0" max="2147483647" step="1" disabled={busy} value={seed} onChange={e=>{B(+e.target.value);R(null);V(false)}}/></label></div>
  {apiConfigured&&!publicDemo&&<label className="check"><input disabled={busy} type="checkbox" checked={persist} onChange={e=>P(e.target.checked)}/> Save this run to backend history</label>}
  <div className="actions"><button className="primary" disabled={busy} onClick={()=>void runSimulation()}>{busy?'Running…':'Run simulation'}</button>{apiConfigured&&<button disabled={busy} onClick={()=>void recommend()}>Suggest settings</button>}{run&&<button disabled={saved} onClick={()=>{onSave({id:crypto.randomUUID(),date:new Date().toISOString(),graph,depth:run.depth,shots:run.shots,result:run.result});V(true)}}>{saved?'Saved':'Save in this browser'}</button>}</div>
  {error&&<p role="alert" className="error">{error}</p>}{run&&<p role="status">Engine: {run.result.engine??'Browser statevector'}</p>}
  {run&&<dl className="stats"><div><dt>Best sampled cut</dt><dd>{run.result.best.toFixed(2)}</dd></div><div><dt>Expected cut</dt><dd>{run.result.expected.toFixed(3)}</dd></div><div><dt>Optimal outcome {run.result.engine?'sample rate':'probability'}</dt><dd>{(100*run.result.chance).toFixed(1)}%</dd></div></dl>}</section>
  <section className="card"><h2>{run?'Best sampled partition':'Current graph'}</h2><GraphPlot graph={graph} bits={run?.result.bits}/>{run&&<p>Bitstring <code>{bitsLabel(run.result.bits,graph.nodes)}</code> · rightmost bit is node 0.</p>}</section></div>
  {run&&<div className="grid"><section className="card"><h2>Most sampled outcomes</h2><p>Up to 12 outcomes of {run.shots} total shots.</p><Bars rows={run.result.counts}/></section><section className="card"><h2>Optimizer trace</h2><Trace values={run.result.history}/><p>Best expected cut so far, plotted by evaluation.</p><pre>{run.result.circuit??('H on all qubits → '+Array.from({length:run.depth},(_,i)=>`cost γ=${run.result.params[2*i].toFixed(3)}, mixer β=${run.result.params[2*i+1].toFixed(3)}`).join('\n→ ')+'\n→ measure')}</pre></section></div>}<ParameterExplorer graph={graph}/></>
}
