import {useEffect,useState} from 'react'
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
import {useStored} from './hooks/useStored'
import {checkBackend} from './services/api'
import {triangle} from './utils/simulation'
import type {Graph,Saved} from './types/lab'
import './App.css'

const pages = [
 ['home','Overview'],['playground','Qubit Playground'],['graph','Graph Studio'],['qaoa','QAOA Lab'],
 ['benchmark','Algorithm Arena'],['noise','Noise Lab'],['landscape','Energy Landscape'],
 ['research','Research Lab'],['history','History'],['applications','Applications'],
 ['hybrid','Hybrid Loop'],['vqe','VQE Lab'],
]
function route() {const p=window.location.hash.slice(1);return pages.some(([id])=>id===p)?p:'home'}
export default function App(){
 const [page,P]=useState(route),[graph,G]=useStored<Graph>('qq.graph.v1',triangle),[runs,R]=useStored<Saved[]>('qq.runs.v1',[]),[online,O]=useState(false)
 useEffect(()=>{const listener=()=>P(route());window.addEventListener('hashchange',listener);return()=>window.removeEventListener('hashchange',listener)},[])
 useEffect(()=>{const ctl=new AbortController();void checkBackend(ctl.signal).then(O).catch(()=>{});return()=>ctl.abort()},[])
 const go=(id:string)=>{window.location.hash=id;window.scrollTo(0,0)}
 const graphKey=JSON.stringify(graph)
 return <div className="layout"><aside className="sidebar"><a className="brand" href="#home"><span>◈</span><span>QUANTUM<br/><b>QUERY</b></span></a><div className="section-label">LAB WORKSPACE</div><nav aria-label="Lab pages">{pages.map(([id,name],i)=><a key={id} href={`#${id}`} aria-current={page===id?'page':undefined}><small>{String(i).padStart(2,'0')}</small>{name}</a>)}</nav><div className="sidebar-foot">SIMULATOR · NO HARDWARE</div></aside>
 <main id="main"><header className="top"><span>QUANTUM OPTIMIZATION STUDIO</span><span className="badge"><i/>{online?'FastAPI connected':'Browser simulation'}</span></header>
 {page==='home'&&<Dashboard go={go}/>}
 {page==='playground'&&<Playground/>}
 {page==='graph'&&<GraphStudio graph={graph} onChange={G}/>}
 {page==='qaoa'&&<QAOALab key={graphKey} graph={graph} onSave={run=>R([run,...runs].slice(0,50))}/>}
 {page==='benchmark'&&<AlgorithmArena key={graphKey} graph={graph}/>}
 {page==='noise'&&<NoiseLab key={graphKey} graph={graph}/>}
 {page==='landscape'&&<Landscape graph={graph}/>}
 {page==='research'&&<Research key={graphKey} graph={graph}/>}
 {page==='history'&&<History runs={runs} remove={id=>R(runs.filter(r=>r.id!==id))}/>}
 {page==='applications'&&<Applications graph={graph} go={go}/>}
 {page==='hybrid'&&<HybridLoop graph={graph}/>}
 {page==='vqe'&&<VQELab/>}
 <footer>QUANTUM QUERY <span>·</span> Educational simulation. No claim of quantum advantage.</footer></main></div>
}
