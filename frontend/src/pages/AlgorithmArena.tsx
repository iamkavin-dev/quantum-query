import {useState} from 'react'
import {summarizeArena} from '../utils/arenaDecision'
import {Trace} from '../components/Visuals'
import {bitsLabel,classical,csv,qaoa} from '../utils/simulation'
import {apiConfigured,ApiUnavailable,errorText,solve,toRows} from '../services/api'
import type {Graph,Row} from '../types/lab'
type BrowserTrace={name:string; values:number[]}
function compareTraces(graph:Graph):BrowserTrace[]{
  const history:Record<string,number[]>={}
  const methods=classical(graph,42,(name,score)=>(history[name]??=[]).push(score))
  return [...methods.map(r=>({name:r.name,values:history[r.name]})),{name:'QAOA parameter optimizer',values:qaoa(graph,1,512,42).history}]
}
export default function AlgorithmArena({graph}:{graph:Graph}) {
  const [rows,S]=useState<Row[]>([]),[source,T]=useState(''),[error,E]=useState(''),[busy,B]=useState(false)
  const [traces,showTraces]=useState<BrowserTrace[]>([])
  const [target,setTarget]=useState(95),[prep,Prep]=useState<number|null>(null),[elapsed,Elapsed]=useState<number|null>(null)
  const assessment=summarizeArena(rows,target/100)
  const time=(ms:number)=>ms===0?'Below timer resolution':ms<.005?'<0.005 ms':ms.toFixed(3)+' ms'
  async function compare(){
    B(true);E('');S([]);showTraces([]);Prep(null);Elapsed(null)
    const started=performance.now()
    try{const result=await solve({graph,depth:1,shots:512,seed:42,noise:0});S(toRows(result));T(result.engine);Prep(result.classical[0]?.shared_score_table_ms??null);Elapsed(performance.now()-started)}
    catch(err){if(err instanceof ApiUnavailable&&!apiConfigured){const local=performance.now(),c=classical(graph,42,undefined,Prep),q=qaoa(graph,1,512,42);Elapsed(performance.now()-local);S([...c,{name:'QAOA · best sampled',score:q.best,bits:q.bits,ms:q.ms}]);T('Browser statevector')}else E(errorText(err))}
    finally{B(false)}
  }
  const optimal=rows[0]?.score??0
  return <><section className="title"><div className="kicker">04 / COMPARE</div><h1>Algorithm Arena</h1><p>Compare four classical baselines with a depth-1, 512-shot simulated QAOA run on the same graph.</p></section><section className="card"><div className="actions"><button className="primary" disabled={busy} onClick={()=>void compare()}>{busy?'Running…':'Run comparison'}</button>{rows.length>0&&<button onClick={()=>csv([['Method','Cut weight','Bitstring','Milliseconds','Ratio'],...rows.map(r=>[r.name,r.score,bitsLabel(r.bits,graph.nodes),r.ms,optimal?r.score/optimal:'n/a'])],'benchmark.csv')}>Export CSV</button>}</div>
  {!!rows.length&&<div className="table-wrap"><table><thead><tr><th>Method</th><th>Cut weight</th><th>Bitstring</th><th>Ratio to optimum</th><th>Time (ms)</th></tr></thead><tbody>{rows.map(r=><tr key={r.name}><td>{r.name}</td><td>{r.score.toFixed(2)}</td><td><code>{bitsLabel(r.bits,graph.nodes)}</code></td><td>{optimal?(r.score/optimal).toFixed(3):'n/a'}</td><td>{time(r.ms)}</td></tr>)}</tbody></table></div>}
  {error&&<p className="error" role="alert">{error}</p>}{source&&rows.length>0&&<p role="status">Engine: {source}</p>}<p>Timings are from the engine that ran this comparison. This test does not establish quantum advantage.</p></section>
  <section className="card"><div className="kicker">DEPLOYMENT DECISION / SAME INPUT GRAPH</div><h2>Which solver would I use?</h2>
  <p>Choose a target quality first, then compare the measured classical methods that meet it. Max-Cut is the benchmark here, not a proxy for all real-world optimization problems.</p>
  <label>Target: {target}% of exact optimum<input type="range" min="50" max="100" step="1" value={target} onChange={e=>setTarget(+e.target.value)}/></label>
  {assessment&&assessment.exact.score<=0?<p className="comparison-warning">The active graph has a zero optimum. Every feasible cut ties; add weighted edges in Graph Studio before drawing a deployment conclusion.</p>:assessment?<><dl className="stats"><div><dt>Target cut weight</dt><dd>{assessment.target.toFixed(2)}</dd></div><div><dt>Fastest qualifying classical search</dt><dd>{assessment.winner?assessment.winner.name:'None timed'}</dd></div><div><dt>Simulated QAOA vs exact</dt><dd>{assessment.gap<=1e-9?'Matched':assessment.gap.toFixed(2)+' below'}</dd></div></dl>
  <p>{assessment.winner&&<>In this run, <strong>{assessment.winner.name}</strong> met the target at <strong>{time(assessment.winner.ms)}</strong> search-only. </>}Simulated QAOA {assessment.simulationReached?'met':'missed'} it at <strong>{time(assessment.simulated.ms)}</strong> including setup, parameter search and ideal sampling.{prep!==null&&<> Classical methods shared a separately measured {time(prep)} score-table setup.</>}{elapsed!==null&&<> Whole comparison from this browser: {time(elapsed)}{source==='Browser statevector'?' (local computation)':' (includes the API request)'}.</>}</p></>:<p>Run comparison above to evaluate the current graph.</p>}
  <p><strong>Scaling:</strong> This {graph.nodes}-node demo tabulates {2**graph.nodes} assignments; adding a node doubles that table and the ideal statevector. A dense complex128 statevector alone uses {((2**graph.nodes*16)/1024).toFixed(2)} KiB here, excluding simulator overhead. These bounds are for this implementation, not every classical solver.</p>
  <p><strong>Production choice:</strong> Start with a classical heuristic that scores only the changes it tries, or a classical exact solver when you need proof of optimality. A single run is indicative, not a statistically reliable speed comparison. Validate quality on representative larger inputs and repeat timing end to end (including preparation and transport). Use QAOA here for research; a deployment decision on quantum hardware would need separate queue, execution, and error measurements.</p></section>
  <section className="card"><div className="kicker">BROWSER SIMULATION · SEED 42</div><h2>Convergence comparison</h2><p>Run the browser solvers to compare best-so-far traces. Classical panels plot the best cut found; QAOA plots the expected cut of the best parameter candidate. Counts are solver-specific and the charts have separate scales, so these are not speed or hardware comparisons.</p><button onClick={()=>showTraces(compareTraces(graph))}>Run browser convergence traces</button>
  {traces.length>0&&<div className="grid">{traces.map(({name,values})=><article className="card" key={name}><h3>{name}</h3><Trace values={values} label={name+" convergence"}/><p>{values.length} recorded points · final best {values.at(-1)?.toFixed(3)}</p></article>)}</div>}</section></>
}
