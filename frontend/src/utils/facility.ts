export type Lab = {
  id: number; name: string; route: string; group: string; color: string; instrument: string; description: string; engine: 'Browser' | 'Hybrid' | 'FastAPI'; x: number; z: number
}
const source = [
  ['Qubit Lab','qubit','Foundations','#68d7e9','State preparation station','Prepare pure qubit states, inspect amplitudes and measure probabilities.','Browser'],
  ['Gate Lab','gates','Foundations','#8eaeef','Microwave gate-control console','Compare single-qubit gate matrices and before-and-after states.','Browser'],
  ['Entanglement Lab','entanglement','Foundations','#78e1bf','Optical bench with splitter and detectors','Generate Bell states and explore measurement correlations.','Browser'],
  ['Circuit Lab','circuits','Foundations','#68d7e9','Circuit-control and readout bench','Build and execute a circuit using exact statevector simulation.','Browser'],
  ['Graph Studio','graph','Optimization','#8eaeef','Network topology table','Edit weighted graphs, inspect connectivity and generate Max-Cut problems.','Browser'],
  ['Classical Lab','classical','Optimization','#78e1bf','Classical compute cluster','Run exact and heuristic solvers on the active graph.','Browser'],
  ['QAOA Lab','qaoa','Quantum algorithms','#68d7e9','Superconducting processor cryostat cutaway','Explore variational parameters, circuit execution and Max-Cut solutions.','Hybrid'],
  ['VQE Lab','vqe','Quantum algorithms','#8eaeef','Variational spectroscopy cryostat cutaway','Minimize the energy of an illustrative one-qubit Hamiltonian.','Browser'],
  ['Noise Lab','noise','Quantum algorithms','#78e1bf','Noise injection and readout bench','Compare ideal and noisy circuits with simulated quantum channels.','FastAPI'],
  ['Hybrid Loop','hybrid','Research','#68d7e9','Feedback control ring','Run live classical parameter updates and exact quantum feedback.','Hybrid'],
  ['Algorithm Arena','benchmark','Research','#8eaeef','Benchmark wall','Compare classical and quantum simulation results and runtime.','Hybrid'],
  ['Applications Lab','applications','Research','#78e1bf','Applied optimization table','Explore logistics, scheduling, finance and other practical cases.','FastAPI'],
] as const
export const ROOM_W=8.3, ROOM_D=7.2, ROOM_H=2.85, DOOR_W=2.25
export const FLOOR_W=31, FLOOR_D=49, FLOOR_Z=2
export const labs:Lab[]=source.map(([name,route,group,color,instrument,description,engine],i)=>({id:i+1,name,route,group,color,instrument,description,engine,x:((i%3)-1)*10,z:Math.floor(i/3)*9.5-15}))
export type Barrier={x:number;z:number;width:number;depth:number;door?:number}
export const roomWalls:Barrier[]=labs.flatMap(r=>[
  {x:r.x-ROOM_W/2,z:r.z,width:.15,depth:ROOM_D},
  {x:r.x+ROOM_W/2,z:r.z,width:.15,depth:ROOM_D},
  {x:r.x,z:r.z-ROOM_D/2,width:ROOM_W,depth:.15},
  {x:r.x-(ROOM_W+DOOR_W)/4,z:r.z+ROOM_D/2,width:(ROOM_W-DOOR_W)/2,depth:.15},
  {x:r.x+(ROOM_W+DOOR_W)/4,z:r.z+ROOM_D/2,width:(ROOM_W-DOOR_W)/2,depth:.15},
  {x:r.x,z:r.z+ROOM_D/2,width:DOOR_W,depth:.15,door:r.id},
])

// Approximate solid equipment footprints; keep the doorway and front aisle open.
export const furniture:Barrier[]=labs.flatMap(r=>{
 const width=r.id===6||r.id===11?3.6:r.id===7||r.id===8?3.1:3
 return [
  {x:r.x,z:r.z-.5,width,depth:2.6},
  {x:r.x-3.02,z:r.z-2.1,width:1.55,depth:1.8},
  {x:r.x+3.02,z:r.z-2.1,width:1.55,depth:1.8},
  ...(r.id===7||r.id===8?[{x:r.x+1.95,z:r.z-.9,width:.85,depth:.72}]:[]),
 ]
}).concat([{x:0,z:21.5,width:4.8,depth:1.05}])
const walkBarriers=[...roomWalls,...furniture]
export const roomAt=(x:number,z:number)=>labs.find(r=>Math.abs(x-r.x)<ROOM_W/2&&Math.abs(z-r.z)<ROOM_D/2)
export const nearestDoor=(x:number,z:number)=>labs.find(r=>Math.hypot(x-r.x,z-(r.z+ROOM_D/2))<1.8)
export function walkable(x:number,z:number,doors:ReadonlySet<number>,radius=.23){
  if(Math.abs(x)>FLOOR_W/2-radius||Math.abs(z-FLOOR_Z)>FLOOR_D/2-radius)return false
  return !walkBarriers.some(w=>(w.door===undefined||!doors.has(w.door))&&Math.abs(x-w.x)<w.width/2+radius&&Math.abs(z-w.z)<w.depth/2+radius)
}
export function moveWithCollision(x:number,z:number,dx:number,dz:number,doors:ReadonlySet<number>){
  const nextX=walkable(x+dx,z,doors)?x+dx:x
  return {x:nextX,z:walkable(nextX,z+dz,doors)?z+dz:z}
}

/** Quintic easing stops with zero velocity and acceleration at both ends. */
export function flightEase(t:number){const u=Math.max(0,Math.min(1,t));return u*u*u*(u*(u*6-15)+10)}
/** Connect two points with a gentle lifted arc, keeping the camera above walls. */
export function flightLift(progress:number,height:number){return Math.sin(Math.PI*flightEase(progress))*Math.max(0,height)}
