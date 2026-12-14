import {Canvas} from '@react-three/fiber'
import {OrbitControls} from '@react-three/drei/core/OrbitControls.js'
import * as THREE from 'three'
import {useMemo} from 'react'
export default function Bloch3D({vector}:{vector:number[]}){
 const direction=useMemo(()=>new THREE.Vector3(vector[0],vector[2],-vector[1]).normalize(),[vector])
 const origin=useMemo(()=>new THREE.Vector3(),[])
 const rotation:[number,number,number][]=[[0,0,0],[Math.PI/2,0,0],[0,Math.PI/2,0]]
 return <div style={{height:240,background:'#101b27',border:'1px solid #2e4856',borderRadius:10}} role="img" aria-label={'Interactive 3D Bloch sphere with X Y Z vector '+vector.map(n=>n.toFixed(3)).join(', ')}>
 <Canvas dpr={[1,1.25]} camera={{position:[2.65,1.8,2.8],fov:43}}>
 <color attach="background" args={['#101b27']}/><ambientLight intensity={1.7}/><directionalLight position={[3,4,3]} intensity={2.3}/>
 <mesh><sphereGeometry args={[1,40,28]}/><meshStandardMaterial color="#3e83a6" transparent opacity={.15} depthWrite={false} roughness={.26}/></mesh>
 {rotation.map((r,i)=><mesh key={i} rotation={r}><torusGeometry args={[1,.013,8,80]}/><meshBasicMaterial color="#5b93ad"/></mesh>)}
 <arrowHelper args={[new THREE.Vector3(1,0,0),origin,1.2,'#8daaff',.11,.055]}/>
 <arrowHelper args={[new THREE.Vector3(0,1,0),origin,1.2,'#83f3d2',.11,.055]}/>
 <arrowHelper args={[new THREE.Vector3(0,0,-1),origin,1.2,'#e4b6a1',.11,.055]}/>
 <arrowHelper args={[direction,origin,1,'#e7fff8',.17,.09]}/>
 <mesh position={direction}><sphereGeometry args={[.055,16,12]}/><meshBasicMaterial color="#93f8dc"/></mesh>
 <OrbitControls enablePan={false} minDistance={2.8} maxDistance={7}/>
 </Canvas></div>
}
