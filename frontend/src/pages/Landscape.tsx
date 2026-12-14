import {useEffect,useMemo,useState} from 'react'
import {api,apiConfigured} from '../services/api'
import {allCosts,probabilities} from '../utils/simulation'
import type {Graph} from '../types/lab'
type Grid={gamma:number[];beta:number[];expected_cut:number[][]}
type Point={gamma:number;beta:number;expected:number}
const array=(n:number,max:number)=>Array.from({length:n},(_,i)=>i*max/(n-1))
const expected=(graph:Graph,costs:number[],gamma:number,beta:number)=>probabilities(graph,[gamma,beta],costs).reduce((a,p,i)=>a+p*costs[i],0)
const markers=['#eeb76d','#fff','#74e6cd']
const f=(n:number)=>Math.abs(n)>0&&Math.abs(n)<.001?n.toPrecision(3):n.toFixed(3)
const hue=(n:number)=>`hsl(${252-92*n} 64% ${25+31*n}%)`
function validGrid(grid:Grid,size:number,optimum:number){
 return grid&&Array.isArray(grid.gamma)&&Array.isArray(grid.beta)&&grid.gamma.length===size&&grid.beta.length===size&&
  grid.gamma.every((v,i)=>Number.isFinite(v)&&(i===0?v===0:v>grid.gamma[i-1]))&&
  grid.beta.every((v,i)=>Number.isFinite(v)&&(i===0?v===0:v>grid.beta[i-1]))&&
  Array.isArray(grid.expected_cut)&&grid.expected_cut.length===size&&grid.expected_cut.every(row=>Array.isArray(row)&&row.length===size&&row.every(v=>Number.isFinite(v)&&v>=-1e-8&&v<=optimum+1e-8))
}
function Plot({data,points,rotation,select}:{data:Grid;points:Point[];rotation:number;select:(g:number,b:number)=>void}){
 const {gamma,beta,expected_cut:v}=data, n=gamma.length, m=beta.length
 const min=Math.min(...v.flat()),max=Math.max(...v.flat()),norm=(e:number)=>(e-min)/(max-min||1)
 const angle=rotation*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle)
 const map=(x:number,y:number,z:number)=>[196+130*(c*(x-.5)-s*(y-.5)),169-102*z+74*(s*(x-.5)+c*(y-.5))]
 const pos=(x:number,y:number)=>[42+307*x,196-163*y]
 const cells=Array.from({length:(m-1)*(n-1)},(_,k)=>{
  const i=k%(n-1),j=Math.floor(k/(n-1))
  const vertices=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
  const avg=vertices.reduce((q,[a,b])=>q+v[b][a]/4,0)
  return {i,j,vertices,avg,order:s*(i+.5)/(n-1)+c*(j+.5)/(m-1)}
 })
 const contours=Array.from({length:7},(_,i)=>min+(max-min)*(i+1)/8)
 function crossing(a:number[],b:number[],height:number){
  const p=v[a[1]][a[0]], q=v[b[1]][b[0]]
  if((p<height)===(q<height))return null
  const t=(height-p)/(q-p)
  return pos((a[0]+(b[0]-a[0])*t)/(n-1),(a[1]+(b[1]-a[1])*t)/(m-1))
 }
 const xy=(p:Point)=>[p.gamma/gamma[n-1],p.beta/beta[m-1]] as const
 return <div className="grid">
 <section className="card"><h2>Rotatable 3D surface</h2><p>Expected cut from {f(min)} to {f(max)} across this grid.</p><svg viewBox="0 0 392 235" style={{width:"100%"}} role="img" aria-label="Three-dimensional expected cut surface">
 {[...cells].sort((a,b)=>a.order-b.order).map(({i,j,vertices,avg})=><polygon key={i+':'+j} points={vertices.map(([a,b])=>map(a/(n-1),b/(m-1),norm(v[b][a])).join(',')).join(' ')} fill={hue(norm(avg))} stroke="#466074" strokeWidth=".6" onClick={()=>select(gamma[i],beta[j])}/>)}
 {points.map((p,k)=>{const [x,y]=xy(p);if(x<0||x>1||y<0||y>1)return null;const [cx,cy]=map(x,y,norm(p.expected));return <circle key={k} cx={cx} cy={cy} r={5} fill={markers[k]} stroke="#0b101b" strokeWidth="1.5"/>})}
 <g stroke="#7891aa" strokeWidth="1.1" fill="none" pointerEvents="none"><polyline points={[map(0,0,0),map(1,0,0)].map(x=>x.join(',')).join(' ')}/><polyline points={[map(0,0,0),map(0,1,0)].map(x=>x.join(',')).join(' ')}/><polyline points={[map(0,0,0),map(0,0,1)].map(x=>x.join(',')).join(' ')}/></g>
 <g fill="#b5c8dc" fontSize="12">{[[map(1,0,0),'γ'],[map(0,1,0),'β'],[map(0,0,1),'E[C]']].map(([p,label],i)=><text key={i} x={(p as number[])[0]} y={(p as number[])[1]+9} textAnchor="middle">{label as string}</text>)}<text x="18" y="224">Height and color: expected cut</text></g></svg></section>
 <section className="card"><h2>Contour map</h2><p>Contour interval {max===min?'0 (flat landscape)':f((max-min)/8)} expected-cut units.</p><svg viewBox="0 0 392 235" style={{width:"100%"}} role="img" aria-label="Expected cut contours; gamma horizontal, beta vertical">
 {cells.map(({i,j,avg})=>{const [x,y]=pos(i/(n-1),(j+1)/(m-1));return <rect key={i+':'+j} x={x} y={y} width={307/(n-1)+.1} height={163/(m-1)+.1} fill={hue(norm(avg))} onClick={()=>select(gamma[i],beta[j])}/>})}
 {contours.flatMap((height,k)=>cells.flatMap(({i,j,vertices})=>{
  const cuts=vertices.map((a,l)=>crossing(a,vertices[(l+1)%4],height))
  const present=cuts.filter(p=>p!==null)
  const pairs=present.length===4&&((v[j][i]<height)!==((v[j][i]+v[j][i+1]+v[j+1][i]+v[j+1][i+1])/4<height))?[[present[3],present[0]],[present[1],present[2]]]:Array.from({length:present.length/2},(_,l)=>present.slice(l*2,l*2+2))
  return pairs.map(([a,b],l)=><line key={k+':'+i+':'+j+':'+l} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#e5f5ff" opacity=".53" strokeWidth="1" pointerEvents="none"/>)
 }))}
 {points.map((p,k)=>{const [x,y]=xy(p);if(x<0||x>1||y<0||y>1)return null;const [cx,cy]=pos(x,y);return <circle key={k} cx={cx} cy={cy} r={5} fill={markers[k]} stroke="#0b101b" strokeWidth="1.5" pointerEvents="none"/>})}
 <g fill="#b5c8dc" fontSize="12"><text x="42" y="213">0</text><text x="319" y="213">{f(gamma[n-1])}</text><text x="174" y="230">γ (rad)</text><text x="15" y="36">π/2</text><text x="10" y="111">β</text></g></svg></section></div>
}
export default function Landscape({graph}:{graph:Graph}){
 const [size,setSize]=useState(24),[rotation,setRotation]=useState(36),[gamma,setGamma]=useState(0),[beta,setBeta]=useState(0)
 const [result,setResult]=useState<{key:string;data?:Grid;failure?:string}>()
 const key=JSON.stringify([graph,size])
 const costs=useMemo(()=>allCosts(graph),[graph])
 const gmax=2*Math.PI/Math.max(.01,...graph.edges.map(e=>e.weight),graph.edges.length?0:1),bmax=Math.PI/2
 const current={gamma:Math.min(gamma,gmax),beta}
 const value=expected(graph,costs,current.gamma,current.beta),optimum=Math.max(...costs)
 const dataLocal=useMemo(()=>{
  if(apiConfigured&&!(result?.key===key&&result.failure))return null
  const g=array(size,gmax), b=array(size,bmax)
  return {gamma:g,beta:b,expected_cut:b.map(y=>g.map(x=>expected(graph,costs,x,y)))}
 },[size,gmax,bmax,graph,costs,key,result])
 useEffect(()=>{
  if(!apiConfigured)return
  const ctl=new AbortController()
  api<Grid>('/landscape',{graph,size},'POST',ctl.signal).then(data=>{
   if(ctl.signal.aborted)return
   if(!validGrid(data,size,Math.max(...costs)))throw new Error('Invalid numerical landscape response. The exact browser calculation will be used instead.')
   setResult({key,data})
  }).catch((e:unknown)=>{
   if(!ctl.signal.aborted)setResult({key,failure:e instanceof Error?e.message:'Landscape request failed'})
  })
  return ()=>ctl.abort()
 },[graph,key,size,costs])
 const data=result?.key===key&&result.data?result.data:dataLocal
 let hybrid:Point|undefined
 try{
  const p=JSON.parse(localStorage.getItem('qq.hybrid.position.v1')??'null')
  if(p&&JSON.stringify(p.graph)===JSON.stringify(graph)&&Number.isFinite(p.gamma)&&Number.isFinite(p.beta))
   hybrid={gamma:p.gamma,beta:p.beta,expected:expected(graph,costs,p.gamma,p.beta)}
 }catch{/* optional session data */}
 const best=data?.expected_cut.reduce<Point>((acc,row,j)=>row.reduce((winner,v,i)=>v>winner.expected?{gamma:data.gamma[i],beta:data.beta[j],expected:v}:winner,acc),{gamma:0,beta:0,expected:-Infinity})
 const setPoint=(g:number,b:number)=>{setGamma(g);setBeta(b)}
 return <><section className="title"><div className="kicker">DEPTH 1 / PARAMETER SPACE</div><h1>Energy Landscape</h1><p>Explore the exact expectation of the weighted Max-Cut objective. Higher expected cut is better; minimization energy is its negative.</p></section>
 <section className="card"><h2>Probe parameters</h2><div className="fields">
 <label>Gamma: {f(current.gamma)} rad<input type="range" min="0" max={gmax} step="any" value={current.gamma} onChange={e=>setGamma(+e.target.value)}/></label>
 <label>Beta: {f(beta)} rad<input type="range" min="0" max={bmax} step="any" value={beta} onChange={e=>setBeta(+e.target.value)}/></label>
 <label>Rotate surface: {rotation}°<input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(+e.target.value)}/></label>
 <label>Grid resolution<select value={size} onChange={e=>setSize(+e.target.value)}>{[8,12,20,24,32].map(n=><option key={n} value={n}>{n} × {n}</option>)}</select></label></div>
 <p>Current expected cut <strong>{f(value)}</strong> · Energy {f(-value)} · Exact classical optimum {f(optimum)}</p>
 <div className="actions">{best&&<button onClick={()=>setPoint(best.gamma,best.beta)}>Probe best grid point</button>}<button onClick={()=>setPoint(0,0)}>Reset probe</button></div>
 {best&&<p><span style={{color:markers[0]}}>●</span> Best sampled grid point: {f(best.expected)} · γ {f(best.gamma)} · β {f(best.beta)}. Not a guaranteed continuous optimum.</p>}
 <p><span style={{color:markers[1]}}>●</span> Current probe{hybrid&&<> · <span style={{color:markers[2]}}>●</span> Last Hybrid Loop evaluation: {f(hybrid.expected)} · γ {f(hybrid.gamma)} · β {f(hybrid.beta)}{hybrid.gamma<0||hybrid.gamma>gmax||hybrid.beta<0||hybrid.beta>bmax?' (outside plotted range)':''}</>}</p>
 {result?.key===key&&result.failure&&<p role="status">API unavailable; showing an exact browser simulation. {result.failure}</p>}
 {!data&&<p role="status">Computing exact depth-one statevectors…</p>}
 {data&&<p>{data===dataLocal?'Browser statevector':'FastAPI batched statevector'} · {data.gamma.length*data.beta.length} grid points · Contours interpolate between sampled points.</p>}
 </section>
 {data&&best&&<Plot data={data} points={[best,{...current,expected:value},...(hybrid?[hybrid]:[])]} rotation={rotation} select={setPoint}/>}</>
}
