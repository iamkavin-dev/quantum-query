import {lazy,Suspense,useCallback,useEffect,useState} from 'react'
import Dashboard from './pages/Dashboard'
import {Icon} from './components/Icon'
import WorkspaceSearch from './components/WorkspaceSearch'
import {useStored} from './hooks/useStored'
import {apiConfigured,checkBackend} from './services/api'
import {triangle,validateGraph} from './utils/simulation'
import type {Graph,Saved} from './types/lab'
import './App.css'
const loaders={
 facility:()=>import('./pages/Facility'),classical:()=>import('./pages/ClassicalLab'),foundation:()=>import('./pages/FoundationLabs'),
 playground:()=>import('./pages/Playground'),
 graph:()=>import('./pages/GraphStudio'),
 qaoa:()=>import('./pages/QAOALab'),
 benchmark:()=>import('./pages/AlgorithmArena'),
 noise:()=>import('./pages/NoiseLab'),
 landscape:()=>import('./pages/Landscape'),
 research:()=>import('./pages/Research'),
 history:()=>import('./pages/History'),
 applications:()=>import('./pages/Applications'),
 hybrid:()=>import('./pages/HybridLoop'),
 vqe:()=>import('./pages/VQELab')
} as const
const Facility=lazy(loaders.facility)
const ClassicalLab=lazy(loaders.classical)
const Playground=lazy(loaders.playground)
const GraphStudio=lazy(loaders.graph)
const QAOALab=lazy(loaders.qaoa)
const AlgorithmArena=lazy(loaders.benchmark)
const NoiseLab=lazy(loaders.noise)
const Landscape=lazy(loaders.landscape)
const Research=lazy(loaders.research)
const History=lazy(loaders.history)
const Applications=lazy(loaders.applications)
const HybridLoop=lazy(loaders.hybrid)
const VQELab=lazy(loaders.vqe)
const QubitLab=lazy(()=>loaders.foundation().then(m=>({default:m.QubitLab})))
const GateLab=lazy(()=>loaders.foundation().then(m=>({default:m.GateLab})))
const EntanglementLab=lazy(()=>loaders.foundation().then(m=>({default:m.EntanglementLab})))
const CircuitLab=lazy(()=>loaders.foundation().then(m=>({default:m.CircuitLab})))
function prepareRoute(id:string){const key=['qubit','gates','entanglement','circuits'].includes(id)?'foundation':id;const load=loaders[key as keyof typeof loaders];if(load)void load().catch(()=>{/* Let Suspense surface a retry/reload if the network fails. */})}

