import {useMemo,useState} from 'react'
import {allCosts,probabilities} from '../utils/simulation'
import type {Graph} from '../types/lab'
export default function Landscape({graph}:{graph:Graph}) {
  const [chosen,S]=useState(0)
  const values=useMemo(()=>{
    const costs=allCosts(graph),scale=Math.max(1,...graph.edges.map(e=>e.weight))
    return Array.from({length:64},(_,k)=>{
      const gamma=(k%8)*2*Math.PI/(7*scale),beta=(7-Math.floor(k/8))*Math.PI/14
      return {gamma,beta,value:probabilities(graph,[gamma,beta],costs).reduce((n,p,i)=>n+p*costs[i],0)}
    })
  },[graph])
  const max=Math.max(1e-9,...values.map(v=>v.value))
  return <><section className="title"><div className="kicker">06 / INSPECT</div><h1>Energy Landscape</h1><p>Inspect the expected cut at 64 gamma/beta pairs for depth 1. Gamma increases to the right and beta increases upwards.</p></section><section className="card landscape"><div className="heatmap">{values.map((v,i)=><button key={i} onClick={()=>S(i)} aria-pressed={chosen===i} aria-label={`Gamma ${v.gamma.toFixed(2)}, beta ${v.beta.toFixed(2)}, expected cut ${v.value.toFixed(3)}`} style={{background:`hsl(${254-90*v.value/max} 55% ${20+48*v.value/max}%)`}}>{chosen===i?'•':''}</button>)}</div><p>γ {values[chosen].gamma.toFixed(3)} · β {values[chosen].beta.toFixed(3)} · expected cut <strong>{values[chosen].value.toFixed(3)}</strong></p></section></>
}
