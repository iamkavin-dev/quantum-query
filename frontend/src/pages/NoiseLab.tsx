import {lazy,Suspense,useEffect,useState} from 'react'
import {api,apiConfigured,errorText} from '../services/api'
import type {Graph} from '../types/lab'
import './NoiseLab.css'
const RelaxationDemo=lazy(()=>import('./RelaxationDemo').then(m=>({default:m.RelaxationDemo})))
const channels={
  depolarizing:['Depolarizing','Aer applies depolarizing channels after native X, √X and CX gates. The entered parameter is the depolarizing strength, not the probability of a wrong measurement.'],
  amplitude:['Amplitude damping','After X and √X, and on both participating qubits after CX, Aer applies independent damping. The rate is the probability of |1⟩ relaxing to |0⟩ per channel.'],
  phase:['Phase damping','Aer applies phase damping after the same native gates. The rate controls coherence decay; it is not a readout flip probability.'],
  readout:['Readout bit flips','Each measured bit flips independently at the chosen rate. The quantum state is unchanged, so state fidelity remains 100%.'],
} as const
type Channel=keyof typeof channels
type Outcomes={probabilities:number[];counts:number[];mean_cut:number;optimal_probability:number;best_sampled_cut:number;mean_to_optimum:number|null}
type Study={engine:string;state_fidelity:number;distribution_fidelity:number;total_variation:number;optimum:number;ideal:Outcomes;noisy:Outcomes;nodes:number;shots:number}
function validStudy(s:Study,nodes:number,shots:number){
 const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)
 const probability=(n:number)=>finite(n)&&n>=-1e-10&&n<=1+1e-10
 const outcomes=(r:Outcomes)=>r&&Array.isArray(r.probabilities)&&r.probabilities.length===2**nodes&&r.probabilities.every(probability)&&Math.abs(r.probabilities.reduce((a,b)=>a+b,0)-1)<1e-6&&
   Array.isArray(r.counts)&&r.counts.length===2**nodes&&r.counts.every(n=>Number.isInteger(n)&&n>=0)&&r.counts.reduce((a,b)=>a+b,0)===shots&&
   finite(r.mean_cut)&&probability(r.optimal_probability)&&finite(r.best_sampled_cut)&&(r.mean_to_optimum===null||probability(r.mean_to_optimum))
 return s&&s.engine==='Qiskit Aer'&&s.nodes===nodes&&s.shots===shots&&probability(s.state_fidelity)&&probability(s.distribution_fidelity)&&probability(s.total_variation)&&finite(s.optimum)&&outcomes(s.ideal)&&outcomes(s.noisy)
}
const percent=(v:number)=> (v*100).toFixed(1)+'%'
export default function NoiseLab({graph}:{graph:Graph}) {
 const [rate,R]=useState(.08),[channel,C]=useState<Channel>('depolarizing'),[scaledGamma,G]=useState(.6),[beta,H]=useState(.35),[shots,S]=useState(1024)
 const [result,A]=useState<{key:string;data:Study}|null>(null),[failure,E]=useState<{key:string;message:string}|null>(null),[retry,T]=useState(0),[sampled,V]=useState(false),[full,F]=useState(false)
 const weightScale=Math.max(.01,...graph.edges.map(edge=>edge.weight)),gamma=scaledGamma/weightScale
 const key=JSON.stringify({graph,gamma,beta,rate,channel,shots,seed:42})
 const token=key+'#'+retry
 const valid=apiConfigured&&graph.nodes<=10
 useEffect(()=>{
   if(!valid)return
   const controller=new AbortController()
   const wait=window.setTimeout(async()=>{
     try{
       const data=await api<Study>('/noise-study',JSON.parse(key),'POST',AbortSignal.any([controller.signal,AbortSignal.timeout(30000)]))
       if(!validStudy(data,graph.nodes,shots))throw new Error('The noise simulator returned an incomplete or invalid distribution. Retry the study.')
       if(!controller.signal.aborted)A({key:token,data})
     }catch(e){if(!controller.signal.aborted)E({key:token,message:errorText(e)})}
   },350)
   return()=>{window.clearTimeout(wait);controller.abort()}
 },[key,token,valid,graph.nodes,shots])
 const data=result?.key===token?result.data:null
 const error=failure?.key===token?failure.message:''
 const busy=valid&&!data&&!error
 const rows=data?data.ideal.probabilities.map((v,i)=>({i,a:sampled?data.ideal.counts[i]/data.shots:v,b:sampled?data.noisy.counts[i]/data.shots:data.noisy.probabilities[i]})).sort((x,y)=>Math.max(y.a,y.b)-Math.max(x.a,x.b)||x.i-y.i):[]
 const shown=full?rows:rows.slice(0,12)
 return <><section className="title"><div className="kicker">05 / STRESS TEST</div><h1>Noise Lab</h1><p>Hold the graph and depth-one QAOA circuit fixed. Change the noise channel, strength or circuit angles and measure what changes.</p></section>
 <section className="card"><h2>Experiment controls</h2><p>{graph.nodes} nodes · {graph.edges.length} weighted edges · Aer seeds 42 (ideal) / 43 (noisy) · active Graph Studio input</p>
 <div className="fields"><label>Noise channel<select value={channel} onChange={e=>C(e.target.value as Channel)}>{Object.entries(channels).map(([id,item])=><option key={id} value={id}>{item[0]}</option>)}</select></label>
 <label>Noise strength: {percent(rate)}<input type="range" min={0} max={.5} step={.01} value={rate} onChange={e=>R(+e.target.value)}/></label>
 <label>Gamma: {gamma.toPrecision(4)} rad<input type="range" min={0} max={6.28} step={.01} value={scaledGamma} aria-label="Gamma (scaled by maximum edge weight)" aria-valuetext={gamma.toPrecision(4)+" radians"} onChange={e=>G(+e.target.value)}/></label>
 <label>Beta: {beta.toFixed(2)} rad<input type="range" min={0} max={3.14} step={.01} value={beta} onChange={e=>H(+e.target.value)}/></label>
 <label>Shots per histogram<select value={shots} onChange={e=>S(+e.target.value)}>{[128,512,1024,4096].map(n=><option key={n}>{n}</option>)}</select></label></div>
 <p>{channels[channel][1]} Gamma slider is scaled to the largest edge weight. RZ gates are treated as noiseless virtual rotations. This is a model, not device calibration.</p>
 {!apiConfigured&&<p className="comparison-warning">The multi-qubit study needs the FastAPI backend with Qiskit Aer. The single-qubit browser experiment below still works.</p>}
 {graph.nodes>10&&<p className="comparison-warning">Choose up to 10 nodes in Graph Studio for this exact density-matrix study.</p>}
 {busy&&<p role="status">Running Qiskit Aer noise study…</p>}{error&&<><p className="error" role="alert">{error}</p><button onClick={()=>T(retry+1)}>Retry study</button></>}
 </section>
 {data&&<><section className="card"><h2>How much changed?</h2><dl className="stats"><div><dt>State fidelity</dt><dd>{percent(data.state_fidelity)}</dd></div><div><dt>State infidelity</dt><dd>{percent(1-data.state_fidelity)}</dd></div><div><dt>Measurement distribution fidelity</dt><dd>{percent(data.distribution_fidelity)}</dd></div><div><dt>Distribution distance</dt><dd>{percent(data.total_variation)}</dd></div></dl>
 <p>These metrics are exact simulated values, not estimated from the finite shots. <strong>State fidelity</strong> is ⟨ψ|ρ|ψ⟩ against the ideal pure state before measurement. <strong>Distribution fidelity</strong> is (Σ√pᵢqᵢ)² in the computational basis. Distance is half the sum of absolute shifts in probability; it is not a physical gate error rate.</p></section>
 <section className="card"><h2>Solution quality</h2><p>Exact classical optimum: {data.optimum.toFixed(3)}. {data.optimum===0?'There are no weighted edges, so all partitions tie.':''}</p>
 <div className="table-wrap"><table><thead><tr><th>Metric</th><th>Ideal</th><th>Noisy</th></tr></thead><tbody>
 <tr><td>Exact expected cut</td><td>{data.ideal.mean_cut.toFixed(3)}</td><td>{data.noisy.mean_cut.toFixed(3)}</td></tr>
 <tr><td>Exact optimal-cut probability</td><td>{percent(data.ideal.optimal_probability)}</td><td>{percent(data.noisy.optimal_probability)}</td></tr>
 <tr><td>Non-optimal outcome probability</td><td>{percent(Math.max(0,1-data.ideal.optimal_probability))}</td><td>{percent(Math.max(0,1-data.noisy.optimal_probability))}</td></tr>
 <tr><td>Expected cut / optimum</td><td>{data.ideal.mean_to_optimum===null?'n/a':percent(data.ideal.mean_to_optimum)}</td><td>{data.noisy.mean_to_optimum===null?'n/a':percent(data.noisy.mean_to_optimum)}</td></tr>
 <tr><td>Best cut observed ({data.shots} shots)</td><td>{data.ideal.best_sampled_cut.toFixed(3)}</td><td>{data.noisy.best_sampled_cut.toFixed(3)}</td></tr>
 </tbody></table></div></section>
 <section className="card"><h2>Ideal vs noisy measurement outcomes</h2>
 <div className="actions"><button aria-pressed={!sampled} onClick={()=>V(false)}>Exact probabilities</button><button aria-pressed={sampled} onClick={()=>V(true)}>Finite-shot frequencies</button>{rows.length>12&&<button onClick={()=>F(!full)}>{full?'Show top 12':'Show all outcomes'}</button>}</div>
 <p>{sampled?`Seeded Aer measurements, ${data.shots} shots per circuit. Differences include finite-sample variation.`:'Exact normalized probabilities from the ideal statevector and noisy Aer density matrix (or a classical readout transform).'} {full||rows.length<=12?'All outcomes.':'Top 12 across both series; remaining outcomes are not renormalized.'} Rightmost bit is node 0.</p>
 <div className="noise-hist" role="table" aria-label="Ideal and noisy distributions"><div className="noise-row" role="row"><b role="columnheader">Bits</b><b role="columnheader">Ideal</b><b role="columnheader">Noisy</b></div>{shown.map(({i,a,b})=><div className="noise-row" role="row" key={i}><code role="cell">{i.toString(2).padStart(data.nodes,'0')}</code><span role="cell"><i style={{width:percent(a)}}/>{percent(a)}</span><span role="cell"><i style={{width:percent(b)}}/>{percent(b)}</span></div>)}</div>
 </section></>}
 <Suspense fallback={<p>Loading single-qubit relaxation experiment…</p>}><RelaxationDemo/></Suspense></>
}