const groups = [
 {label:'Workspace',pages:[['home','Overview','Workspace metrics'],['facility','3D Research Facility','Explore the immersive 12-lab building'],['graph','Graph Studio','Graph and edge editor'],['qaoa','QAOA Lab','Quantum Max-Cut optimization'],['benchmark','Algorithm Arena','Compare quantum and classical solvers'],['history','Experiment History','Saved runs and reports']]},
 {label:'Quantum labs',pages:[['playground','Qubit Playground','Gates and measurements'],['qubit','Qubit Lab','State preparation and measurement'],['gates','Gate Lab','Quantum gate matrices and states'],['entanglement','Entanglement Lab','Bell states and correlations'],['circuits','Circuit Lab','Interactive quantum circuit builder'],['classical','Classical Lab','Exact and heuristic graph solvers'],['hybrid','Hybrid Loop','Quantum and classical optimization loop'],['landscape','Energy Landscape','3D QAOA surface and contour'],['noise','Noise Lab','Aer quantum channels and readout errors'],['vqe','VQE Lab','Ground state energy']]},
 {label:'Research',pages:[['research','Research Lab','Depth sweeps'],['applications','Applications','Scheduling, portfolio, and routing']]},
] as const
const pages=groups.flatMap(group=>[...group.pages])
function route(){const p=window.location.hash.slice(1);return pages.some(([id])=>id===p)?p:'home'}
export default function App(){
 const [page,P]=useState(route),[storedGraph,G]=useStored<Graph>('qq.graph.v1',triangle),[runs,R]=useStored<Saved[]>('qq.runs.v1',[]),[online,O]=useState<boolean|null>(apiConfigured?null:false)
 useEffect(()=>{const listener=()=>{P(route());window.scrollTo(0,0)};window.addEventListener('hashchange',listener);return()=>window.removeEventListener('hashchange',listener)},[])
 const validGraph=validateGraph(storedGraph)
 const graph=validGraph?storedGraph:triangle
 useEffect(()=>{
   if(!apiConfigured)return
   const ctl=new AbortController()
   const refresh=()=>void checkBackend(ctl.signal).then(value=>{if(!ctl.signal.aborted)O(value)}).catch(()=>{if(!ctl.signal.aborted)O(false)})
   refresh()
   const timer=window.setInterval(refresh,15000)
   return()=>{ctl.abort();window.clearInterval(timer)}
 },[])
 const go=useCallback((id:string)=>{window.location.hash=id;window.scrollTo(0,0)},[])
 const graphKey=JSON.stringify(graph)
 const current=pages.find(([id])=>id===page)?.[1]??'Overview'
 return <div className="layout"><a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Skip to content</a>
 <aside className="sidebar"><a className="brand" href="#home"><span className="brand-mark"><Icon name="qaoa" size={20}/></span><span><strong>Quantum Query</strong><small>RESEARCH WORKSPACE</small></span></a>
 <nav aria-label="Lab pages">{groups.map(group=><div className="nav-group" key={group.label}><div className="section-label">{group.label}</div>{group.pages.map(([id,name])=><a key={id} href={`#${id}`} aria-current={page===id?'page':undefined}><Icon name={id} size={16}/>{name}</a>)}</div>)}</nav>
 <div className="sidebar-foot"><span/> EDUCATIONAL SIMULATOR</div></aside>
 <main id="main" tabIndex={-1}><header className="top"><div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{current}</strong></div><div className="top-actions"><WorkspaceSearch pages={pages} go={go}/><span className={`badge ${online?'':'badge-neutral'}`}><i/>{online?'FastAPI connected':online===null?'Checking API':apiConfigured?'API unavailable':'Browser simulation'}</span></div></header>
 <div key={page} className="qq-route-reveal">
 {!validGraph&&<section className="card comparison-warning" role="alert">The stored graph is invalid. A valid triangle is shown instead; load or create another graph in Graph Studio.</section>}
 {['classical','qaoa','benchmark','hybrid','landscape','noise','research'].includes(page)&&graph.edges.length===0&&<section className="card comparison-warning" role="status"><strong>The active graph has no edges.</strong> Every Max-Cut objective is genuinely zero. <a href="#graph">Add edges in Graph Studio</a> or <button onClick={()=>G(triangle)}>Load triangle preset</button>.</section>}
 <Suspense fallback={<section className="card qq-route-loading" role="status">Loading laboratory…</section>}>
 {page==='facility'&&<Facility go={go} online={online} prepare={prepareRoute}/>}
 {page==='qubit'&&<QubitLab/>}
 {page==='gates'&&<GateLab/>}
 {page==='entanglement'&&<EntanglementLab/>}
 {page==='circuits'&&<CircuitLab/>}
 {page==='classical'&&<ClassicalLab key={graphKey} graph={graph}/>}
 {['qubit','gates','entanglement','circuits','classical','graph','qaoa','vqe','noise','hybrid','landscape','benchmark','applications'].includes(page)&&<div className="actions"><button className="quiet" onClick={()=>go('facility')}>← Return to 3D facility</button></div>}
 {page==='home'&&<Dashboard go={go} graph={graph} runs={runs} online={online}/>}
 {page==='playground'&&<Playground/>}
 {page==='graph'&&<GraphStudio graph={graph} onChange={G}/>}
 {page==='qaoa'&&<QAOALab key={graphKey} graph={graph} onSave={run=>R([run,...runs].slice(0,50))}/>}
 {page==='benchmark'&&<AlgorithmArena key={graphKey} graph={graph}/>}
 {page==='noise'&&<NoiseLab key={graphKey} graph={graph}/>}
 {page==='landscape'&&<Landscape key={graphKey} graph={graph}/>}
 {page==='research'&&<Research key={graphKey} graph={graph}/>}
 {page==='history'&&<History runs={runs} remove={id=>R(runs.filter(r=>r.id!==id))}/>}
 {page==='applications'&&<Applications graph={graph} setGraph={G} go={go}/>}
 {page==='hybrid'&&<HybridLoop key={graphKey} graph={graph}/>}
 {page==='vqe'&&<VQELab/>}
 </Suspense></div>
 <footer>Quantum Query <span>·</span> Educational simulation. No claim of quantum advantage.</footer></main></div>
}
