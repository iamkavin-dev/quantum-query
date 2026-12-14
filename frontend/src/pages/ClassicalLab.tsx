import {useEffect,useState} from 'react'
import {GraphPlot} from '../components/Visuals'
import {bitsLabel,classical} from '../utils/simulation'
import type {Graph,Row} from '../types/lab'

type Report={rows:Row[]; traces:Record<string,number[]>}
const palette=['#82ebdd','#91aaff','#f5c77b','#e5a7ed']
export default function ClassicalLab({graph}:{graph:Graph}) {
  const [seed,setSeed]=useState(42)
  const [report,setReport]=useState<Report|null>(null)
  const [frame,setFrame]=useState(100)
  const [selected,select]=useState(0)
  const running=frame<100
  useEffect(()=>{
    if(!running)return
    const timer=window.setInterval(()=>setFrame(f=>Math.min(100,f+2)),25)
    return ()=>window.clearInterval(timer)
  },[running])
  function run(){
    const traces:Record<string,number[]>={}
    const rows=classical(graph,seed,(name,value)=>(traces[name]??=[]).push(value))
    setReport({rows,traces});select(0);setFrame(window.matchMedia('(prefers-reduced-motion: reduce)').matches?100:0)
  }
  const exact=report?.rows[0]?.score??0
  const row=report?.rows[selected]
  return <><section className="title"><div className="kicker">ROOM 06 / CLASSICAL OPTIMIZATION</div><h1>Classical Lab</h1><p>Run four classical Max-Cut solvers on the active graph. Compare how they search and the best cut they find.</p></section>
  <div className="grid"><section className="card"><h2>Active graph</h2><GraphPlot graph={graph} bits={row?.bits}/><a href="#graph">Edit the graph in Graph Studio</a></section>
  <section className="card"><h2>Run comparison</h2><p>Exact enumeration checks all {2**graph.nodes} assignments. Greedy flips one node at a time; annealing can accept a worse move; random sampling tests 64 seeded assignments.</p>
    <label>Random seed<input type="number" step="1" value={seed} onChange={e=>setSeed(Number(e.target.value))}/></label>
    <button className="primary" onClick={run}>Run classical solvers</button>
  </section></div>
  {report&&<><section className="card"><h2>Best score found so far</h2><p>Each line spans that solver’s own search, not equal elapsed time. Greedy records accepted improvements; the other methods record each trial.</p>
  <svg viewBox="0 0 640 190" width="100%" role="img" aria-label="Best Max-Cut score across the progress of four classical solvers">
    <path d="M35 12v150h590" stroke="#61738a" fill="none"/>
    <text x="4" y="20" fill="#b5c7d8" fontSize="12">{Number(exact.toFixed(1))}</text><text x="15" y="165" fill="#b5c7d8" fontSize="12">0</text>
    {report.rows.map((result,i)=>{
      const values=report.traces[result.name],last=Math.max(1,values.length-1),visible=Math.floor(last*frame/100)+1
      return <polyline key={result.name} points={values.slice(0,visible).map((v,k)=>`${35+k/last*590},${162-v/(exact||1)*145}`).join(' ')} stroke={palette[i]} strokeWidth="3" fill="none"/>
    })}<text x="35" y="182" fill="#b5c7d8" fontSize="12">Start</text><text x="600" y="182" fill="#b5c7d8" fontSize="12">End</text>
  </svg><div className="actions">{report.rows.map((r,i)=><span key={r.name} style={{color:palette[i]}}>● {r.name}</span>)}</div></section>
  <section className="card"><h2>Final results</h2><div className="table-wrap"><table><thead><tr><th>Solver</th><th>Cut weight</th><th>Assignment</th><th>Fraction of optimum</th><th>Search time</th></tr></thead><tbody>{report.rows.map((r,i)=><tr key={r.name}><th scope="row"><button onClick={()=>select(i)} aria-pressed={selected===i}>{r.name}</button></th><td>{r.score.toFixed(2)}</td><td><code>{bitsLabel(r.bits,graph.nodes)}</code></td><td>{exact?(r.score/exact*100).toFixed(1)+'%':'N/A'}</td><td>{r.ms===0?'Below timer resolution':r.ms.toFixed(3)+' ms'}</td></tr>)}</tbody></table></div><p>Times exclude the shared score table and include tracing overhead. They are local browser timings, not hardware benchmarks.</p></section></>}
  </>
}
