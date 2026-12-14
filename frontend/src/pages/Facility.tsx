import {Component,lazy,memo,Suspense,useCallback,useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {labs} from '../utils/facility'
import type {Lab} from '../utils/facility'
import type {Mode,Quality} from '../components/facility/FacilityScene'
import './Facility.css'
const Scene=memo(lazy(()=>import('../components/facility/FacilityScene')))
const modes:{id:Mode;label:string}[]=[{id:'overview',label:'3D overview'},{id:'inspect',label:'Inspect room'},{id:'walk',label:'Walkthrough'},{id:'plan',label:'Floor plan'}]
class RenderBoundary extends Component<{children:ReactNode;onError:()=>void},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(){this.props.onError()}
 render(){return this.state.failed?<div className="fq-loader">3D is unavailable. Opening the accessible floor plan.</div>:this.props.children}
}
export default function Facility({go,online,prepare}:{go:(route:string)=>void;online:boolean|null;prepare:(route:string)=>void}){
 const [mode,setMode]=useState<Mode>('overview'),[selected,setSelected]=useState<Lab|null>(null),[qualityChoice,setQualityChoice]=useState<Quality|'auto'>('auto'),[automaticQuality,setAutomaticQuality]=useState<Quality>('balanced'),[query,setQuery]=useState(''),[reset,setReset]=useState(0),[performanceStats,setPerformanceStats]=useState({fps:0,calls:0,triangles:0}),[doors,setDoors]=useState<ReadonlySet<number>>(()=>new Set()),[location,setLocation]=useState<number|null>(null),[fullscreen,setFullscreen]=useState(false),[error,setError]=useState(false)
 const [destination,setDestination]=useState<Lab|null>(null),[departing,setDeparting]=useState(false),[inspectOnly,setInspectOnly]=useState(false)
 const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const quality=qualityChoice==='auto'?automaticQuality:qualityChoice
 const slowSamples=useRef(0)
 const viewport=useRef<HTMLDivElement>(null)
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[])
 const cancelTravel=useCallback(()=>{setDestination(null);setDeparting(false)},[])
 const ignoreSelection=useCallback(()=>{},[])
 const onEscape=useCallback(()=>{cancelTravel();setMode('overview');setSelected(null);setInspectOnly(false)},[cancelTravel])
 const onDoor=useCallback((id:number)=>setDoors(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next}),[])
 const onLocation=useCallback((id:number|null)=>setLocation(id),[])
 const onFps=useCallback((fps:number,calls:number,triangles:number)=>{
  setPerformanceStats({fps,calls,triangles})
  if(document.hidden||qualityChoice!=='auto'||destination||automaticQuality==='low'){slowSamples.current=0;return}
  slowSamples.current=fps<32?slowSamples.current+1:0
  if(slowSamples.current>=6){setAutomaticQuality('low');slowSamples.current=0}
 },[qualityChoice,destination,automaticQuality])
 const enter=useCallback((lab:Lab)=>{
  prepare(lab.route)
  if(reduced){go(lab.route);return}
  setSelected(lab);setMode(error?'plan':'inspect');setDestination(lab);setDeparting(error)
 },[error,go,prepare,reduced])
 const choose=useCallback((lab:Lab)=>{if(inspectOnly){cancelTravel();setSelected(lab);setMode(error?'plan':'inspect')}else enter(lab)},[inspectOnly,cancelTravel,error,enter])
 const onArrival=useCallback((id:number)=>{if(destination?.id===id)setDeparting(true)},[destination])
 const onError=useCallback(()=>{setError(true);setMode('plan')},[])
 useEffect(()=>{if(!destination)return
  if(reduced){go(destination.route);return}
  const timer=window.setTimeout(()=>setDeparting(true),error?0:3400)
  return()=>window.clearTimeout(timer)
 },[destination,error,reduced,go])
 useEffect(()=>{if(!destination||!departing)return;const timer=window.setTimeout(()=>go(destination.route),230);return()=>window.clearTimeout(timer)},[destination,departing,go])
 useEffect(()=>{if(!destination)return;const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')cancelTravel()};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[destination,cancelTravel])
 const switchMode=(next:Mode)=>{cancelTravel();setInspectOnly(next==='inspect');if(next==='inspect'&&!selected)setSelected(labs[0]);if(next==='overview')setSelected(null);setMode(next);setReset(v=>v+1)}
 const chooseQuality=(next:Quality|'auto')=>{setQualityChoice(next);if(next==='auto'){slowSamples.current=0;setAutomaticQuality('balanced')}}
 useEffect(()=>{const node=viewport.current;const handler=()=>setFullscreen(document.fullscreenElement===node);document.addEventListener('fullscreenchange',handler);return()=>{document.removeEventListener('fullscreenchange',handler);if(document.fullscreenElement===node)void document.exitFullscreen()}},[])
 const toggleFull=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await viewport.current?.requestFullscreen()}catch{setFullscreen(false)}}
 const capture=()=>{const el=viewport.current?.querySelector('canvas');if(el?.requestPointerLock)try{const result=el.requestPointerLock();if(result)void result.catch(()=>{})}catch{/* Drag look remains available. */}}
 const physical=mode==='walk'&&location!==null?labs.find(l=>l.id===location)??null:null
 const focus=mode==='walk'?physical:selected
 const visible=labs.filter(l=>(l.name+' '+l.group+' '+l.instrument+' '+String(l.id).padStart(2,'0')).toLowerCase().includes(query.trim().toLowerCase()))
 return <div className="fq">
 <section className="fq-intro"><div><div className="kicker"><span/> RESEARCH FACILITY / LEVEL 01</div><h1>Quantum Research Facility</h1><p>Choose any of 12 laboratories and fly directly into its interactive experiment.</p></div><div className="fq-summary"><span><i/> FACILITY ONLINE</span><b>12 <small>rooms</small></b><span>01 / ground level</span></div></section>
 <div className="fq-workspace">
 <aside className="fq-directory" aria-label="Facility laboratory directory"><div className="fq-panel-heading"><span>LAB DIRECTORY</span><small>12 / 12</small></div><label className="fq-search">Search labs<input placeholder="Name, room or instrument" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="fq-room-list">{visible.map(l=><button key={l.id} onClick={()=>choose(l)} aria-pressed={focus?.id===l.id} className="fq-room"><span className="fq-room-index" style={{color:l.color}}>{String(l.id).padStart(2,'0')}</span><span><strong>{l.name}</strong><small>{l.group}</small></span><i style={{background:l.color}}/></button>)}{!visible.length&&<p>No matching laboratories.</p>}</div></aside>
 <div className="fq-view" ref={viewport}>
 <header className="fq-toolbar"><div className="fq-tabs" aria-label="Camera mode">{modes.map(m=><button key={m.id} onClick={()=>switchMode(m.id)} disabled={error&&m.id!=='plan'} aria-pressed={mode===m.id}>{m.label}</button>)}</div><div className="fq-tools"><label>Quality<select value={qualityChoice} onChange={e=>chooseQuality(e.target.value as Quality|'auto')}><option value="auto">Adaptive</option><option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option></select></label><button onClick={()=>{cancelTravel();setReset(v=>v+1)}} aria-label="Reset camera">Reset</button><button onClick={()=>void toggleFull()}>{fullscreen?'Exit fullscreen':'Fullscreen'}</button></div></header>
 <div className="fq-stage">
 {mode==='plan'?<div className="fq-floorplan"><div className="fq-floor-caption"><span>LEVEL 01 · TOP VIEW</span><span>N ↑</span></div><div className="fq-floor-rooms">{labs.map(r=><button key={r.id} aria-label={(inspectOnly?'Inspect room ':'Enter room ')+r.id+' '+r.name} aria-pressed={focus?.id===r.id} style={{'--room-color':r.color} as React.CSSProperties} onClick={()=>choose(r)}><span>ROOM {String(r.id).padStart(2,'0')}</span><b>{r.name}</b><i/></button>)}</div><div className="fq-lobby">MAIN ENTRANCE / LOBBY</div><div className="fq-floor-caption"><span>{location?'Current location: '+(labs.find(l=>l.id===location)?.name??'Corridor'):'Current location: lobby / corridor'}</span><span>{inspectOnly?'Click a room to inspect':'Click a room to enter'}</span></div></div>:
 <RenderBoundary onError={onError}><Suspense fallback={<div className="fq-loader"><span/> Loading procedural facility…</div>}><Scene mode={mode} selected={selected} quality={quality} reset={reset} doors={doors} travel={destination!==null} reducedMotion={reduced} onArrival={onArrival} onSelect={mode==='walk'?ignoreSelection:choose} onLaunch={enter} onDoor={onDoor} onLocation={onLocation} onEscape={onEscape} onFps={onFps}/></Suspense></RenderBoundary>}
 <div className="fq-stage-tag"><span className="fq-dot"/>{modes.find(m=>m.id===mode)?.label.toUpperCase()} · LEVEL 01 {mode!=='plan'&&<small>{performanceStats.fps>0?performanceStats.fps+' FPS · last active':'Move to measure FPS'}</small>}</div>
 {mode==='walk'&&<div className="fq-walk-help"><span>W A S D · move | Drag to look | E · interact with nearest door | Esc · exit</span><button onClick={capture}>Capture mouse</button></div>}
 {mode==='inspect'&&selected&&!destination&&<div className="fq-inspect-tag">ROOM {String(selected.id).padStart(2,'0')} · {selected.name} · Click instrument to launch experiment</div>}
 {destination&&<div className={'fq-travel '+(departing?'fq-travel-depart':'')} role="status"><div className="fq-travel-card"><small>ENTERING ROOM {String(destination.id).padStart(2,'0')}</small><strong>{destination.name}</strong><div className="fq-travel-progress"/><button onClick={cancelTravel}>Cancel flight</button></div></div>}
 </div>
 <footer className="fq-stage-foot"><span>{mode==='walk'?'Doors can be opened with E when nearby.':mode==='plan'?(error?'Select a room, then launch its experiment.':'Select any room to enter its experiment.'):inspectOnly?'Click room to inspect · Click instrument to enter':'Click room to enter · Drag to orbit · Scroll to zoom'}</span><span title={performanceStats.triangles.toLocaleString()+' triangles in last rendered frame'}>{qualityChoice==='auto'?'AUTO / ':''}{quality.toUpperCase()} · {mode!=='plan'&&performanceStats.calls>0?performanceStats.calls+' draw calls':'GRAPHICS'}</span></footer>
 </div>
 </div>
 <section className="fq-inspector" aria-label="Laboratory details"><div className="fq-info"><div className="kicker">{focus?'SELECTED LAB / ROOM '+String(focus.id).padStart(2,'0'):'FACILITY OPERATIONS'}</div><h2>{focus?.name??(mode==='walk'?'Lobby / corridor':'Virtual research centre')}</h2><p>{focus?.description??'Click a room, floor-plan tile or directory entry to fly into its experiment. Choose Inspect room to explore without leaving the facility.'}</p></div><div className="fq-instrument"><span>SCIENTIFIC EQUIPMENT</span><b>{focus?.instrument??'Reception & central control'}</b><span>SIMULATION ENGINE</span><b>{focus?.engine==='FastAPI'?(online?'FastAPI connected':'FastAPI required'):focus?.engine==='Hybrid'?(online?'FastAPI / browser':'Browser fallback where available'):focus?'Browser simulation':'Local research workspace'}</b></div><div className="fq-inspector-actions">{focus&&<button className="primary" onClick={()=>enter(focus)}>Launch experiment →</button>}{mode==='inspect'&&<button onClick={()=>switchMode('overview')}>Return to facility</button>}{!focus&&<button className="primary" onClick={()=>enter(labs[0])}>Enter first room →</button>}</div></section>
 {error&&<p className="comparison-warning" role="status">WebGL could not start in this browser. The floor plan and experiment pages remain available.</p>}
 <section className="fq-operations"><div><span>RESEARCH WORKFLOW</span><b>Model → Simulate → Validate</b><p>Start with an exact or classical baseline, compare the same objective and constraints, then explore quantum parameters. Use measured solution quality and runtime before selecting a method.</p><button className="quiet" onClick={()=>enter(labs[10])}>Evaluate solver efficiency →</button></div><div><span>INTERACTIVE RENDERING</span><b>{mode==='plan'?'2D floor plan':qualityChoice==='auto'?'Adaptive graphics':quality+' graphics'}</b><p>{mode==='plan'?'No 3D rendering needed.':performanceStats.fps>0?performanceStats.fps+' FPS · '+performanceStats.calls.toLocaleString()+' draw calls · '+performanceStats.triangles.toLocaleString()+' triangles (last sample).':'Sampling live frame performance.'} Rendering pauses while the camera is still; adaptive mode reduces quality after sustained low frame rates. Experiment accuracy is unchanged.</p></div></section>
 <section className="fq-note"><strong>Scientific integrity</strong><span>All models and equipment are procedural illustrations. Experiment outputs come from the displayed browser simulator or the existing backend; they are not actual quantum hardware measurements.</span></section>
 </div>
}
