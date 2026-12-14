import {Component,lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {labs} from '../utils/facility'
import type {Lab} from '../utils/facility'
import type {Mode,Quality} from '../components/facility/FacilityScene'
import './Facility.css'
const Scene=lazy(()=>import('../components/facility/FacilityScene'))
const modes:{id:Mode;label:string}[]=[{id:'overview',label:'3D overview'},{id:'inspect',label:'Inspect room'},{id:'walk',label:'Walkthrough'},{id:'plan',label:'Floor plan'}]
class RenderBoundary extends Component<{children:ReactNode;onError:()=>void},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(){this.props.onError()}
 render(){return this.state.failed?<div className="fq-loader">3D is unavailable. Opening the accessible floor plan.</div>:this.props.children}
}
export default function Facility({go,online}:{go:(route:string)=>void;online:boolean|null}){
 const [mode,setMode]=useState<Mode>('overview'),[selected,setSelected]=useState<Lab|null>(null),[quality,setQuality]=useState<Quality>('balanced'),[query,setQuery]=useState(''),[reset,setReset]=useState(0),[fps,setFps]=useState(0),[doors,setDoors]=useState<ReadonlySet<number>>(()=>new Set()),[location,setLocation]=useState<number|null>(null),[fullscreen,setFullscreen]=useState(false),[error,setError]=useState(false)
 const viewport=useRef<HTMLDivElement>(null)
 const onEscape=useCallback(()=>{setMode('overview');setSelected(null)},[])
 const onDoor=useCallback((id:number)=>setDoors(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next}),[])
 const onLocation=useCallback((id:number|null)=>setLocation(id),[])
 const onFps=useCallback((value:number)=>setFps(value),[])
 const choose=useCallback((lab:Lab)=>{setSelected(lab);setMode(error?'plan':'inspect')},[error])
 const onError=useCallback(()=>{setError(true);setMode('plan')},[])
 const switchMode=(next:Mode)=>{if(next==='inspect'&&!selected)setSelected(labs[0]);if(next==='overview')setSelected(null);setMode(next);setReset(v=>v+1)}
 useEffect(()=>{const node=viewport.current;const handler=()=>setFullscreen(document.fullscreenElement===node);document.addEventListener('fullscreenchange',handler);return()=>{document.removeEventListener('fullscreenchange',handler);if(document.fullscreenElement===node)void document.exitFullscreen()}},[])
 const toggleFull=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await viewport.current?.requestFullscreen()}catch{setFullscreen(false)}}
 const capture=()=>{const el=viewport.current?.querySelector('canvas');if(el?.requestPointerLock)try{const result=el.requestPointerLock();if(result)void result.catch(()=>{})}catch{/* Drag look remains available. */}}
 const physical=mode==='walk'&&location!==null?labs.find(l=>l.id===location)??null:null
 const focus=mode==='walk'?physical:selected
 const visible=labs.filter(l=>(l.name+' '+l.group+' '+l.instrument+' '+String(l.id).padStart(2,'0')).toLowerCase().includes(query.trim().toLowerCase()))
 return <div className="fq">
 <section className="fq-intro"><div><div className="kicker"><span/> RESEARCH FACILITY / LEVEL 01</div><h1>Quantum Research Facility</h1><p>Explore 12 laboratories, inspect equipment, and launch genuine experiments.</p></div><div className="fq-summary"><span><i/> FACILITY ONLINE</span><b>12 <small>rooms</small></b><span>01 / ground level</span></div></section>
 <div className="fq-workspace">
 <aside className="fq-directory" aria-label="Facility laboratory directory"><div className="fq-panel-heading"><span>LAB DIRECTORY</span><small>12 / 12</small></div><label className="fq-search">Search labs<input placeholder="Name, room or instrument" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="fq-room-list">{visible.map(l=><button key={l.id} onClick={()=>choose(l)} aria-pressed={focus?.id===l.id} className="fq-room"><span className="fq-room-index" style={{color:l.color}}>{String(l.id).padStart(2,'0')}</span><span><strong>{l.name}</strong><small>{l.group}</small></span><i style={{background:l.color}}/></button>)}{!visible.length&&<p>No matching laboratories.</p>}</div></aside>
 <div className="fq-view" ref={viewport}>
 <header className="fq-toolbar"><div className="fq-tabs" aria-label="Camera mode">{modes.map(m=><button key={m.id} onClick={()=>switchMode(m.id)} disabled={error&&m.id!=='plan'} aria-pressed={mode===m.id}>{m.label}</button>)}</div><div className="fq-tools"><label>Quality<select value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option></select></label><button onClick={()=>setReset(v=>v+1)} aria-label="Reset camera">Reset</button><button onClick={()=>void toggleFull()}>{fullscreen?'Exit fullscreen':'Fullscreen'}</button></div></header>
 <div className="fq-stage">
 {mode==='plan'?<div className="fq-floorplan"><div className="fq-floor-caption"><span>LEVEL 01 · TOP VIEW</span><span>N ↑</span></div><div className="fq-floor-rooms">{labs.map(r=><button key={r.id} aria-label={'Inspect room '+r.id+' '+r.name} aria-pressed={focus?.id===r.id} style={{'--room-color':r.color} as React.CSSProperties} onClick={()=>choose(r)}><span>ROOM {String(r.id).padStart(2,'0')}</span><b>{r.name}</b><i/></button>)}</div><div className="fq-lobby">MAIN ENTRANCE / LOBBY</div><div className="fq-floor-caption"><span>{location?'Current location: '+(labs.find(l=>l.id===location)?.name??'Corridor'):'Current location: lobby / corridor'}</span><span>Click a room to inspect</span></div></div>:
 <RenderBoundary onError={onError}><Suspense fallback={<div className="fq-loader"><span/> Loading procedural facility…</div>}><Scene mode={mode} selected={selected} quality={quality} reset={reset} doors={doors} onSelect={mode==='walk'?()=>{}:choose} onLaunch={lab=>go(lab.route)} onDoor={onDoor} onLocation={onLocation} onEscape={onEscape} onFps={onFps}/></Suspense></RenderBoundary>}
 <div className="fq-stage-tag"><span className="fq-dot"/>{modes.find(m=>m.id===mode)?.label.toUpperCase()} · LEVEL 01 {mode!=='plan'&&<small>{fps>0?fps+' FPS':'Measuring FPS'}</small>}</div>
 {mode==='walk'&&<div className="fq-walk-help"><span>W A S D · move | Drag to look | E · interact with nearest door | Esc · exit</span><button onClick={capture}>Capture mouse</button></div>}
 {mode==='inspect'&&selected&&<div className="fq-inspect-tag">ROOM {String(selected.id).padStart(2,'0')} · {selected.name} · Click instrument to launch experiment</div>}
 </div>
 <footer className="fq-stage-foot"><span>{mode==='walk'?'Doors can be opened with E when nearby.':mode==='plan'?(error?'Select a room, then launch its experiment.':'Select any room to open its inspection view.'):'Drag to orbit · Scroll to zoom · Right drag to pan'}</span><span>{quality.toUpperCase()} GRAPHICS</span></footer>
 </div>
 </div>
 <section className="fq-inspector" aria-label="Laboratory details"><div className="fq-info"><div className="kicker">{focus?'SELECTED LAB / ROOM '+String(focus.id).padStart(2,'0'):'FACILITY OPERATIONS'}</div><h2>{focus?.name??(mode==='walk'?'Lobby / corridor':'Virtual research centre')}</h2><p>{focus?.description??'Choose a room from the 3D facility, floor plan, or directory. Each laboratory connects to its actual experiment page. No quantum hardware or advantage is claimed.'}</p></div><div className="fq-instrument"><span>SCIENTIFIC EQUIPMENT</span><b>{focus?.instrument??'Reception & central control'}</b><span>SIMULATION ENGINE</span><b>{focus?.engine==='FastAPI'?(online?'FastAPI connected':'FastAPI required'):focus?.engine==='Hybrid'?(online?'FastAPI / browser':'Browser fallback where available'):focus?'Browser simulation':'Local research workspace'}</b></div><div className="fq-inspector-actions">{focus&&<button className="primary" onClick={()=>go(focus.route)}>Launch experiment →</button>}{mode==='inspect'&&<button onClick={()=>switchMode('overview')}>Return to facility</button>}{!focus&&<button className="primary" onClick={()=>choose(labs[0])}>Inspect first room →</button>}</div></section>
 {error&&<p className="comparison-warning" role="status">WebGL could not start in this browser. The floor plan and experiment pages remain available.</p>}
 <section className="fq-note"><strong>Scientific integrity</strong><span>All models and equipment are procedural illustrations. Experiment outputs come from the displayed browser simulator or the existing backend; they are not actual quantum hardware measurements.</span></section>
 </div>
}
