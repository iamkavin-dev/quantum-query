import {useState} from 'react'
import {Canvas} from '@react-three/fiber'
import {Line} from '@react-three/drei/core/Line.js'
import {OrbitControls} from '@react-three/drei/core/OrbitControls.js'
import type {Graph} from '../types/lab'

export function Graph3D({graph}:{graph:Graph}) {
  const [selected,select]=useState<number|null>(null)
  const points=Array.from({length:graph.nodes},(_,i)=>{
    const a=2*Math.PI*i/graph.nodes
    return [2.4*Math.cos(a),.65*Math.sin(a*2),2.4*Math.sin(a)] as [number,number,number]
  })
  return <div><div style={{height:300}}><Canvas dpr={[1,1.5]} camera={{position:[4,4,5],fov:50}} fallback={<p>3D rendering unavailable. Select the 2D preview to inspect this graph.</p>}><ambientLight intensity={1.8}/><directionalLight position={[3,4,4]} intensity={2}/><gridHelper args={[8,16,'#38495e','#253245']} position={[0,-.95,0]}/>
    {graph.edges.map(e=><Line key={e.u+':'+e.v} points={[points[e.u],points[e.v]]} color={selected===e.u||selected===e.v?'#ffcc85':'#6faece'} lineWidth={1+Math.min(4,Math.log2(1+e.weight))}/>)}
    {points.map((p,i)=><mesh key={i} position={p} onClick={e=>{e.stopPropagation();select(i)}}><sphereGeometry args={[.24,20,16]}/><meshStandardMaterial color={selected===i?'#ffd493':'#68e8ce'} roughness={.3}/></mesh>)}
    <OrbitControls makeDefault enableDamping/>
  </Canvas></div><p>Drag to orbit, scroll to zoom, or select a node.</p><div className="actions">{points.map((_,i)=><button type="button" key={i} aria-pressed={selected===i} onClick={()=>select(i)}>Node {i}</button>)}</div>{selected!==null&&selected<graph.nodes&&<p role="status">Node {selected}: {graph.edges.filter(e=>e.u===selected||e.v===selected).length} connected edges.</p>}</div>
}
