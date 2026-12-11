import {useMemo,useState} from 'react'
import {Bars} from '../components/Visuals'
import {qaoa,readoutNoise} from '../utils/simulation'
import type {Graph} from '../types/lab'
export default function NoiseLab({graph}:{graph:Graph}) {
  const [rate,R]=useState(.08)
  const run=useMemo(()=>qaoa(graph,1,128,42),[graph])
  const ideal=readoutNoise(graph,run.params,0), noisy=readoutNoise(graph,run.params,rate)
  return <><section className="title"><div className="kicker">05 / STRESS TEST</div><h1>Noise Lab</h1><p>Apply independent readout bit flips to a fixed ideal state. This browser model does not simulate noisy gates.</p></section><div className="grid"><section className="card"><h2>Readout error model</h2><label>Flip probability: {Math.round(rate*100)}% per node<input type="range" min="0" max=".5" step=".01" value={rate} onChange={e=>R(+e.target.value)}/></label><dl className="stats"><div><dt>Ideal mean cut</dt><dd>{ideal.mean.toFixed(3)}</dd></div><div><dt>Noisy mean cut</dt><dd>{noisy.mean.toFixed(3)}</dd></div></dl></section><section className="card"><h2>Chance of an optimal cut</h2><Bars percent rows={[{label:'Ideal',value:ideal.chance},{label:'Noisy',value:noisy.chance}]}/></section></div></>
}
