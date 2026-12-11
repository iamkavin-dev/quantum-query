import {useState} from 'react'
import {csv,qaoa} from '../utils/simulation'
import type {Graph,Run} from '../types/lab'
export default function Research({graph}:{graph:Graph}) {
  const [runs,R]=useState<Run[]>([])
  const rows=runs.map((run,i)=>[i+1,run.expected.toFixed(4),run.best.toFixed(2),(100*run.chance).toFixed(1),run.ms.toFixed(2)])
  const headings=['Depth','Expected cut','Best sampled cut','P(optimal) %','Time (ms)']
  return <><section className="title"><div className="kicker">07 / REPRODUCE</div><h1>Research Lab</h1><p>Run the same graph at depths 1, 2, and 3 with a fixed seed of 42 and 512 shots. Compare the results without changing any other settings.</p></section><section className="card"><div className="actions"><button className="primary" onClick={()=>R([1,2,3].map(d=>qaoa(graph,d,512,42)))}>Run depth sweep</button>{rows.length>0&&<button onClick={()=>csv([headings,...rows],'depth-sweep.csv')}>Export CSV</button>}</div>{rows.length>0&&<div className="table-wrap"><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>}<p>Start with depth 1 for a baseline. Higher depth gives more adjustable parameters but is not guaranteed to improve a finite-budget search.</p></section></>
}
