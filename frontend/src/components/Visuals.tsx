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
export function Trace({values,label="Recorded optimizer evaluations"}:{values:number[];label?:string}) {
  if(values.length===0)return <p role="status">Run an experiment to record its first evaluation.</p>
  if(!values.every(Number.isFinite))return <p role="alert" className="error">The experiment returned an invalid numerical trace.</p>
  const min=Math.min(0,...values),max=Math.max(0,...values),upper=max===min?min+1:max,range=upper-min
  const y=(v:number)=>142-118*(v-min)/range
  const x=(i:number)=>58+319*i/Math.max(1,values.length-1)
  const points=values.map((v,i)=>`${x(i)},${y(v)}`).join(' ')
  const tick=(n:number)=>Number(n.toPrecision(4)).toString()
  return <svg className="trace" viewBox="0 0 415 180" role="img" aria-label={label+": "+tick(values[0])+" to "+tick(values.at(-1)!)}>
    {[min,(min+upper)/2,upper].map((v,i)=><g key={i}><path d={`M58 ${y(v)}H377`} fill="none" stroke="#41566a" strokeDasharray={i===0?undefined:'3 4'}/><text x="51" y={y(v)+4} fill="#a5b9ce" textAnchor="end" fontSize="10">{tick(v)}</text></g>)}
    <path d="M58 24V142H377" fill="none" stroke="#586c82"/>
    {values.length>1&&<polyline points={points} fill="none" stroke="#78e0cb" strokeWidth="3"/>}
    <circle cx={x(values.length-1)} cy={y(values.at(-1)!)} r="4" fill="#78e0cb"><title>{tick(values.at(-1)!)}</title></circle>
    <text x="58" y="159" textAnchor="middle" fontSize="10" fill="#a5b9ce">1</text><text x="377" y="159" textAnchor="middle" fontSize="10" fill="#a5b9ce">{values.length}</text>
    <text x="218" y="174" textAnchor="middle" fontSize="10" fill="#a5b9ce">Evaluation / point index</text>
  </svg>
}
