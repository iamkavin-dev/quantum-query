import {useState} from 'react'
import {Bars} from '../components/Visuals'
import {qubit} from '../utils/simulation'

export default function Playground() {
  const [gate,setGate]=useState('Bell'),[angle,setAngle]=useState(90)
  const result=qubit(gate,angle)
  const radians=angle*Math.PI/180
  const x=gate==='H'?1:gate==='RY'?Math.sin(radians):0
  const y=gate==='RX'?-Math.sin(radians):0
  const z=1-2*(result.probabilities.find(row=>row.label==='1')?.value ?? 0)
  return <><section className="title"><div className="kicker">01 / FOUNDATIONS</div><h1>Qubit Playground</h1><p>Start in |0〉, apply a gate, and inspect exact measurement probabilities.</p></section>
  <div className="grid"><section className="card"><h2>Circuit</h2><label>Gate or preset<select value={gate} onChange={e=>setGate(e.target.value)}>{['Bell','I','X','Y','Z','H','RX','RY','RZ'].map(v=><option key={v}>{v}</option>)}</select></label>
  {gate.startsWith('R')&&<label>Angle: {angle}°<input type="range" min="-180" max="180" value={angle} onChange={e=>setAngle(+e.target.value)}/></label>}<pre>{result.circuit}</pre>
  {gate==='Bell'?<p>H followed by CNOT yields (|00〉 + |11〉)/√2. The two outcomes always agree.</p>:<p>Bloch vector (x, y, z): ({x.toFixed(2)}, {y.toFixed(2)}, {z.toFixed(2)}). Z and RZ change only global phase for this input.</p>}</section>
  <section className="card"><h2>Measurement probabilities</h2><Bars rows={result.probabilities} percent/><p>These probabilities are calculated in your browser, not measured on quantum hardware.</p></section></div></>
}
