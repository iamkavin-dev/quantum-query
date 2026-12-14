import {useEffect,useMemo,useState} from 'react'
import {allCosts,bitsLabel,probabilities} from '../utils/simulation'
import {bestTrial,nextAngles} from '../utils/hybridSearch'
import type {Angles,Trial} from '../utils/hybridSearch'
import {api,apiConfigured,errorText} from '../services/api'
import type {Graph} from '../types/lab'
type Evaluation={expected:number;optimal:number;best_bits:number;best_probability:number;elapsed_ms:number;engine:string}
type Result=Trial&Evaluation
type Status='idle'|'running'|'paused'|'done'|'error'
function exactBrowser(graph:Graph,cost:number[],angles:Angles):Evaluation{
  const start=performance.now(), p=probabilities(graph,[angles.gamma,angles.beta],cost)
  const best_bits=p.reduce((best,v,i)=>v>p[best]?i:best,0)
  return {expected:p.reduce((sum,v,i)=>sum+v*cost[i],0),optimal:Math.max(...cost),best_bits,
    best_probability:p[best_bits],elapsed_ms:performance.now()-start,engine:'Browser exact statevector'}
}
function HistoryPlot({results,budget,optimal}:{results:Result[];budget:number;optimal:number}){
  const y=(v:number)=>145-112*v/(optimal||1)
  const x=(i:number)=>57+342*i/(budget-1)
  const bestValues=results.reduce<number[]>((out,r)=>{out.push(Math.max(out.at(-1)??0,r.expected));return out},[])
  const curve=bestValues.map((b,i)=>x(i)+","+y(b)).join(" ")
  return <svg className="trace" viewBox="0 0 430 183" role="img" aria-label="Live convergence: current and best expected cut by evaluation">
    <path d="M57 26V145H399 M57 89H399 M57 33H399" fill="none" stroke="#41566a"/>
    <g fill="#a4b9cc" fontSize="11"><text x="49" y="148" textAnchor="end">0</text><text x="49" y="92" textAnchor="end">{+(optimal/2).toFixed(2)}</text><text x="49" y="36" textAnchor="end">{+optimal.toFixed(2)}</text><text x="57" y="165" textAnchor="middle">1</text><text x="399" y="165" textAnchor="middle">{budget}</text><text x="228" y="174" textAnchor="middle">Evaluation</text></g>
    <polyline points={curve} stroke="#78e0cb" strokeWidth="2.5" fill="none"/>
    {results.map((r,i)=><circle key={i} cx={x(i)} cy={y(r.expected)} r={i===results.length-1?4:2.5} fill="#f4b37a"><title>{`Evaluation ${i+1}: expected cut ${r.expected.toFixed(3)}`}</title></circle>)}
  </svg>
}
export default function HybridLoop({graph}:{graph:Graph}){
  return <Experiment key={JSON.stringify(graph)} graph={graph}/>
}
function Experiment({graph}:{graph:Graph}){
  const [results,setResults]=useState<Result[]>([]),[status,setStatus]=useState<Status>('idle')
  const [budget,setBudget]=useState(24),[seed,setSeed]=useState(42),[pace,setPace]=useState(1)
  const [engine,setEngine]=useState<'qiskit'|'browser'>(apiConfigured?'qiskit':'browser')
  const [error,setError]=useState(''),[checking,setChecking]=useState(false)
  const costs=useMemo(()=>allCosts(graph),[graph]),optimal=Math.max(...costs)
  const maxWeight=Math.max(.01,...graph.edges.map(e=>e.weight))
  const best=bestTrial(results), current=results.at(-1), count=results.length
  const locked=status==='paused'||status==='running'
  useEffect(()=>{
    if(status!=='running')return
    const ctl=new AbortController()
    const params=nextAngles(results,seed,maxWeight,budget)
    const timer=window.setTimeout(async()=>{
      if(ctl.signal.aborted)return
      setChecking(true)
      const timeout=AbortSignal.timeout(8000)
      try{
        const result=engine==='qiskit'
          ?await api<Evaluation>('/hybrid/evaluate',{graph,...params},undefined,AbortSignal.any([ctl.signal,timeout]))
          :exactBrowser(graph,costs,params)
        if(ctl.signal.aborted)return
        if (!Number.isFinite(result.expected) || !Number.isFinite(result.optimal) || !Number.isFinite(result.best_probability) ||
            !Number.isFinite(result.elapsed_ms) || !Number.isInteger(result.best_bits) || typeof result.engine!=='string')
          throw new Error('The simulator returned an invalid circuit result.')
        setResults([...results,{...params,...result}])
        try {localStorage.setItem('qq.hybrid.position.v1',JSON.stringify({graph,...params,expected:result.expected}))} catch {/* Storage may be unavailable. */}
        setChecking(false)
        if(results.length+1>=budget)setStatus('done')
      }catch(e){
        if(!ctl.signal.aborted){setError(timeout.aborted?'The simulator took too long. Retry, or select the browser engine.':errorText(e));setStatus('error')}
      }finally{if(!ctl.signal.aborted)setChecking(false)}
    },220/pace)
    return()=>{ctl.abort();window.clearTimeout(timer)}
  },[status,results,budget,seed,maxWeight,graph,costs,engine,pace])
  function start(){reset();setStatus('running')}
  function reset(){setStatus('idle');setResults([]);setError('');setChecking(false);try{localStorage.removeItem('qq.hybrid.position.v1')}catch{/* Storage may be unavailable. */}}
  return <><section className="title"><div className="kicker">10 / LIVE OPTIMIZATION</div><h1>Hybrid Loop</h1><p>A classical search proposes circuit angles. An exact depth-1 QAOA simulation scores each candidate, then the optimizer uses the results to propose the next one.</p></section>
  <div className="grid"><section className="card"><h2>Experiment controls</h2><p>{graph.nodes} nodes · {graph.edges.length} weighted edges · <a href="#graph">Change graph in Graph Studio</a></p>
  <div className="fields"><label>Engine<select disabled={locked} value={engine} onChange={e=>{reset();setEngine(e.target.value as typeof engine)}}>{apiConfigured&&<option value="qiskit">Qiskit exact statevector</option>}<option value="browser">Browser exact statevector</option></select></label>
  <label>Evaluation budget<select disabled={locked} value={budget} onChange={e=>{reset();setBudget(+e.target.value)}}>{[12,24,40,60].map(v=><option key={v}>{v}</option>)}</select></label>
  <label>Seed<input disabled={locked} type="number" min="0" max="2147483647" step="1" value={seed} onChange={e=>{reset();setSeed(Math.max(0,Math.min(2147483647,Math.trunc(+e.target.value)||0)))}}/></label>
  <label>Update pace<select value={pace} onChange={e=>setPace(+e.target.value)}><option value="0.5">Slow</option><option value="1">Normal</option><option value="2">Fast</option></select></label></div>
  <div className="actions"><button className="primary" disabled={!graph.edges.length} onClick={()=>{
    if(status==='running'){setStatus('paused');setChecking(false)}
    else if(status==='paused'){setStatus('running')}
    else start()
  }}>{status==='running'?'Pause':status==='paused'?'Resume':count||status==='error'?'Rerun':'Start optimization'}</button>
  <button onClick={reset} disabled={status==='idle'}>Reset</button></div>
  <progress aria-label="Optimization progress"  value={count} max={budget}/><p role="status">{status==='idle'?'Ready to evaluate circuit candidates.':status==='paused'?'Paused.':status==='done'?'Budget complete.':status==='error'?'Evaluation stopped.':checking?'Evaluating candidate…':'Preparing next candidate…'} {count} / {budget} evaluations</p>
  {error&&<p role="alert" className="error">{error}{engine==='qiskit'?' You can retry or choose Browser exact statevector.':''}</p>}
  </section><section className="card"><h2>Live convergence</h2>
  {current?<><HistoryPlot results={results} budget={budget} optimal={optimal}/>
    <p><span style={{color:'#78e0cb'}}>━ Best so far</span> · <span style={{color:'#f4b37a'}}>● Each evaluated candidate</span></p>
    <dl className="stats"><div><dt>Current expected cut</dt><dd>{current.expected.toFixed(3)}</dd></div><div><dt>Best expected cut</dt><dd>{best?.expected.toFixed(3)}</dd></div><div><dt>Exact Max-Cut optimum</dt><dd>{optimal.toFixed(3)}</dd></div><div><dt>Current gamma</dt><dd>{current.gamma.toFixed(3)} rad</dd></div><div><dt>Current beta</dt><dd>{current.beta.toFixed(3)} rad</dd></div></dl>
    <p>Most probable current assignment: <code>{bitsLabel(current.best_bits,graph.nodes)}</code> ({(100*current.best_probability).toFixed(1)}%). {current.engine} · {current.elapsed_ms.toFixed(2)} ms for this evaluation, excluding network delay.</p>
    </>:<p>Start the optimizer to plot actual circuit evaluations. No results are shown until a candidate has been scored.</p>}
    <p>Exact expected cut is a probability-weighted average, not the best sampled outcome or a claim about quantum hardware speed.</p>
  </section></div></>
}
