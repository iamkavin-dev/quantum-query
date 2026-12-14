import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {OrbitControls} from '@react-three/drei/core/OrbitControls.js'
import {useEffect,useMemo,useRef} from 'react'
import type {ComponentRef} from 'react'
import * as THREE from 'three'
import {labs,ROOM_W,ROOM_D,ROOM_H,DOOR_W,FLOOR_W,FLOOR_D,FLOOR_Z,moveWithCollision,nearestDoor,roomAt} from '../../utils/facility'
import type {Lab} from '../../utils/facility'

export type Mode='overview'|'inspect'|'walk'|'plan'
export type Quality='low'|'balanced'|'high'
type Props={mode:Mode;selected:Lab|null;quality:Quality;reset:number;doors:ReadonlySet<number>;onSelect:(lab:Lab)=>void;onLaunch:(lab:Lab)=>void;onDoor:(id:number)=>void;onLocation:(id:number|null)=>void;onEscape:()=>void;onFps:(fps:number)=>void}
const white='#c7d5df', metal='#536575', gun='#293943', dark='#101d27'
const home=new THREE.Vector3(28,53,43), homeTarget=new THREE.Vector3(0,0,FLOOR_Z+3)
function Box({p,s,c=metal,emit,opacity=1,shadow=true}:{p:[number,number,number];s:[number,number,number];c?:string;emit?:string;opacity?:number;shadow?:boolean}){
 return <mesh position={p} castShadow={shadow} receiveShadow={shadow}><boxGeometry args={s}/><meshStandardMaterial color={c} roughness={.48} metalness={.36} emissive={emit??'#000000'} emissiveIntensity={emit ? .55:0} transparent={opacity<1} opacity={opacity} depthWrite={opacity===1}/></mesh>
}
function Cyl({p,r=.4,h=.6,c=metal,emit}:{p:[number,number,number];r?:number;h?:number;c?:string;emit?:string}){
 return <mesh position={p} castShadow receiveShadow><cylinderGeometry args={[r,r,h,24]}/><meshStandardMaterial color={c} metalness={.55} roughness={.38} emissive={emit??'#000000'} emissiveIntensity={emit ? .45:0}/></mesh>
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
 return <group position={[x,0,z]}><Box p={[0,1.04,0]} s={[.85,2.05,.72]} c={dark}/><Box p={[0,1.04,.37]} s={[.72,1.94,.035]} c={gun}/>
 {[0,1,2,3,4,5].map(i=><group key={i}><Box p={[0,.32+i*.27,.397]} s={[.62,.21,.045]} c={'#182935'}/><Box p={[-.21,.32+i*.27,.431]} s={[.09,.045,.025]} c={color} emit={color}/><Box p={[.08,.32+i*.27,.431]} s={[.33,.035,.025]} c={'#7b8994'}/></group>)}</group>
}
function Desk({x,z,color,rotate=0}:{x:number;z:number;color:string;rotate?:number}){
 return <group position={[x,0,z]} rotation={[0,rotate,0]}>
 <Box p={[0,.78,0]} s={[1.78,.105,.74]} c={white}/><Box p={[-.71,.39,0]} s={[.13,.78,.62]} c={gun}/><Box p={[.71,.39,0]} s={[.13,.78,.62]} c={gun}/>
 <Box p={[0,1.19,-.17]} s={[.95,.59,.09]} c={dark}/><Box p={[0,1.19,-.115]} s={[.86,.48,.015]} c={'#234854'} emit={color}/><Box p={[0,.91,-.17]} s={[.11,.18,.11]} c={gun}/>
 <Box p={[0,.86,.18]} s={[.64,.035,.24]} c={'#172730'}/>
 <Cyl p={[0,.32,.83]} r={.25} h={.13} c={gun}/><Box p={[0,.59,.83]} s={[.46,.12,.43]} c={gun}/><Box p={[0,.82,1.01]} s={[.46,.48,.12]} c={gun}/>
 </group>
}
function Table({color}:{color:string}){
 return <><Box p={[0,.12,-.5]} s={[3,.22,2.55]} c={gun}/><Box p={[0,.65,-.5]} s={[2.45,1,1.9]} c={dark}/><Box p={[0,1.18,-.5]} s={[3,.17,2.5]} c={white}/><Box p={[0,1.29,.71]} s={[2.7,.07,.1]} c={color} emit={color}/></>
}
function Sphere({p,color,r=.68}:{p:[number,number,number];color:string;r?:number}){
 return <group position={p}><mesh><sphereGeometry args={[r,24,16]}/><meshStandardMaterial color={color} transparent opacity={.19} depthWrite={false} roughness={.2}/></mesh>
 <Ring p={[0,0,0]} r={r} color={color}/><Ring p={[0,0,0]} r={r} color={color} rotation={[0,0,0]}/><Ring p={[0,0,0]} r={r} color={color} rotation={[0,Math.PI/2,0]}/><mesh position={[.27,.36,.17]}><sphereGeometry args={[.1,12,10]}/><meshStandardMaterial color={white} emissive={color} emissiveIntensity={1}/></mesh></group>
}
function Equipment({room}:{room:Lab}){
 const color=room.color,id=room.id
 if(id===7||id===8||id===9) return <group position={[0,0,-.65]}><Box p={[0,.12,0]} s={[3.1,.24,2.65]} c={gun}/>
 <Cyl p={[0,.38,0]} r={1.04} h={.26} c={white}/><Cyl p={[0,1.15,0]} r={.73} h={1.25} c={metal}/>
 {[.62,.94,1.25,1.56,1.94].map((y,i)=><group key={y}><Cyl p={[0,y,0]} r={.91-i*.055} h={.09} c={i%2?'#b98e4b':white}/><Ring p={[0,y+.07,0]} r={.84-i*.055} color={color}/></group>)}
 {[-1,1].map(x=><Box key={x} p={[x*1.08,1.2,0]} s={[.1,2.25,.1]} c={white}/>)}
 <Cyl p={[0,2.18,0]} r={.94} h={.22} c={dark}/><Box p={[0,2.45,0]} s={[2.3,.14,.26]} c={gun}/></group>
 if(id===6||id===11) return <group>{[-1.0,0,1.0].map((x,i)=><Server key={x} x={x} z={-.6+i*.1} color={color}/>)}
 <Box p={[0,.045,-.55]} s={[3.6,.08,2.4]} c={metal}/><Box p={[0,2.27,-.55]} s={[3.4,.11,.65]} c={gun}/><Box p={[0,2.18,-.18]} s={[3.15,.07,.08]} c={color} emit={color}/></group>
 return <><Table color={color}/>
 {id===1?<><Cyl p={[0,1.38,-.5]} r={.33} h={.13} c={metal}/><Sphere p={[0,1.99,-.5]} color={color}/></>:
 id===3?<><Sphere p={[-.83,1.81,-.5]} color={color} r={.52}/><Sphere p={[.83,1.81,-.5]} color={color} r={.52}/><Box p={[0,1.95,-.5]} s={[1,.035,.035]} c={color} emit={color}/></>:
 id===5||id===12?<group>{Array.from({length:6},(_,i)=>{const a=i*Math.PI/3,x=Math.cos(a)*.9,z=-.5+Math.sin(a)*.76;return <group key={i}><Cyl p={[x,1.43,z]} r={.13} h={.22} c={color} emit={color}/><mesh position={[x/2,1.32,(z-.5)/2]} rotation={[0,-a,0]}><boxGeometry args={[.9,.035,.035]}/><meshStandardMaterial color={color} emissive={color}/></mesh></group>})}<Cyl p={[0,1.45,-.5]} r={.22} h={.29} c={white}/></group>:
 id===10?<><Ring p={[0,1.51,-.5]} r={.92} color={color}/>{[0,1,2,3].map(i=><Cyl key={i} p={[Math.cos(i*Math.PI/2)*.92,1.54,-.5+Math.sin(i*Math.PI/2)*.92]} r={.21} h={.43} c={white}/>)}</>:
 <group>{[-.7,0,.7].map((x,i)=><group key={x}><Box p={[x,1.4,-.5]} s={[.52,.21,.88]} c={gun}/><Box p={[x,1.53,-.5]} s={[.4,.045,.67]} c={color} emit={color}/><Box p={[x,1.62,-.5]} s={[.17,.1,.17]} c={i===1?white:metal}/></group>)}</group>}
 </>
}
function Glass({x,z,w,d}:{x:number;z:number;w:number;d:number}){
 return <><Box p={[x,.16,z]} s={[w,.32,d]} c={gun}/><Box p={[x,1.45,z]} s={[w<d?w*.64:w,2.26,w<d?d:d*.64]} c={'#78b3cd'} opacity={.16} shadow={false}/><Box p={[x,2.72,z]} s={[w,.22,d]} c={gun}/></>
}
function Room({room,selected,open,overview,onSelect,onLaunch}:{room:Lab;selected:boolean;open:boolean;overview:boolean;onSelect:()=>void;onLaunch:()=>void}){
 const c=room.color,front=ROOM_D/2,wall=(ROOM_W-DOOR_W)/2
 return <group position={[room.x,0,room.z]}>
 <group onClick={e=>{e.stopPropagation();onSelect()}}>
 <Box p={[0,.025,0]} s={[ROOM_W,.05,ROOM_D]} c={selected?'#34535d':'#243642'}/>
 <Box p={[0,.062,0]} s={[ROOM_W-.42,.025,ROOM_D-.42]} c={'#2e424b'}/>
 <Glass x={0} z={-front} w={ROOM_W} d={.13}/>
 <Glass x={-ROOM_W/2} z={0} w={.13} d={ROOM_D}/>
 <Glass x={ROOM_W/2} z={0} w={.13} d={ROOM_D}/>
 <Glass x={-(ROOM_W+DOOR_W)/4} z={front} w={wall} d={.13}/>
 <Glass x={(ROOM_W+DOOR_W)/4} z={front} w={wall} d={.13}/>
 {[-1,1].flatMap(x=>[-1,1].map(z=><Box key={x+':'+z} p={[x*(ROOM_W/2-.06),1.43,z*(front-.06)]} s={[.2,ROOM_H,.2]} c={metal}/>))}
 <Box p={[0,ROOM_H-.08,front]} s={[DOOR_W+.16,.16,.23]} c={gun}/>
 {[-1,1].map(x=><Box key={x} p={[x*DOOR_W/2,1.4,front]} s={[.13,2.8,.2]} c={metal}/>)}
 <Box p={[0,.09,front-.03]} s={[DOOR_W,.08,.23]} c={c} emit={c}/>
 <Box p={[0,2.68,-1.85]} s={[5.6,.09,.13]} c={white} emit={c}/>
 <Box p={[0,2.69,1.85]} s={[5.6,.09,.13]} c={white} emit={c}/>
 <Desk x={-2.82} z={-1.6} color={c} rotate={Math.PI/2}/><Desk x={2.82} z={-1.6} color={c} rotate={-Math.PI/2}/>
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
 return <instancedMesh ref={mesh} args={[undefined,undefined,360]} receiveShadow><boxGeometry args={[1.97,.04,1.97]}/><meshStandardMaterial color="#25333d" roughness={.76} metalness={.2}/></instancedMesh>
}
function Facility({selected,mode,doors,onSelect,onLaunch}:{selected:Lab|null;mode:Mode;doors:ReadonlySet<number>;onSelect:(r:Lab)=>void;onLaunch:(r:Lab)=>void}){
 return <group>
 <Box p={[0,-.42,FLOOR_Z]} s={[FLOOR_W,.72,FLOOR_D]} c={'#131c24'}/>
 <Tiles/>
 {[-FLOOR_W/2,FLOOR_W/2].map(x=><Box key={x} p={[x,.3,FLOOR_Z]} s={[.15,.6,FLOOR_D]} c={gun}/>)}
 {[-FLOOR_D/2+FLOOR_Z,FLOOR_D/2+FLOOR_Z].map(z=><Box key={z} p={[0,.3,z]} s={[FLOOR_W,.6,.15]} c={gun}/>)}
 {[-5,5].map(x=><Box key={x} p={[x,.023,FLOOR_Z-2]} s={[.075,.03,39]} c={'#7b8890'}/>)}
 {labs.map(room=><Room key={room.id} room={room} selected={room.id===selected?.id} open={doors.has(room.id)||mode!=='walk'} overview={mode==='overview'} onSelect={()=>onSelect(room)} onLaunch={()=>{if(mode==='inspect')onLaunch(room)}}/>)}
 <group position={[0,0,23]}><Box p={[0,.027,0]} s={[12,.05,5.6]} c={'#344752'}/><Box p={[0,.55,-1.5]} s={[4.6,1.1,.95]} c={metal}/><Box p={[0,1.14,-1.5]} s={[4.8,.12,1.04]} c={white}/><Box p={[0,.78,-.99]} s={[4.15,.14,.06]} c={'#71d5d8'} emit={'#71d5d8'}/><Desk x={-4.3} z={-.3} color={'#71d5d8'} rotate={Math.PI/2}/><Desk x={4.3} z={-.3} color={'#71d5d8'} rotate={-Math.PI/2}/><Sign p={[0,2.25,-1.45]} name={'RECEPTION'} sub={'QUANTUM QUERY · CONTROL CENTRE'} color={'#71d5d8'} width={5.5} billboard={mode!=='walk'}/></group>
 </group>
}
function CameraRig({mode,selected,reset,doors,onDoor,onLocation,onEscape,onFps}:Pick<Props,'mode'|'selected'|'reset'|'doors'|'onDoor'|'onLocation'|'onEscape'|'onFps'>){
 const {camera,gl}=useThree(), controls=useRef<ComponentRef<typeof OrbitControls>>(null),transition=useRef(true),goal=useRef(home.clone()),target=useRef(homeTarget.clone())
 const keys=useRef(new Set<string>()),look=useRef({yaw:0,pitch:0,drag:false}),pos=useRef(new THREE.Vector3(0,1.65,25)),fps=useRef({frames:0,time:0}),lastRoom=useRef<number|null>(null)
 useEffect(()=>{
  if(mode==='walk'){
   const r=selected;pos.current.set(r?.x??0,1.65,r?r.z+ROOM_D/2+1:25);look.current.yaw=0;look.current.pitch=0;camera.position.copy(pos.current);camera.rotation.set(0,0,0,'YXZ');lastRoom.current=null;onLocation(null)
  }else{
   goal.current.copy(mode==='inspect'&&selected?new THREE.Vector3(selected.x+6.7,8.3,selected.z+10):home)
   target.current.copy(mode==='inspect'&&selected?new THREE.Vector3(selected.x,1,selected.z):homeTarget)
   transition.current=true
   if(document.pointerLockElement===gl.domElement)document.exitPointerLock()
  }
 },[mode,selected,reset,camera,gl,onLocation])
 useEffect(()=>{
  if(mode!=='walk')return
  const down=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','escape'].includes(k)){e.preventDefault();keys.current.add(k)}if(k==='e'&&!e.repeat){const d=nearestDoor(pos.current.x,pos.current.z);if(d)onDoor(d.id)}if(k==='escape')onEscape()}
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase())
  const blur=()=>{keys.current.clear();look.current.drag=false}
  const pointerDown=()=>{look.current.drag=true;gl.domElement.focus()}
  const pointerUp=()=>{look.current.drag=false}
  const pointerMove=(e:PointerEvent)=>{if(!look.current.drag&&document.pointerLockElement!==gl.domElement)return;look.current.yaw-=e.movementX*.003;look.current.pitch=THREE.MathUtils.clamp(look.current.pitch-e.movementY*.003,-1.25,1.25)}
  const lock=()=>{if(!document.pointerLockElement)look.current.drag=false}
  const canvas=gl.domElement;const walkKeys=keys.current
  document.addEventListener('keydown',down);document.addEventListener('keyup',up);window.addEventListener('blur',blur)
  canvas.addEventListener('pointerdown',pointerDown);window.addEventListener('pointerup',pointerUp);window.addEventListener('pointermove',pointerMove);document.addEventListener('pointerlockchange',lock)
  return()=>{document.removeEventListener('keydown',down);document.removeEventListener('keyup',up);window.removeEventListener('blur',blur);canvas.removeEventListener('pointerdown',pointerDown);window.removeEventListener('pointerup',pointerUp);window.removeEventListener('pointermove',pointerMove);document.removeEventListener('pointerlockchange',lock);walkKeys.clear()}
 },[gl,mode,onDoor,onEscape])
 useFrame((_,raw)=>{
  const dt=Math.min(raw,.045);fps.current.frames++;fps.current.time+=raw
  if(fps.current.time>=1){onFps(Math.round(fps.current.frames/fps.current.time));fps.current={frames:0,time:0}}
  if(mode==='walk'){
   const key=keys.current,forward=Number(key.has('w')||key.has('arrowup'))-Number(key.has('s')||key.has('arrowdown')),side=Number(key.has('d')||key.has('arrowright'))-Number(key.has('a')||key.has('arrowleft')),angle=look.current.yaw,len=Math.hypot(forward,side)||1
   const speed=3.7*dt/len,dx=(-Math.sin(angle)*forward+Math.cos(angle)*side)*speed,dz=(-Math.cos(angle)*forward-Math.sin(angle)*side)*speed
   const next=moveWithCollision(pos.current.x,pos.current.z,dx,dz,doors);pos.current.x=next.x;pos.current.z=next.z
   camera.position.copy(pos.current);camera.rotation.set(look.current.pitch,angle,0,'YXZ')
   const active=roomAt(next.x,next.z)?.id??null;if(lastRoom.current!==active){lastRoom.current=active;onLocation(active)}
  }else if(transition.current&&controls.current){
   const a=1-Math.exp(-dt*5)
   camera.position.lerp(goal.current,a);controls.current.target.lerp(target.current,a);controls.current.update()
   if(camera.position.distanceTo(goal.current)<.025&&controls.current.target.distanceTo(target.current)<.025){camera.position.copy(goal.current);controls.current.target.copy(target.current);controls.current.update();transition.current=false}
  }
 })
 return mode==='walk'?null:<OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.1} minDistance={4.5} maxDistance={110} maxPolarAngle={Math.PI*.49} onStart={()=>{transition.current=false}}/>
}
export default function FacilityScene(props:Props){
 const high=props.quality==='high',low=props.quality==='low'
 return <Canvas shadows={!low} dpr={low?1:high?[1,1.7]:[1,1.25]} camera={{position:home.toArray(),fov:42,near:.1,far:180}} gl={{antialias:!low,alpha:false,powerPreference:'high-performance'}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.28}}>
 <color attach="background" args={['#0a1118']}/>
 <ambientLight intensity={1.35}/><hemisphereLight args={['#c9e0ff','#292f37',1.8]}/>
 <directionalLight position={[10,25,17]} intensity={2.6} castShadow={!low} shadow-mapSize={high?2048:1024} shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={35} shadow-camera-bottom={-35} shadow-normalBias={.025}/>
 <directionalLight position={[-18,15,-12]} color={'#85bdd8'} intensity={1.25}/>
 <Facility selected={props.selected} mode={props.mode} doors={props.doors} onSelect={props.onSelect} onLaunch={props.onLaunch}/>
 <CameraRig mode={props.mode} selected={props.selected} reset={props.reset} doors={props.doors} onDoor={props.onDoor} onLocation={props.onLocation} onEscape={props.onEscape} onFps={props.onFps}/>
 </Canvas>
}
