import {useEffect,useState} from 'react'
import {api,ApiUnavailable,errorText,savedRun,publicDemo} from '../services/api'
import type {ServerEntry,SavedResponse} from '../services/api'
import {csv,download} from '../utils/simulation'
import {sameGraph} from '../utils/workspace'
import {GraphPlot} from '../components/Visuals'
import type {Saved} from '../types/lab'

type Choice={id:string;label:string;get:()=>Promise<Saved>}
const engine=(r:Saved)=>r.result.engine??'Browser statevector'
const format=(v:number)=>v.toFixed(2)
const comparisonRows=(a:Saved,b:Saved)=>[
 ['Engine',engine(a),engine(b)],
 ['Depth',a.depth,b.depth],
 ['Shots',a.shots,b.shots],
 ['Best sampled cut',format(a.result.best),format(b.result.best)],
 ['Expected cut',format(a.result.expected),format(b.result.expected)],
 [a.result.engine&&b.result.engine?'Optimal sample rate':!a.result.engine&&!b.result.engine?'Exact optimal probability':'Optimal outcome (different methods)',`${(100*a.result.chance).toFixed(1)}%`,`${(100*b.result.chance).toFixed(1)}%`],
]

export default function History({runs,remove}:{runs:Saved[];remove:(id:string)=>void}) {
 const [server,S]=useState<ServerEntry[]>([]),[error,E]=useState(''),[serverStatus,SS]=useState(publicDemo?'Public demo: experiments are saved privately in this browser only.':'Loading backend history…')
 const [left,L]=useState(''),[right,R]=useState(''),[pair,Pair]=useState<[Saved,Saved]|null>(null),[busy,B]=useState(false)
 useEffect(()=>{if(publicDemo)return;const c=new AbortController();void api<ServerEntry[]>('/experiments',undefined,undefined,c.signal).then(entries=>{S(entries);SS('')}).catch(err=>{
   if(c.signal.aborted)return
   if(err instanceof ApiUnavailable)SS('Backend unavailable. Browser experiments still work.')
   else {SS('Unable to load backend history.');E(errorText(err))}
 });return()=>c.abort()},[])
 const localChoices:Choice[]=runs.map((r,i)=>({id:`browser:${r.id}`,label:`Browser run ${i+1} · ${r.graph.nodes} nodes · p=${r.depth}`,get:async()=>r}))
 const serverChoices:Choice[]=server.map(entry=>({id:`api:${entry.id}`,label:`Backend #${entry.id} · ${entry.nodes} nodes · p=${entry.depth}`,get:async()=>savedRun(entry,await api<SavedResponse>('/experiments/'+entry.id))}))
 const choices=[...localChoices,...serverChoices]
 async function compare(){
   const a=choices.find(c=>c.id===left),b=choices.find(c=>c.id===right)
   if(!a||!b||a.id===b.id)return
   B(true);E('');Pair(null)
   try{Pair(await Promise.all([a.get(),b.get()]))}catch(err){E(errorText(err))}finally{B(false)}
 }
 async function exportServer(c:Choice){
   try{const run=await c.get();download(JSON.stringify(run,null,2),`experiment-${run.id}.json`)}
   catch(err){E(errorText(err))}
 }
 const comparable=pair&&sameGraph(pair[0].graph,pair[1].graph)
 return <><section className="title"><div className="kicker">WORKSPACE / RESULTS</div><h1>Experiment History</h1><p>Compare saved browser and backend runs without mixing up the graph or the measurement method.</p></section>
 <section className="card compare-panel"><div className="section-heading"><div><div className="kicker">SIDE BY SIDE</div><h2>Compare experiments</h2></div></div>
 {choices.length<2?<p>Save at least two QAOA runs to unlock comparison. {publicDemo?'Save runs in this browser.':'You can save runs in this browser or to the backend.'}</p>:<form onSubmit={e=>{e.preventDefault();void compare()}}><div className="fields"><label>Run A<select disabled={busy} value={left} onChange={e=>{L(e.target.value);Pair(null)}}><option value="">Choose a run</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label>Run B<select disabled={busy} value={right} onChange={e=>{R(e.target.value);Pair(null)}}><option value="">Choose a run</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label></div><button className="primary" disabled={busy||!left||!right||left===right}>{busy?'Loading runs…':'Compare runs'}</button></form>}
 {error&&<p className="error" role="alert">{error}</p>}
 {pair&&<div className="compare-result" aria-live="polite"><p className={comparable?'status-note':'comparison-warning'}>{comparable?'Same graph and edge weights. Scores can be compared directly.':'Different graphs or edge weights. Do not rank the raw scores against each other.'}</p>
 <div className="grid"><div className="plot-surface"><strong>Run A partition</strong><GraphPlot graph={pair[0].graph} bits={pair[0].result.bits}/></div><div className="plot-surface"><strong>Run B partition</strong><GraphPlot graph={pair[1].graph} bits={pair[1].result.bits}/></div></div>
 <div className="table-wrap"><table><thead><tr><th>Metric</th><th>Run A</th><th>Run B</th></tr></thead><tbody>{comparisonRows(...pair).map(([label,a,b])=><tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div><div className="actions"><button onClick={()=>csv([['Metric','Run A','Run B'],['Same graph',comparable?'yes':'no',''],...comparisonRows(...pair)],'experiment-comparison.csv')}>Export comparison CSV</button></div></div>}</section>
 <div className="grid"><section className="card"><h2>Browser saves</h2>{runs.length===0?<p>No browser runs saved yet.</p>:runs.map((r,i)=><article className="saved" key={r.id}><div><strong>{localChoices[i].label}</strong><p>{new Date(r.date).toLocaleString()} · best cut {format(r.result.best)}</p></div><div className="actions"><button onClick={()=>download(JSON.stringify(r,null,2),`experiment-${r.id}.json`)}>Export JSON</button><button onClick={()=>{if(window.confirm('Remove this local saved experiment?')){remove(r.id);if(left===localChoices[i].id)L('');if(right===localChoices[i].id)R('');Pair(null)}}}>Remove</button></div></article>)}</section>
 <section className="card"><h2>Backend saves</h2>{serverStatus?<p>{serverStatus}</p>:server.length===0?<p>No backend runs saved. Enable backend history before running QAOA.</p>:server.map((entry,i)=><article className="saved" key={entry.id}><div><strong>{serverChoices[i].label}</strong><p>{entry.created} UTC</p></div><button onClick={()=>void exportServer(serverChoices[i])}>Export JSON</button></article>)}</section></div></>
}
