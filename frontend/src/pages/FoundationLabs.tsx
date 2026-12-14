import {Component,lazy,Suspense,useId,useState} from 'react'
import type {ReactNode} from 'react'
import {Bars} from '../components/Visuals'
import {bloch,gateNames,matrix,probability,qubitState,sample,simulate,transform} from '../utils/foundationQuantum'
import type {Complex,Gate,Operation} from '../utils/foundationQuantum'
import './FoundationLabs.css'
const Bloch3D=lazy(()=>import('./Bloch3D'))
class BlochBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}};render(){return this.state.failed?this.props.fallback:this.props.children}}

const fmt=(n:number)=>Math.abs(n)<.0005?'0':Number(n.toFixed(3)).toString()
const amp=([r,i]:Complex)=>Math.abs(i)<.0005?fmt(r):Math.abs(r)<.0005?fmt(i)+'i':fmt(r)+(i>=0?' + ':' − ')+fmt(Math.abs(i))+'i'
const labels=(length:number)=>Array.from({length},(_,i)=>i.toString(2).padStart(Math.log2(length),'0'))
function Heading({number,name,children}:{number:string;name:string;children:ReactNode}){
 return <section className="title"><div className="kicker">FACILITY / ROOM {number}</div><h1>{name}</h1><p>{children}</p></section>
}
function Slider({label,value,set,min=0,max=360}:{label:string;value:number;set:(n:number)=>void;min?:number;max?:number}){
 return <label>{label}: {value}°<input type="range" min={min} max={max} value={value} onChange={e=>set(+e.target.value)}/></label>
}
function Bloch({state,title}:{state:Complex[];title:string}){
 const [yaw,rotate]=useState(28),[pitch,tilt]=useState(20),[webgl,setWebgl]=useState(false)
 const uid=useId()
 const y=yaw*Math.PI/180,p=pitch*Math.PI/180
 const P=([x,a,z]:number[])=>{
  const depth=x*Math.sin(y)+a*Math.cos(y)
  return [110+75*(x*Math.cos(y)-a*Math.sin(y)),110-75*(z*Math.cos(p)-depth*Math.sin(p))]
 }
 const v=bloch(state), tip=P(v)
 const loops=[(t:number)=>[Math.cos(t),Math.sin(t),0],(t:number)=>[Math.cos(t),0,Math.sin(t)],(t:number)=>[0,Math.cos(t),Math.sin(t)]]
 const projection=<svg viewBox="0 0 220 220" role="img" aria-label={'Bloch vector '+v.map(fmt).join(', ')}>
  <defs><radialGradient id={uid} cx="32%" cy="25%"><stop stopColor="#244968"/><stop offset="1" stopColor="#0e1728"/></radialGradient></defs>
  <circle cx="110" cy="110" r="75" fill={'url(#'+uid+')'} stroke="#6599b9"/>
  {loops.map((f,i)=><polygon key={i} points={Array.from({length:64},(_,j)=>P(f(j*Math.PI/32)).join(',')).join(' ')} fill="none" stroke="#496884" strokeDasharray={i===0?'4 4':undefined}/>)}
  {[[1,0,0],[0,1,0],[0,0,1]].map((axis,i)=>{const [x,z]=P(axis.map(n=>n*1.2)),[x0,z0]=P(axis.map(n=>-n));return <g key={i}><line x1={x0} y1={z0} x2={x} y2={z} stroke="#7095a9"/><text x={x} y={z} fill="#c5dff1" fontSize="12">{'XYZ'[i]}</text></g>})}
  <line x1="110" y1="110" x2={tip[0]} y2={tip[1]} stroke="#87ffe1" strokeWidth="3" className="ql-vector"/><circle cx={tip[0]} cy={tip[1]} r="5" fill="#87ffe1" className="ql-vector"/>
 </svg>
 return <div className="ql-sphere"><h3>{title}</h3><div className="actions"><button aria-pressed={!webgl} onClick={()=>setWebgl(false)}>Projection</button><button aria-pressed={webgl} onClick={()=>setWebgl(true)}>Interactive 3D</button></div>{webgl?<BlochBoundary fallback={projection}><Suspense fallback={<p>Loading 3D sphere…</p>}><Bloch3D vector={v}/></Suspense></BlochBoundary>:projection}<p>⟨X,Y,Z⟩: ({v.map(fmt).join(', ')})</p>
 {webgl?<p>Drag to rotate; scroll to zoom. X (blue), Y (amber), Z (green).</p>:<div className="fields"><Slider label="View rotation" value={yaw} set={rotate} min={-180} max={180}/><Slider label="View tilt" value={pitch} set={tilt} min={-75} max={75}/></div>}</div>
}
function Readout({state,counts}:{state:Complex[];counts?:number[]}){
 const keys=labels(state.length)
 return <section className="card"><h2>Statevector and probabilities</h2><pre>{keys.map((k,i)=>'|'+k+'⟩  '+amp(state[i])).join('\n')}</pre>
 <Bars rows={keys.map((label,i)=>({label,value:probability(state[i])}))} percent/>
 {counts&&<><h3>Simulated shots ({counts.reduce((a,b)=>a+b,0)})</h3><Bars rows={keys.map((label,i)=>({label,value:counts[i]}))}/></>}
 </section>
}
export function QubitLab(){
 const [theta,setTheta]=useState(60),[phase,setPhase]=useState(0),[out,result]=useState<string|null>(null)
 const state=qubitState(theta,phase)
 return <><Heading number="01" name="Qubit Lab">Prepare a normalized state, explore its Bloch vector, and measure in the computational basis.</Heading>
 <div className="grid"><section className="card"><h2>Prepare |ψ⟩ = α|0⟩ + β|1⟩</h2>
 <Slider label="Amplitude split θ" value={theta} set={x=>{setTheta(x);result(null)}} max={180}/>
 <Slider label="Relative phase φ" value={phase} set={x=>{setPhase(x);result(null)}}/>
 <p>α = {amp(state[0])}; β = {amp(state[1])}. Normalization is preserved by construction.</p>
 <Bloch state={state} title="Prepared state"/>
 <button className="primary" onClick={()=>result(sample(state,1)[0]?'0':'1')}>Measure fresh qubit</button>
 {out!==null&&<p role="status">Observed |{out}⟩. The measured copy collapses to |{out}⟩.</p>}</section><Readout state={state}/></div></>
}
export function GateLab(){
 const [gate,setGate]=useState<Gate>('H'),[angle,setAngle]=useState(90),[theta,setTheta]=useState(0),[phase,setPhase]=useState(0)
 const before=qubitState(theta,phase),after=transform(before,gate,angle)
 return <><Heading number="02" name="Gate Lab">Compare the same qubit before and after a unitary transformation.</Heading>
 <section className="card"><h2>Transformation controls</h2><div className="fields">
 <label>Gate<select value={gate} onChange={e=>setGate(e.target.value as Gate)}>{gateNames.map(g=><option key={g}>{g}</option>)}</select></label>
 {gate.startsWith('R')&&<Slider label="Gate angle" value={angle} set={setAngle} min={-180} max={180}/>}
 <Slider label="Input θ" value={theta} set={setTheta} max={180}/><Slider label="Input φ" value={phase} set={setPhase}/></div>
 <div className="grid"><Bloch state={before} title="Before"/><Bloch state={after} title="After"/></div>
 <h3>{gate} matrix</h3><pre>{matrix(gate,angle).map(row=>'[ '+row.map(amp).join('    ')+' ]').join('\n')}</pre>
 </section><Readout state={after}/></>
}
const bellBase:Operation[]=[{gate:'H',target:0},{gate:'CNOT',target:1,control:0}]
export function EntanglementLab(){
 const [bell,setBell]=useState('Φ+'),[basis,setBasis]=useState('Z'),[counts,setCounts]=useState<number[]>()
 const ops=bell==='Product'?[]:[...bellBase,...(bell.startsWith('Ψ')?[{gate:'X' as const,target:1}]:[]),...(bell.endsWith('−')?[{gate:'Z' as const,target:0}]:[])]
 const prepared=simulate(2,ops), measured=simulate(2,basis==='X'?[...ops,{gate:'H',target:0},{gate:'H',target:1}]:ops)
 const correlation=probability(measured[0])+probability(measured[3])-probability(measured[1])-probability(measured[2])
 return <><Heading number="03" name="Entanglement Lab">Generate Bell states and compare two-qubit correlations in different measurement bases.</Heading>
 <div className="grid"><section className="card"><h2>Bell pair generator</h2>
 <label>Preparation<select value={bell} onChange={e=>{setBell(e.target.value);setCounts(undefined)}}>{['Φ+','Φ−','Ψ+','Ψ−','Product'].map(b=><option key={b}>{b}</option>)}</select></label>
 <p>Qubit 0 is the left bit. The preparation sequence is:</p><pre>{ops.map(o=>o.gate==='CNOT'?'CNOT q0 → q1':o.gate+' q'+o.target).join('\n')||'No gates |00⟩'}</pre>
 <p>Prepared pair: {prepared.map((z,i)=>probability(z)>.00001?amp(z)+' |'+labels(4)[i]+'⟩':null).filter(Boolean).join('  ;  ')}</p>
 <label>Measure both qubits in<select value={basis} onChange={e=>{setBasis(e.target.value);setCounts(undefined)}}><option>Z</option><option>X</option></select></label>
 <p>Exact {basis} correlation: {fmt(correlation)} (1 means always equal; −1 means always opposite).</p>
 <button className="primary" onClick={()=>setCounts(sample(measured,256))}>Sample 256 pairs</button>
 </section><Readout state={measured} counts={counts}/></div></>
}
export function CircuitLab(){
 const [n,setN]=useState(2),[ops,setOps]=useState<Operation[]>(bellBase),[gate,setGate]=useState<Operation['gate']>('H'),[target,setTarget]=useState(0),[control,setControl]=useState(1),[angle,setAngle]=useState(90)
 const [result,setResult]=useState<{state:Complex[];counts:number[]}>()
 const edit=(next:Operation[])=>{setOps(next);setResult(undefined)}
 return <><Heading number="04" name="Circuit Lab">Place gates on up to four qubits, execute the circuit, and inspect exact and sampled outcomes.</Heading>
 <div className="grid"><section className="card"><h2>Build circuit</h2><div className="fields">
 <label>Qubits<select value={n} onChange={e=>{const next=+e.target.value;setN(next);setTarget(0);setControl(1);edit(ops.filter(o=>o.target<next&&(o.control??0)<next));if(next===1&&gate==='CNOT')setGate('H')}}>{[1,2,3,4].map(q=><option key={q}>{q}</option>)}</select></label>
 <label>Gate<select value={gate} onChange={e=>setGate(e.target.value as Operation['gate'])}>{[...gateNames,...(n>1?['CNOT']:[])].map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Target<select value={target} onChange={e=>setTarget(+e.target.value)}>{Array.from({length:n},(_,q)=><option key={q} value={q}>q{q}</option>)}</select></label>
 {gate==='CNOT'&&<label>Control<select value={control} onChange={e=>setControl(+e.target.value)}>{Array.from({length:n},(_,q)=><option key={q} value={q}>q{q}</option>)}</select></label>}
 {gate.startsWith('R')&&<Slider label="Rotation angle" value={angle} set={setAngle} min={-180} max={180}/>}</div>
 <div className="actions"><button onClick={()=>edit([...ops,{gate,target,...(gate==='CNOT'?{control}:{angle})}])} disabled={ops.length>=32||(gate==='CNOT'&&target===control)}>Place gate</button>
 <button onClick={()=>edit([])} disabled={!ops.length}>Clear circuit</button><button className="primary" onClick={()=>{const state=simulate(n,ops);setResult({state,counts:sample(state,512)})}}>Run 512 shots</button></div>
 <div className="table-wrap"><table className="ql-circuit"><caption>Circuit wires · time moves left to right</caption><tbody>{Array.from({length:n},(_,q)=><tr key={q}><th scope="row">q{q}</th>{ops.map((o,i)=><td key={i}>{q===o.target?<span>{o.gate==='CNOT'?'⊕':o.gate}</span>:q===o.control?'●':'─'}</td>)}</tr>)}</tbody></table></div>
 <ol>{ops.map((o,i)=><li key={i}>{o.gate} {o.gate==='CNOT'?'q'+o.control+' → ':''}q{o.target}{o.gate.startsWith('R')?' ('+o.angle+'°)':''} <button onClick={()=>edit(ops.filter((_,j)=>i!==j))} aria-label={'Remove gate '+(i+1)}>Remove</button></li>)}</ol>
 </section>{result?<Readout state={result.state} counts={result.counts}/>:<section className="card"><h2>Results</h2><p>Run the circuit to calculate its statevector and draw 512 samples.</p></section>}</div></>
}
