import {lazy,Suspense,useEffect,useState} from 'react'
import Dashboard from './pages/Dashboard'
import Playground from './pages/Playground'
import GraphStudio from './pages/GraphStudio'
import QAOALab from './pages/QAOALab'
import AlgorithmArena from './pages/AlgorithmArena'
import NoiseLab from './pages/NoiseLab'
import Landscape from './pages/Landscape'
import Research from './pages/Research'
import History from './pages/History'
import Applications from './pages/Applications'
import HybridLoop from './pages/HybridLoop'
import VQELab from './pages/VQELab'
import {Icon} from './components/Icon'
import WorkspaceSearch from './components/WorkspaceSearch'
import {useStored} from './hooks/useStored'
import {checkBackend} from './services/api'
import {triangle} from './utils/simulation'
import type {Graph,Saved} from './types/lab'
import './App.css'
const Facility=lazy(()=>import('./pages/Facility'))
const ClassicalLab=lazy(()=>import('./pages/ClassicalLab'))
const QubitLab=lazy(()=>import('./pages/FoundationLabs').then(m=>({default:m.QubitLab})))
const GateLab=lazy(()=>import('./pages/FoundationLabs').then(m=>({default:m.GateLab})))
const EntanglementLab=lazy(()=>import('./pages/FoundationLabs').then(m=>({default:m.EntanglementLab})))
const CircuitLab=lazy(()=>import('./pages/FoundationLabs').then(m=>({default:m.CircuitLab})))

const groups = [
 {label:'Workspace',pages:[['home','Overview','Workspace metrics'],['facility','3D Research Facility','Explore the immersive 12-lab building'],['graph','Graph Studio','Graph and edge editor'],['qaoa','QAOA Lab','Quantum Max-Cut optimization'],['benchmark','Algorithm Arena','Compare quantum and classical solvers'],['history','Experiment History','Saved runs and reports']]},
 {label:'Quantum labs',pages:[['playground','Qubit Playground','Gates and measurements'],['qubit','Qubit Lab','State preparation and measurement'],['gates','Gate Lab','Quantum gate matrices and states'],['entanglement','Entanglement Lab','Bell states and correlations'],['circuits','Circuit Lab','Interactive quantum circuit builder'],['classical','Classical Lab','Exact and heuristic graph solvers'],['hybrid','Hybrid Loop','Quantum and classical optimization loop'],['landscape','Energy Landscape','Parameter heatmap'],['noise','Noise Lab','Readout error and mitigation'],['vqe','VQE Lab','Ground state energy']]},
 {label:'Research',pages:[['research','Research Lab','Depth sweeps'],['applications','Applications','Scheduling, portfolio, and routing']]},
] as const
const pages=groups.flatMap(group=>[...group.pages])
function route(){const p=window.location.hash.slice(1);return pages.some(([id])=>id===p)?p:'home'}
export default function App(){
 const [page,P]=useState(route),[graph,G]=useStored<Graph>('qq.graph.v1',triangle),[runs,R]=useStored<Saved[]>('qq.runs.v1',[]),[online,O]=useState<boolean|null>(null)
 useEffect(()=>{const listener=()=>{P(route());window.scrollTo(0,0)};window.addEventListener('hashchange',listener);return()=>window.removeEventListener('hashchange',listener)},[])
 useEffect(()=>{const ctl=new AbortController();void checkBackend(ctl.signal).then(O).catch(()=>{if(!ctl.signal.aborted)O(false)});return()=>ctl.abort()},[])
 const go=(id:string)=>{window.location.hash=id;window.scrollTo(0,0)}
 const graphKey=JSON.stringify(graph)
 const current=pages.find(([id])=>id===page)?.[1]??'Overview'
 return <div className="layout"><a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Skip to content</a>
 <aside className="sidebar"><a className="brand" href="#home"><span className="brand-mark"><Icon name="qaoa" size={20}/></span><span><strong>Quantum Query</strong><small>RESEARCH WORKSPACE</small></span></a>
 <nav aria-label="Lab pages">{groups.map(group=><div className="nav-group" key={group.label}><div className="section-label">{group.label}</div>{group.pages.map(([id,name])=><a key={id} href={`#${id}`} aria-current={page===id?'page':undefined}><Icon name={id} size={16}/>{name}</a>)}</div>)}</nav>
 <div className="sidebar-foot"><span/> EDUCATIONAL SIMULATOR</div></aside>
 <main id="main" tabIndex={-1}><header className="top"><div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{current}</strong></div><div className="top-actions"><WorkspaceSearch pages={pages} go={go}/><span className={`badge ${online?'':'badge-neutral'}`}><i/>{online?'FastAPI connected':online===null?'Checking API':'Browser simulation'}</span></div></header>
 <Suspense fallback={<section className="card" role="status">Loading laboratory…</section>}>
 {page==='facility'&&<Facility go={go} online={online}/>}
 {page==='qubit'&&<QubitLab/>}
 {page==='gates'&&<GateLab/>}
 {page==='entanglement'&&<EntanglementLab/>}
 {page==='circuits'&&<CircuitLab/>}
 {page==='classical'&&<ClassicalLab key={graphKey} graph={graph}/>}
 {['qubit','gates','entanglement','circuits','classical','graph','qaoa','vqe','noise','hybrid','benchmark','applications'].includes(page)&&<div className="actions"><button className="quiet" onClick={()=>go('facility')}>← Return to 3D facility</button></div>}
 {page==='home'&&<Dashboard go={go} graph={graph} runs={runs} online={online}/>}
 {page==='playground'&&<Playground/>}
 {page==='graph'&&<GraphStudio graph={graph} onChange={G}/>}
 {page==='qaoa'&&<QAOALab key={graphKey} graph={graph} onSave={run=>R([run,...runs].slice(0,50))}/>}
 {page==='benchmark'&&<AlgorithmArena key={graphKey} graph={graph}/>}
 {page==='noise'&&<NoiseLab key={graphKey} graph={graph}/>}
 {page==='landscape'&&<Landscape graph={graph}/>}
 {page==='research'&&<Research key={graphKey} graph={graph}/>}
 {page==='history'&&<History runs={runs} remove={id=>R(runs.filter(r=>r.id!==id))}/>}
 {page==='applications'&&<Applications graph={graph} setGraph={G} go={go}/>}
 {page==='hybrid'&&<HybridLoop graph={graph}/>}
 {page==='vqe'&&<VQELab/>}
 </Suspense>
 <footer>Quantum Query <span>·</span> Educational simulation. No claim of quantum advantage.</footer></main></div>
}
