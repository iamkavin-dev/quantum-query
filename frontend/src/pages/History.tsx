import {download} from '../utils/simulation'
import type {Saved} from '../types/lab'
export default function History({runs,remove}:{runs:Saved[];remove:(id:string)=>void}) {
  return <><section className="title"><div className="kicker">08 / RESULTS</div><h1>Experiment History</h1><p>Saved runs stay in this browser. Export a run to share its graph, settings, and results.</p></section><section className="card">
    {runs.length===0?<p>No saved runs yet. Run QAOA and choose Save run.</p>:runs.map(r=><article className="saved" key={r.id}><div><strong>Max-Cut · {r.graph.nodes} nodes · depth {r.depth}</strong><p>{new Date(r.date).toLocaleString()} · best cut {r.result.best.toFixed(2)} · {r.shots} shots</p></div><div className="actions"><button onClick={()=>download(JSON.stringify(r,null,2),`experiment-${r.id}.json`)}>Export JSON</button><button onClick={()=>{if(window.confirm('Remove this local saved experiment?'))remove(r.id)}}>Remove</button></div></article>)}</section></>
}
