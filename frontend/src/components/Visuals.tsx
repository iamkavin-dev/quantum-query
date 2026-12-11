import type { Distribution, Graph } from '../types/lab'

export function Bars({rows,percent=false}:{rows:Distribution;percent?:boolean}) {
  const max=percent?1:Math.max(1,...rows.map(row=>row.value))
  return <div className="bars">{rows.map(row=><div className="bar" key={row.label}><code>{row.label}</code><span><i style={{width:`${Math.max(0, Math.min(100,100*row.value/max))}%`}} /></span><strong>{percent?`${(100*row.value).toFixed(1)}%`:row.value}</strong></div>)}</div>
}
export function GraphPlot({graph,bits}:{graph:Graph;bits?:number}) {
  const points=Array.from({length:graph.nodes},(_,k)=>[200+118*Math.sin(k*2*Math.PI/graph.nodes),150-108*Math.cos(k*2*Math.PI/graph.nodes)])
  return <svg viewBox="0 0 400 300" role="img" aria-label={bits===undefined?'Graph with numbered nodes':'Partitioned graph with highlighted cut edges'} className="graph-svg">
    {graph.edges.map(e=>{const [x,y]=points[e.u], [a,b]=points[e.v],cut=bits!==undefined&&(((bits>>e.u)^(bits>>e.v))&1)
      return <g key={`${e.u}:${e.v}`}><line x1={x} y1={y} x2={a} y2={b} stroke={cut?'#78e0cb':'#52657e'} strokeWidth={cut?3:1.5}/>{e.weight!==1&&<text x={(x+a)/2} y={(y+b)/2-5} className="edge-label">{e.weight}</text>}</g>})}
    {points.map(([x,y],k)=><g key={k}><circle cx={x} cy={y} r="18" fill={bits===undefined?'#283963':bits&(1<<k)?'#463280':'#114c47'} stroke={bits===undefined?'#8f9fff':bits&(1<<k)?'#bb9afe':'#78e0cb'} strokeWidth="2"/><text x={x} y={y+5} textAnchor="middle">{k}</text></g>)}
  </svg>
}
export function Trace({values}:{values:number[]}) {
  const min=Math.min(...values), range=Math.max(1e-9,Math.max(...values)-min)
  const points=values.map((v,i)=>`${24+350*i/Math.max(1,values.length-1)},${142-118*(v-min)/range}`).join(' ')
  return <svg className="trace" viewBox="0 0 400 170" role="img" aria-label="Best expected score by optimizer evaluation"><path d="M24 22V142H375" fill="none" stroke="#586c82"/><polyline points={points} fill="none" stroke="#78e0cb" strokeWidth="3"/></svg>
}
