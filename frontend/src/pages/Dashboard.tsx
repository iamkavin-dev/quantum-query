import {Icon} from '../components/Icon'
import {GraphPlot} from '../components/Visuals'
import {apiConfigured,publicDemo} from '../services/api'
import type {Graph,Saved} from '../types/lab'

const modules=[
 ['graph','Graph Studio','Build and edit weighted graphs.'],
 ['benchmark','Algorithm Arena','Compare QAOA with classical baselines.'],
 ['noise','Noise Lab','Measure gate noise, damping and readout errors.'],
 ['applications','Real-world applications','Try six practical optimization case studies.'],
]
export default function Dashboard({go,graph,runs,online}:{go:(page:string)=>void;graph:Graph;runs:Saved[];online:boolean|null}) {
 const latest=runs[0]
 return <><section className="hero dashboard-hero"><div className="hero-copy"><div className="kicker"><span/> QUANTUM OPTIMIZATION LAB</div><h1>Design. Run.<br/><em>Compare.</em></h1><p>Build a graph, run a quantum experiment, and compare the results against a classical baseline.</p><div className="actions"><button className="primary" onClick={()=>go('facility')}>Enter 3D Facility <Icon name="arrow" size={16}/></button><button className="quiet" onClick={()=>go('qaoa')}>Open QAOA Lab</button></div></div>
 <div className="hero-plot"><div><span>ACTIVE GRAPH</span><span>{graph.nodes} nodes · {graph.edges.length} edges</span></div><GraphPlot graph={graph}/><div><span>MAX-CUT</span><span>{2**graph.nodes} possible assignments</span></div></div></section>
 <section className="metrics" aria-label="Workspace metrics"><div><small>Graph nodes</small><strong>{graph.nodes}</strong><span>Active workspace</span></div><div><small>Total edge weight</small><strong>{Number(graph.edges.reduce((s,e)=>s+e.weight,0).toFixed(2))}</strong><span>{graph.edges.length} weighted connections</span></div><div><small>Browser-saved runs</small><strong>{runs.length}</strong><span>Manage in Experiment History</span></div><div><small>Compute engine</small><strong className="engine-value">{online?'Qiskit Aer':online===null?'Checking…':apiConfigured?'API offline':'Browser'}</strong><span>{online?(publicDemo?'Hosted FastAPI available':'Local FastAPI available'):apiConfigured?(publicDemo?'Hosted backend unavailable':'Start the local backend'):'No cloud account required'}</span></div></section>
 <section className="dashboard-section"><div className="section-heading"><div><div className="kicker">WORKFLOWS</div><h2>Explore the lab</h2></div><button className="quiet" onClick={()=>go('playground')}>Learn the basics <Icon name="external" size={14}/></button></div><div className="module-grid">{modules.map(([id,name,desc])=><button className="card nav-card" key={id} onClick={()=>go(id)}><span className="module-icon"><Icon name={id} size={20}/></span><Icon name="arrow" size={16}/><div><h3>{name}</h3><p>{desc}</p></div></button>)}</div></section>
 <section className="card recent-run"><div><div className="kicker">EXPERIMENTS</div><h2>Recent browser activity</h2><p>{latest?`Last saved: ${latest.graph.nodes} nodes · depth ${latest.depth} · best cut ${latest.result.best.toFixed(2)}`:'Save a QAOA run to keep its settings and compare it later.'}</p></div><button onClick={()=>go('history')}>Open history <Icon name="arrow" size={15}/></button></section></>
}
