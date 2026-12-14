import {useState} from 'react'
import {csv,qaoa} from '../utils/simulation'
import {api,apiConfigured,ApiUnavailable,errorText} from '../services/api'
import type {Graph} from '../types/lab'
export default function Research({graph}:{graph:Graph}) {
  const [rows,R]=useState<(string|number)[][]>([]),[source,S]=useState(''),[error,E]=useState(''),[busy,B]=useState(false)
  async function sweep(){
    R([]);E('');B(true)
    try{
      const data=await api<{depth:number;expected:number;best:number;optimal_sample_rate:number}[]>('/benchmark/sweep',{graph,shots:512,seed:42,noise:0})
      R(data.map(run=>[run.depth,run.expected.toFixed(4),run.best.toFixed(2),(100*run.optimal_sample_rate).toFixed(1)]));S('Qiskit Aer (measured sample rate)')
    }catch(err){
      if(err instanceof ApiUnavailable&&!apiConfigured){R([1,2,3].map(depth=>{const r=qaoa(graph,depth,512,42);return [depth,r.expected.toFixed(4),r.best.toFixed(2),(100*r.chance).toFixed(1)]}));S('Browser statevector (exact probability)')}
      else E(errorText(err))
    }finally{B(false)}
  }
  const headings=['Depth','Expected cut','Best sampled cut','Optimal outcome %']
  return <><section className="title"><div className="kicker">07 / REPRODUCE</div><h1>Research Lab</h1><p>Run the same graph at depths 1, 2, and 3 with a fixed seed of 42 and 512 shots. Compare the results without changing any other settings.</p></section><section className="card"><div className="actions"><button className="primary" disabled={busy} onClick={()=>void sweep()}>{busy?'Running…':'Run depth sweep'}</button>{rows.length>0&&<button onClick={()=>csv([headings,...rows],'depth-sweep.csv')}>Export CSV</button>}</div>{error&&<p role="alert" className="error">{error}</p>}{rows.length>0&&<p role="status">{source}</p>}{rows.length>0&&<div className="table-wrap"><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>}<p>Start with depth 1 for a baseline. Higher depth gives more adjustable parameters but is not guaranteed to improve a finite-budget search.</p></section></>
}
