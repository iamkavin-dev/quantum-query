import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {OrbitControls} from '@react-three/drei/core/OrbitControls.js'
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import type {ComponentRef} from 'react'
import * as THREE from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {labs,ROOM_W,ROOM_D,ROOM_H,DOOR_W,FLOOR_W,FLOOR_D,FLOOR_Z,moveWithCollision,nearestDoor,roomAt,flightEase,flightLift} from '../../utils/facility'
import type {Lab} from '../../utils/facility'

export type Mode='overview'|'inspect'|'walk'|'plan'
export type Quality='low'|'balanced'|'high'
type Props={mode:Mode;selected:Lab|null;quality:Quality;reset:number;doors:ReadonlySet<number>;onSelect:(lab:Lab)=>void;onLaunch:(lab:Lab)=>void;onDoor:(id:number)=>void;onLocation:(id:number|null)=>void;onEscape:()=>void;onFps:(fps:number,calls:number,triangles:number)=>void;travel:boolean;reducedMotion:boolean;onArrival:(id:number)=>void}
const white='#c7d5df', metal='#536575', gun='#293943', dark='#101d27'
const home=new THREE.Vector3(30,46,36), homeTarget=new THREE.Vector3(0,0,FLOOR_Z+3)
// Reuse unit meshes and a bounded palette rather than allocating one GPU
// geometry and material per door post, rack shelf, or piece of trim.
const boxGeometry=new THREE.BoxGeometry(1,1,1)
const cylinderGeometry=new THREE.CylinderGeometry(1,1,1,16)
const surfacePalette=new Map<string,THREE.MeshStandardMaterial>()
function surface(c:string,emit?:string,opacity=1,rounded=false){
 const key=[c,emit,opacity,rounded].join('/')
 let material=surfacePalette.get(key)
 if(!material){
  material=new THREE.MeshStandardMaterial({color:c,roughness:rounded?.38:.56,metalness:rounded?.52:.28,emissive:emit??'#000000',emissiveIntensity:emit?.44:0,transparent:opacity<1,opacity,depthWrite:opacity===1})
  surfacePalette.set(key,material)
 }
 return material
}
function Box({p,s,c=metal,emit,opacity=1,shadow=true}:{p:[number,number,number];s:[number,number,number];c?:string;emit?:string;opacity?:number;shadow?:boolean}){
 return <mesh position={p} scale={s} castShadow={shadow&&!emit} receiveShadow={shadow}><primitive object={boxGeometry} attach="geometry"/><primitive object={surface(c,emit,opacity)} attach="material"/></mesh>
}
type BoxSpec={p:[number,number,number];s:[number,number,number];c?:string}
// One draw per opaque group, while the enclosing room stays individually clickable.
function BoxBatch({items,shadow=true}:{items:BoxSpec[];shadow?:boolean}){
 const ref=useRef<THREE.InstancedMesh>(null)
 useLayoutEffect(()=>{const mesh=ref.current;if(!mesh)return
  const m=new THREE.Matrix4(),color=new THREE.Color()
  items.forEach((item,i)=>{m.makeScale(...item.s);m.setPosition(...item.p);mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(item.c??metal))})
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere()
 },[items])
 return <instancedMesh ref={ref} args={[boxGeometry,surface('#ffffff'),items.length]} castShadow={shadow} receiveShadow={shadow}/>
}
function Cyl({p,r=.4,h=.6,c=metal,emit}:{p:[number,number,number];r?:number;h?:number;c?:string;emit?:string}){
 return <mesh position={p} scale={[r,h,r]} castShadow={!emit} receiveShadow><primitive object={cylinderGeometry} attach="geometry"/><primitive object={surface(c,emit,1,true)} attach="material"/></mesh>
}
function Ring({p,r,color,rotation=[Math.PI/2,0,0]}:{p:[number,number,number];r:number;color:string;rotation?:[number,number,number]}){
 return <mesh position={p} rotation={rotation}><torusGeometry args={[r,.035,8,40]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.55} roughness={.4}/></mesh>
}
function Sign({name,sub,color,p,width=3.4, billboard=false}:{name:string;sub?:string;color:string;p:[number,number,number];width?:number;billboard?:boolean}){
 const texture=useMemo(()=>{
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=180
   const ctx=canvas.getContext('2d')!
   ctx.fillStyle='#0c1821';ctx.fillRect(0,0,768,180);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(3,3,762,174)
   ctx.textAlign='center';ctx.fillStyle=color;ctx.font='600 24px system-ui';ctx.fillText(sub??'',384,47)
   ctx.fillStyle='#edf6fd';ctx.font='700 43px system-ui';ctx.fillText(name,384,110)
   ctx.fillStyle='#70dcb8';ctx.beginPath();ctx.arc(384,145,7,0,2*Math.PI);ctx.fill()
   const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t
 },[name,sub,color])
 useEffect(()=>()=>texture.dispose(),[texture])
 if(billboard)return <sprite position={p} scale={[width,width*.234,1]}><spriteMaterial map={texture} transparent depthTest={false}/></sprite>
 return <mesh position={p}><planeGeometry args={[width,width*.234]}/><meshBasicMaterial map={texture} side={THREE.DoubleSide}/></mesh>
}
function Server({x,z,color}:{x:number;z:number;color:string}){
 const items:BoxSpec[]=[{p:[0,1.04,0],s:[.85,2.05,.72],c:dark},{p:[0,1.04,.37],s:[.72,1.94,.035],c:gun}]
 for(let i=0;i<6;i++){items.push({p:[0,.32+i*.27,.397],s:[.62,.21,.045],c:'#182935'},{p:[.08,.32+i*.27,.431],s:[.33,.035,.025],c:'#7b8994'})}
 return <group position={[x,0,z]}><BoxBatch items={items}/>{[0,1,2,3,4,5].map(i=><Box key={i} p={[-.21,.32+i*.27,.431]} s={[.09,.045,.025]} c={color} emit={color}/>)}</group>
}
const monitorTextures=new Map<string,THREE.CanvasTexture>()
function monitorTexture(color:string){
 const cached=monitorTextures.get(color);if(cached)return cached
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=144
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#0a1821';ctx.fillRect(0,0,256,144)
 ctx.fillStyle='#27414d';ctx.fillRect(6,6,244,20);ctx.fillStyle='#a7c1cf';ctx.font='10px monospace';ctx.fillText('SIMULATION CONSOLE',12,19)
 ctx.strokeStyle='#243743';ctx.lineWidth=1;for(let x=14;x<245;x+=23){ctx.beginPath();ctx.moveTo(x,34);ctx.lineTo(x,110);ctx.stroke()}for(let y=34;y<=110;y+=19){ctx.beginPath();ctx.moveTo(14,y);ctx.lineTo(244,y);ctx.stroke()}
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();for(let x=14;x<244;x++){const y=72+Math.sin(x*.09)*22*Math.exp(-(x-14)/400);if(x===14)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke()
 ctx.fillStyle='#7098a5';ctx.fillText('ILLUSTRATIVE SIGNAL',13,132)
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;monitorTextures.set(color,t);return t
}
function Desk({x,z,color,rotate=0}:{x:number;z:number;color:string;rotate?:number}){
 return <group position={[x,0,z]} rotation={[0,rotate,0]}>
 <BoxBatch items={[{p:[0,.78,0],s:[1.78,.105,.74],c:white},{p:[-.71,.39,0],s:[.13,.78,.62],c:gun},{p:[.71,.39,0],s:[.13,.78,.62],c:gun},{p:[0,1.19,-.17],s:[.95,.59,.09],c:dark},{p:[0,.91,-.17],s:[.11,.18,.11],c:gun},{p:[0,.86,.18],s:[.64,.035,.24],c:'#172730'},{p:[0,.59,.83],s:[.46,.12,.43],c:gun},{p:[0,.82,1.01],s:[.46,.48,.12],c:gun}]}/>
 <mesh position={[0,1.19,-.114]}><planeGeometry args={[.86,.48]}/><meshBasicMaterial map={monitorTexture(color)} toneMapped={false}/></mesh>
 <Cyl p={[0,.32,.83]} r={.25} h={.13} c={gun}/>
 </group>
}
function Table({color}:{color:string}){
 return <><Box p={[0,.12,-.5]} s={[3,.22,2.55]} c={gun}/><Box p={[0,.65,-.5]} s={[2.45,1,1.9]} c={dark}/><Box p={[0,1.18,-.5]} s={[3,.17,2.5]} c={white}/><Box p={[0,1.29,.71]} s={[2.7,.07,.1]} c={color} emit={color}/></>
}
function Sphere({p,color,r=.68}:{p:[number,number,number];color:string;r?:number}){
 return <group position={p}><mesh><sphereGeometry args={[r,24,16]}/><meshStandardMaterial color={color} transparent opacity={.19} depthWrite={false} roughness={.2}/></mesh>
 <Ring p={[0,0,0]} r={r} color={color}/><Ring p={[0,0,0]} r={r} color={color} rotation={[0,0,0]}/><Ring p={[0,0,0]} r={r} color={color} rotation={[0,Math.PI/2,0]}/><mesh position={[.27,.36,.17]}><sphereGeometry args={[.1,12,10]}/><meshStandardMaterial color={white} emissive={color} emissiveIntensity={1}/></mesh></group>
}
function MicrowaveBench({color,scope=false}:{color:string;scope?:boolean}){
 return <group><Table color={color}/>
 {[-.82,.04,.88].map((x,i)=><group key={x}><Box p={[x,1.43,-.81]} s={[.76,.28,.65]} c={gun}/>
 <Box p={[x-.07,1.45,-.472]} s={[.4,.13,.025]} c="#172f41" emit={i===2?undefined:color}/>
 <Cyl p={[x+.24,1.59,-.48]} r={.065} h={.045} c="#a6845e"/>
 <Box p={[x,1.28,-.33]} s={[.62,.026,.12]} c="#374b58"/></group>)}
 <Box p={[0,1.29,-.18]} s={[2.48,.035,.055]} c="#b68451"/>
 {scope&&<><Box p={[.03,1.55,.31]} s={[.94,.54,.39]} c={dark}/><Box p={[0,1.56,.516]} s={[.64,.31,.02]} c="#244d47" emit="#50a98d"/></>}
 </group>
}
function OpticalBench({color}:{color:string}){
 return <group><Table color={color}/>
 <Box p={[0,1.29,-.52]} s={[2.65,.11,1.45]} c="#34444b"/>
 <Box p={[-.94,1.47,-.59]} s={[.48,.24,.33]} c={gun}/>
 <Box p={[.94,1.47,-.59]} s={[.37,.25,.37]} c={dark}/>
 <Box p={[.04,1.49,-.59]} s={[1.54,.018,.018]} c={color} emit={color} shadow={false}/>
 <Box p={[.16,1.49,-.21]} s={[.018,.018,.76]} c={color} emit={color} shadow={false}/>
 <group position={[.16,1.49,-.59]} rotation={[0,Math.PI/4,0]}><Box p={[0,0,0]} s={[.22,.25,.06]} c="#8aacc0" opacity={.62} shadow={false}/></group>
 {[-.44,.16,.63].map(x=><Cyl key={x} p={[x,1.39,-.59]} r={.08} h={.14} c={metal}/>)}
 </group>
}
function OperationsTable({color}:{color:string}){
 return <group><Table color={color}/><Box p={[0,1.32,-.47]} s={[2.57,.13,1.92]} c="#1b3a48"/>
 {[-.44,0,.44].map(z=><Box key={z} p={[0,1.39,-.45+z]} s={[2.19,.025,.09]} c="#82939b" shadow={false}/>)}
 {[-.82,0,.82].map((x,i)=><group key={x}><Box p={[x,1.5,-.77]} s={[.33,.23,.33]} c={i===1?white:gun}/>
 <Box p={[x,1.49,.08]} s={[.49,.21,.24]} c={color}/><Box p={[x,.99,.79]} s={[.44,.25,.05]} c="#334f5e" emit={i===1?color:undefined}/></group>)}</group>
}
function Equipment({room}:{room:Lab}){
 const color=room.color,id=room.id
 if(id===2||id===4||id===9)return <MicrowaveBench color={color} scope={id!==2}/>
 if(id===3)return <OpticalBench color={color}/>
 if(id===12)return <OperationsTable color={color}/>
 if(id===7||id===8) return <group position={[0,0,-.65]}><Box p={[0,.12,0]} s={[3.1,.24,2.65]} c={gun}/>
 <Cyl p={[0,.38,0]} r={1.04} h={.26} c={white}/><Cyl p={[0,1.17,0]} r={.25} h={1.51} c="#7e6753"/>
 {[.62,.94,1.25,1.56,1.94].map((y,i)=><group key={y}><Cyl p={[0,y,0]} r={.91-i*.055} h={.09} c={i%2?'#ab8155':white}/><Cyl p={[.36,y-.1,.18]} r={.045} h={.22} c="#bd9167"/></group>)}
 {[-1,1].map(x=><Box key={x} p={[x*1.08,1.2,0]} s={[.1,2.25,.1]} c={white}/>)}
 <Cyl p={[0,2.18,0]} r={.94} h={.22} c={dark}/><Server x={1.95} z={-.25} color={color}/><Box p={[0,2.45,0]} s={[2.3,.14,.26]} c={gun}/></group>
 if(id===6||id===11) return <group>{[-1.0,0,1.0].map((x,i)=><Server key={x} x={x} z={-.6+i*.1} color={color}/>)}
 <Box p={[0,.045,-.55]} s={[3.6,.08,2.4]} c={metal}/><Box p={[0,2.27,-.55]} s={[3.4,.11,.65]} c={gun}/><Box p={[0,2.18,-.18]} s={[3.15,.07,.08]} c={color} emit={color}/></group>
 return <><Table color={color}/>
 {id===1?<><Cyl p={[0,1.38,-.5]} r={.33} h={.13} c={metal}/><Sphere p={[0,1.99,-.5]} color={color}/></>:
 id===5?<group>{Array.from({length:6},(_,i)=>{const a=i*Math.PI/3,x=Math.cos(a)*.9,z=-.5+Math.sin(a)*.76;return <group key={i}><Cyl p={[x,1.43,z]} r={.13} h={.22} c={color} emit={color}/><mesh position={[x/2,1.32,(z-.5)/2]} rotation={[0,-a,0]}><boxGeometry args={[.9,.035,.035]}/><meshStandardMaterial color={color} emissive={color}/></mesh></group>})}<Cyl p={[0,1.45,-.5]} r={.22} h={.29} c={white}/></group>:
 id===10?<><Ring p={[0,1.51,-.5]} r={.92} color={color}/>{[0,1,2,3].map(i=><Cyl key={i} p={[Math.cos(i*Math.PI/2)*.92,1.54,-.5+Math.sin(i*Math.PI/2)*.92]} r={.21} h={.43} c={white}/>)}</>:
 <group>{[-.7,0,.7].map((x,i)=><group key={x}><Box p={[x,1.4,-.5]} s={[.52,.21,.88]} c={gun}/><Box p={[x,1.53,-.5]} s={[.4,.045,.67]} c={color} emit={color}/><Box p={[x,1.62,-.5]} s={[.17,.1,.17]} c={i===1?white:metal}/></group>)}</group>}
 </>
}
function Glass({x,z,w,d}:{x:number;z:number;w:number;d:number}){
 return <Box p={[x,1.45,z]} s={[w<d?w*.64:w,2.26,w<d?d:d*.64]} c="#c3d9df" opacity={.13} shadow={false}/>
}
function Room({room,selected,open,overview,walk,onSelect,onLaunch}:{room:Lab;selected:boolean;open:boolean;overview:boolean;walk:boolean;onSelect:()=>void;onLaunch:()=>void}){
 const c=room.color,front=ROOM_D/2,wall=(ROOM_W-DOOR_W)/2
 const wallSpans=[{x:0,z:-front,w:ROOM_W,d:.13},{x:-ROOM_W/2,z:0,w:.13,d:ROOM_D},{x:ROOM_W/2,z:0,w:.13,d:ROOM_D},{x:-(ROOM_W+DOOR_W)/4,z:front,w:wall,d:.13},{x:(ROOM_W+DOOR_W)/4,z:front,w:wall,d:.13}]
 const trim:BoxSpec[]=[{p:[0,.025,0],s:[ROOM_W,.05,ROOM_D],c:selected?'#3f555d':'#43505a'},{p:[0,.062,0],s:[ROOM_W-.42,.025,ROOM_D-.42],c:'#43545d'},{p:[0,ROOM_H-.08,front],s:[DOOR_W+.16,.16,.23],c:gun}]
 for(const span of wallSpans){trim.push({p:[span.x,.16,span.z],s:[span.w,.32,span.d],c:gun},{p:[span.x,2.72,span.z],s:[span.w,.22,span.d],c:gun})}
 for(const x of [-1,1]){trim.push({p:[x*DOOR_W/2,1.4,front],s:[.13,2.8,.2],c:metal});for(const z of [-1,1])trim.push({p:[x*(ROOM_W/2-.06),1.43,z*(front-.06)],s:[.2,ROOM_H,.2],c:metal})}
 return <group position={[room.x,0,room.z]}>
 <group onClick={e=>{e.stopPropagation();onSelect()}}>
 <BoxBatch items={trim}/>
 {wallSpans.map((span,i)=><Glass key={i} {...span}/>)}
 <Box p={[0,.09,front-.03]} s={[DOOR_W,.08,.23]} c={c} emit={c}/>
 <Box p={[0,2.68,-1.85]} s={[5.6,.09,.13]} c={white} emit={c}/>
 <Box p={[0,2.69,1.85]} s={[5.6,.09,.13]} c={white} emit={c}/>
 <Desk x={-3.35} z={-2.1} color={c} rotate={Math.PI/2}/>{(walk||(!overview&&selected))&&<Desk x={3.35} z={-2.1} color={c} rotate={-Math.PI/2}/>}
 <group onClick={e=>{if(selected&&!overview){e.stopPropagation();onLaunch()}}}><Equipment room={room}/></group>
 <Sign p={[0,2.96,front+.06]} name={room.name} sub={'ROOM '+String(room.id).padStart(2,'0')} color={c} width={3.7}/>
 {overview&&<Sign p={[0,3.65,front-.8]} name={room.name} sub={'ROOM '+String(room.id).padStart(2,'0')} color={c} width={4.7} billboard/>}
 </group>
 {!open&&<group onClick={e=>{e.stopPropagation();onSelect()}}><Box p={[0,1.32,front]} s={[DOOR_W-.13,2.5,.1]} c={'#6b9bb3'} opacity={.20} shadow={false}/><Box p={[0,1.32,front+.07]} s={[.08,2.5,.1]} c={metal}/></group>}
 {selected&&<group><Box p={[0,.075,-front+.08]} s={[ROOM_W-.2,.035,.09]} c={c} emit={c}/><Box p={[0,.075,front-.06]} s={[ROOM_W-.2,.035,.09]} c={c} emit={c}/><Box p={[-ROOM_W/2+.06,.075,0]} s={[.09,.035,ROOM_D-.2]} c={c} emit={c}/><Box p={[ROOM_W/2-.06,.075,0]} s={[.09,.035,ROOM_D-.2]} c={c} emit={c}/></group>}
 </group>
}
function Tiles(){
 const mesh=useRef<THREE.InstancedMesh>(null)
 useEffect(()=>{const m=mesh.current;if(!m)return;let i=0;const matrix=new THREE.Matrix4();for(let x=-14;x<=14;x+=2){for(let z=-21;z<=25;z+=2){matrix.makeTranslation(x,-.025,z);m.setMatrixAt(i++,matrix)}}m.instanceMatrix.needsUpdate=true},[])
 return <instancedMesh ref={mesh} args={[undefined,undefined,360]} receiveShadow><boxGeometry args={[1.97,.04,1.97]}/><meshStandardMaterial color="#3d4c57" roughness={.7} metalness={.12}/></instancedMesh>
}
function Facility({selected,mode,doors,onSelect,onLaunch}:{selected:Lab|null;mode:Mode;doors:ReadonlySet<number>;onSelect:(r:Lab)=>void;onLaunch:(r:Lab)=>void}){
 return <group>
 <Box p={[0,-.42,FLOOR_Z]} s={[FLOOR_W,.72,FLOOR_D]} c={'#131c24'}/>
 <Tiles/>
 {[-FLOOR_W/2,FLOOR_W/2].map(x=><Box key={x} p={[x,.3,FLOOR_Z]} s={[.15,.6,FLOOR_D]} c={gun}/>)}
 {[-FLOOR_D/2+FLOOR_Z,FLOOR_D/2+FLOOR_Z].map(z=><Box key={z} p={[0,.3,z]} s={[FLOOR_W,.6,.15]} c={gun}/>)}
 {[-5,5].map(x=><Box key={x} p={[x,.023,FLOOR_Z-2]} s={[.075,.03,39]} c={'#b3a16e'}/>)}
 {labs.map(room=><Room key={room.id} room={room} selected={room.id===selected?.id} open={doors.has(room.id)||mode!=='walk'} overview={mode==='overview'} walk={mode==='walk'} onSelect={()=>onSelect(room)} onLaunch={()=>{if(mode==='inspect')onLaunch(room)}}/>)}
 <group position={[0,0,23]}><Box p={[0,.027,0]} s={[12,.05,5.6]} c={'#344752'}/><Box p={[0,.55,-1.5]} s={[4.6,1.1,.95]} c={metal}/><Box p={[0,1.14,-1.5]} s={[4.8,.12,1.04]} c={white}/><Box p={[0,.78,-.99]} s={[4.15,.14,.06]} c={'#71d5d8'} emit={'#71d5d8'}/><Desk x={-4.3} z={-.3} color={'#71d5d8'} rotate={Math.PI/2}/><Desk x={4.3} z={-.3} color={'#71d5d8'} rotate={-Math.PI/2}/><Sign p={[0,2.25,-1.45]} name={'RECEPTION'} sub={'QUANTUM QUERY · CONTROL CENTRE'} color={'#71d5d8'} width={5.5} billboard={mode!=='walk'}/></group>
 </group>
}
function CameraRig({mode,selected,reset,doors,onDoor,onLocation,onEscape,onFps,travel,reducedMotion,onArrival}:Pick<Props,'mode'|'selected'|'reset'|'doors'|'onDoor'|'onLocation'|'onEscape'|'onFps'|'travel'|'reducedMotion'|'onArrival'>){
 const {camera,gl,invalidate,size}=useThree(), controls=useRef<ComponentRef<typeof OrbitControls>>(null),transition=useRef(true),goal=useRef(home.clone()),target=useRef(homeTarget.clone())
 const flight=useRef({start:home.clone(),lookFrom:homeTarget.clone(),elapsed:0,duration:1.15,lift:0})
 const keys=useRef(new Set<string>()),look=useRef({yaw:0,pitch:0,drag:false}),pos=useRef(new THREE.Vector3(0,1.65,25)),fps=useRef({frames:0,time:0}),lastRoom=useRef<number|null>(null)
 useEffect(()=>{
  if(mode==='walk'){
   const r=selected;pos.current.set(r?.x??0,1.65,r?r.z+ROOM_D/2+1:25);look.current.yaw=0;look.current.pitch=0;camera.position.copy(pos.current);camera.rotation.set(0,0,0,'YXZ');lastRoom.current=null;onLocation(null)
  }else{
   goal.current.copy(mode==='inspect'&&selected?new THREE.Vector3(selected.x+(travel?2.6:6.7),travel?4.8:8.3,selected.z+(travel?5.8:10)):home)
   target.current.copy(mode==='inspect'&&selected?new THREE.Vector3(selected.x,travel?1.2:1,selected.z):homeTarget)
   if(mode==='overview'){const fit=Math.min(1.45,Math.max(1,.85/(size.width/size.height)));goal.current.sub(homeTarget).multiplyScalar(fit).add(homeTarget)}
   const distance=camera.position.distanceTo(goal.current)
   flight.current.start.copy(camera.position);flight.current.lookFrom.copy(controls.current?.target??homeTarget)
   flight.current.elapsed=0;flight.current.duration=reducedMotion?0:travel?Math.min(1.42,Math.max(.85,distance/48)):.85
   flight.current.lift=travel?Math.min(4,distance*.085):0
   transition.current=true
   if(document.pointerLockElement===gl.domElement)document.exitPointerLock()
  }
  invalidate()
 },[mode,selected,reset,camera,gl,onLocation,travel,reducedMotion,invalidate,size.width,size.height])
 useEffect(()=>{
  if(mode!=='walk')return
  const down=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','escape'].includes(k)){e.preventDefault();keys.current.add(k);invalidate()}if(k==='e'&&!e.repeat){const d=nearestDoor(pos.current.x,pos.current.z);if(d)onDoor(d.id)}if(k==='escape')onEscape()}
  const up=(e:KeyboardEvent)=>{keys.current.delete(e.key.toLowerCase());invalidate()}
  const blur=()=>{keys.current.clear();look.current.drag=false}
  const pointerDown=()=>{look.current.drag=true;gl.domElement.focus()}
  const pointerUp=()=>{look.current.drag=false}
  const pointerMove=(e:PointerEvent)=>{if(!look.current.drag&&document.pointerLockElement!==gl.domElement)return;look.current.yaw-=e.movementX*.003;look.current.pitch=THREE.MathUtils.clamp(look.current.pitch-e.movementY*.003,-1.25,1.25);invalidate()}
  const lock=()=>{if(!document.pointerLockElement)look.current.drag=false}
  const canvas=gl.domElement;const walkKeys=keys.current
  document.addEventListener('keydown',down);document.addEventListener('keyup',up);window.addEventListener('blur',blur)
  canvas.addEventListener('pointerdown',pointerDown);window.addEventListener('pointerup',pointerUp);window.addEventListener('pointermove',pointerMove);document.addEventListener('pointerlockchange',lock)
  return()=>{document.removeEventListener('keydown',down);document.removeEventListener('keyup',up);window.removeEventListener('blur',blur);canvas.removeEventListener('pointerdown',pointerDown);window.removeEventListener('pointerup',pointerUp);window.removeEventListener('pointermove',pointerMove);document.removeEventListener('pointerlockchange',lock);walkKeys.clear()}
 },[gl,mode,onDoor,onEscape,invalidate])
 useFrame((_,raw)=>{
  const dt=Math.min(raw,.045);if(raw>.25)fps.current={frames:0,time:0};else{fps.current.frames++;fps.current.time+=raw}
  if(fps.current.time>=.5){if(!document.hidden)onFps(Math.round(fps.current.frames/fps.current.time),gl.info.render.calls,gl.info.render.triangles);fps.current={frames:0,time:0}}
  if(mode==='walk'){
   const key=keys.current,forward=Number(key.has('w')||key.has('arrowup'))-Number(key.has('s')||key.has('arrowdown')),side=Number(key.has('d')||key.has('arrowright'))-Number(key.has('a')||key.has('arrowleft')),angle=look.current.yaw,len=Math.hypot(forward,side)||1
   const speed=3.7*dt/len,dx=(-Math.sin(angle)*forward+Math.cos(angle)*side)*speed,dz=(-Math.cos(angle)*forward-Math.sin(angle)*side)*speed
   if(forward||side)invalidate()
   const next=moveWithCollision(pos.current.x,pos.current.z,dx,dz,doors);pos.current.x=next.x;pos.current.z=next.z
   camera.position.copy(pos.current);camera.rotation.set(look.current.pitch,angle,0,'YXZ')
   const active=roomAt(next.x,next.z)?.id??null;if(lastRoom.current!==active){lastRoom.current=active;onLocation(active)}
  }else if(transition.current&&controls.current){
   const f=flight.current;f.elapsed+=Math.min(raw,.1)
   const progress=f.duration===0?1:Math.min(1,f.elapsed/f.duration),a=flightEase(progress)
   camera.position.lerpVectors(f.start,goal.current,a);camera.position.setY(camera.position.y+flightLift(progress,f.lift))
   controls.current.target.lerpVectors(f.lookFrom,target.current,a);controls.current.update()
   if(progress>=1){transition.current=false;if(travel&&selected)onArrival(selected.id)}else invalidate()
  }
 })
 return mode==='walk'?null:<OrbitControls ref={controls} makeDefault enabled={!travel} enableDamping dampingFactor={.1} minDistance={4.5} maxDistance={125} maxPolarAngle={Math.PI*.49} onStart={()=>{transition.current=false}}/>
}
// Generate one small local lighting environment for reflections; no assets or network.
function Reflections({enabled}:{enabled:boolean}){
 const {gl,scene,invalidate}=useThree()
 useEffect(()=>{
  if(!enabled)return
  const model=new RoomEnvironment(),generator=new THREE.PMREMGenerator(gl)
  const target=generator.fromScene(model,.045,.1,100,{size:128})
  Object.assign(scene,{environment:target.texture,environmentIntensity:.58});invalidate()
  model.dispose();generator.dispose()
  return()=>{Object.assign(scene,{environment:null});target.dispose();invalidate()}
 },[gl,scene,invalidate,enabled])
 return null
}
function FacilityLight({quality,selected,mode,doors}:Pick<Props,'quality'|'selected'|'mode'|'doors'>){
 const light=useRef<THREE.DirectionalLight>(null),invalidate=useThree(s=>s.invalidate)
 // All room models are static between mode/door/selection changes. Camera motion
 // does not need to rebuild the world-space directional shadow map.
 useEffect(()=>{if(light.current){light.current.shadow.autoUpdate=false;light.current.shadow.needsUpdate=true;invalidate()}},[quality,selected,mode,doors,invalidate])
 return <directionalLight ref={light} position={[10,25,17]} color="#fff3df" intensity={2.25} castShadow={quality!=='low'} shadow-mapSize={quality==='high'?2048:1024} shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={35} shadow-camera-bottom={-35} shadow-normalBias={.025}/>
}
export default function FacilityScene(props:Props){
 const high=props.quality==='high',low=props.quality==='low'
 return <Canvas frameloop="demand" shadows={!low} dpr={low?1:high?[1,1.7]:[1,1.25]} camera={{position:home.toArray(),fov:44,near:.1,far:180}} gl={{antialias:!low,alpha:false,powerPreference:'high-performance'}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
 <color attach="background" args={['#10171c']}/><Reflections enabled={!low}/>
 <ambientLight intensity={.45}/><hemisphereLight args={['#e2ebf4','#49525a',1.1]}/>
 <FacilityLight quality={props.quality} selected={props.selected} mode={props.mode} doors={props.doors}/>
 <directionalLight position={[-18,15,-12]} color={'#cee3f5'} intensity={.85}/>
 <Facility selected={props.selected} mode={props.mode} doors={props.doors} onSelect={props.onSelect} onLaunch={props.onLaunch}/>
 <CameraRig mode={props.mode} selected={props.selected} reset={props.reset} doors={props.doors} onDoor={props.onDoor} onLocation={props.onLocation} onEscape={props.onEscape} onFps={props.onFps} travel={props.travel} reducedMotion={props.reducedMotion} onArrival={props.onArrival}/>
 </Canvas>
}
