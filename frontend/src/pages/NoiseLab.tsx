import {lazy,Suspense,useMemo,useState} from 'react'
import {Bars} from '../components/Visuals'
import {qaoa,readoutNoise} from '../utils/simulation'
import {api,apiConfigured,errorText} from '../services/api'
import type {Solve} from '../services/api'
import type {Graph} from '../types/lab'
const RelaxationDemo=lazy(()=>import('./RelaxationDemo').then(m=>({default:m.RelaxationDemo})))
export default function NoiseLab({graph}:{graph:Graph}) {
  const [rate,R]=useState(.08)
  const [aer,A]=useState<Solve|null>(null),[busy,B]=useState(false),[error,E]=useState('')
  const [model,M]=useState<'depolarizing'|'readout'>('depolarizing')
  async function runAer(){
    B(true);E('');A(null)
    try{A(await api<Solve>('/simulate/noise',{graph,depth:1,shots:1024,seed:42,noise:rate,noise_model:model}))}
    catch(err){E(errorText(err))}finally{B(false)}
  }
  const run=useMemo(()=>qaoa(graph,1,128,42),[graph])
  const ideal=readoutNoise(graph,run.params,0), noisy=readoutNoise(graph,run.params,rate)
  return <><section className="title"><div className="kicker">05 / STRESS TEST</div><h1>Noise Lab</h1><p>Apply independent readout bit flips to a fixed ideal state. This browser model does not simulate noisy gates.</p></section><div className="grid"><section className="card"><h2>Readout error model</h2><label>Flip probability: {Math.round(rate*100)}% per node<input type="range" min="0" max=".5" step=".01" value={rate} onChange={e=>R(+e.target.value)}/></label><dl className="stats"><div><dt>Ideal mean cut</dt><dd>{ideal.mean.toFixed(3)}</dd></div><div><dt>Noisy mean cut</dt><dd>{noisy.mean.toFixed(3)}</dd></div></dl></section><section className="card"><h2>Chance of an optimal cut</h2><Bars percent rows={[{label:'Ideal',value:ideal.chance},{label:'Noisy',value:noisy.chance}]}/></section></div>
  {apiConfigured&&<section className="card"><h2>Qiskit Aer noise experiment</h2><p>Use up to 20% noise for finite-shot Aer simulation. Readout inversion uses the configured calibration and can amplify sampling error.</p>
  <label>Noise model<select value={model} disabled={busy} onChange={e=>M(e.target.value as typeof model)}><option value="depolarizing">Depolarizing gates</option><option value="readout">Readout bit flips</option></select></label>
  <button className="primary" disabled={busy||rate>.2} onClick={()=>void runAer()}>{busy?'Running…':'Run with Qiskit Aer'}</button>
  {error&&<p role="alert" className="error">{error}</p>}
  {aer&&<dl className="stats"><div><dt>Aer ideal mean</dt><dd>{aer.ideal.mean?.toFixed(3)}</dd></div><div><dt>Aer noisy mean</dt><dd>{aer.noisy.mean?.toFixed(3)}</dd></div>{aer.mitigated&&<div><dt>Mitigated estimate</dt><dd>{aer.mitigated.mean.toFixed(3)}</dd></div>}</dl>}</section>}<Suspense fallback={<p>Loading relaxation experiment…</p>}><RelaxationDemo/></Suspense></>
}
