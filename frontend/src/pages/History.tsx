import {useEffect,useState} from 'react'
import {api,ApiUnavailable,errorText,savedRun} from '../services/api'
import type {ServerEntry,SavedResponse} from '../services/api'
import {download} from '../utils/simulation'
import type {Saved} from '../types/lab'
export default function History({runs,remove}:{runs:Saved[];remove:(id:string)=>void}) {
  const [server,S]=useState<ServerEntry[]>([]),[error,E]=useState('')
  useEffect(()=>{const c=new AbortController();void api<ServerEntry[]>('/experiments',undefined,undefined,c.signal).then(S).catch(err=>{
    if(!(err instanceof ApiUnavailable)&&err.name!=='AbortError') E(errorText(err))
  });return()=>c.abort()},[])
  async function exportServer(entry:ServerEntry){
    try{const data=await api<SavedResponse>('/experiments/'+entry.id);download(JSON.stringify(savedRun(entry,data),null,2),`experiment-${entry.id}.json`)}
    catch(err){E(errorText(err))}
  }
  return <><section className="title"><div className="kicker">08 / RESULTS</div><h1>Experiment History</h1><p>Browser saves stay in this browser. Backend saves use the local SQLite database.</p></section><section className="card">
    {runs.length===0?<p>No saved runs yet. Run QAOA and choose Save run.</p>:runs.map(r=><article className="saved" key={r.id}><div><strong>Max-Cut · {r.graph.nodes} nodes · depth {r.depth}</strong><p>{new Date(r.date).toLocaleString()} · best cut {r.result.best.toFixed(2)} · {r.shots} shots</p></div><div className="actions"><button onClick={()=>download(JSON.stringify(r,null,2),`experiment-${r.id}.json`)}>Export JSON</button><button onClick={()=>{if(window.confirm('Remove this local saved experiment?'))remove(r.id)}}>Remove</button></div></article>)}</section>
   <section className="card"><h2>Backend history</h2>{error&&<p className="error" role="alert">{error}</p>}
   {server.length===0&&<p>No backend runs loaded. To add one, enable backend history before running QAOA.</p>}
   {server.map(entry=><article className="saved" key={entry.id}><div><strong>Experiment {entry.id} · {entry.nodes} nodes · depth {entry.depth}</strong><p>{entry.created} UTC</p></div><div className="actions"><button onClick={()=>void exportServer(entry)}>Export JSON</button></div></article>)}</section></>
}
