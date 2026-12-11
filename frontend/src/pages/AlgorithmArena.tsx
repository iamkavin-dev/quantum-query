import {useState} from 'react'
import {bitsLabel,classical,csv,qaoa} from '../utils/simulation'
import type {Graph,Row} from '../types/lab'
export default function AlgorithmArena({graph}:{graph:Graph}) {
  const [rows,S]=useState<Row[]>([])
  const optimal=rows[0]?.score??0
  return <><section className="title"><div className="kicker">04 / COMPARE</div><h1>Algorithm Arena</h1><p>Compare four classical baselines with a depth-1, 512-shot simulated QAOA run on the same graph.</p></section><section className="card"><div className="actions"><button className="primary" onClick={()=>{const c=classical(graph,42),q=qaoa(graph,1,512,42);S([...c,{name:'QAOA · best sampled',score:q.best,bits:q.bits,ms:q.ms}])}}>Run comparison</button>{rows.length>0&&<button onClick={()=>csv([['Method','Cut weight','Bitstring','Milliseconds','Ratio'],...rows.map(r=>[r.name,r.score,bitsLabel(r.bits,graph.nodes),r.ms,optimal?r.score/optimal:'n/a'])],'benchmark.csv')}>Export CSV</button>}</div>
  {!!rows.length&&<div className="table-wrap"><table><thead><tr><th>Method</th><th>Cut weight</th><th>Bitstring</th><th>Ratio to optimum</th><th>Time (ms)</th></tr></thead><tbody>{rows.map(r=><tr key={r.name}><td>{r.name}</td><td>{r.score.toFixed(2)}</td><td><code>{bitsLabel(r.bits,graph.nodes)}</code></td><td>{optimal?(r.score/optimal).toFixed(3):'n/a'}</td><td>{r.ms.toFixed(2)}</td></tr>)}</tbody></table></div>}
  <p>Times are measured in this browser. This test does not establish quantum advantage.</p></section></>
}
