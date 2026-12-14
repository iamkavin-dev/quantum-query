import {useState} from 'react'
import {Bars,Trace} from '../components/Visuals'
export default function VQELab(){
 const [angle,A]=useState(50),[scan,S]=useState(false)
 const h=(theta:number)=>Math.cos(theta*Math.PI/180)+.5*Math.sin(theta*Math.PI/180)
 const grid=Array.from({length:361},(_,i)=>i), best=grid.reduce((a,b)=>h(a)<h(b)?a:b)
 let incumbent=Infinity
 const convergence=grid.map(theta=>{incumbent=Math.min(incumbent,h(theta));return incumbent})
 const p1=Math.sin(angle*Math.PI/360)**2
 return <><section className="title"><div className="kicker">11 / VARIATIONAL ENERGY</div><h1>VQE Lab</h1><p>Find the ground state of H = Z + 0.5X using one qubit and a tunable RY circuit. This is a browser-side educational example.</p></section>
 <div className="grid"><section className="card"><h2>Ansatz: RY(θ)|0〉</h2><h3>Hamiltonian in the computational basis</h3><pre>{'[ 1    0.5 ]\n[ 0.5  −1  ]'}</pre><label>Angle: {angle}°<input type="range" min="0" max="360" value={angle} onChange={e=>{A(+e.target.value);S(false)}}/></label><div className="actions"><button className="primary" onClick={()=>{A(best);S(true)}}>Find minimum by scanning angles</button></div><dl className="stats"><div><dt>Expectation ⟨H⟩</dt><dd>{h(angle).toFixed(5)}</dd></div><div><dt>Exact ground energy</dt><dd>{(-Math.sqrt(1.25)).toFixed(5)}</dd></div></dl>{scan&&<p>Best integer angle: {best}°. Absolute error: {Math.abs(h(best)+Math.sqrt(1.25)).toFixed(6)}.</p>}</section>
 <section className="card"><h2>Z-basis outcomes</h2><Bars percent rows={[{label:'0',value:1-p1},{label:'1',value:p1}]}/><h3>Energy from 0° to 360°</h3><Trace values={grid.map(h)} label="Hamiltonian expectation by angle"/>{scan&&<><h3>Best energy after each scan iteration</h3><Trace values={convergence} label="Minimum energy by evaluation"/><p>{convergence.length} exact expectation evaluations. The running minimum can only decrease or stay flat.</p></>}</section></div></>
}
