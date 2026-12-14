export type Complex = readonly [number, number]
export type Matrix = readonly [readonly [Complex, Complex], readonly [Complex, Complex]]
export const gateNames = ['X','Y','Z','H','S','T','RX','RY','RZ'] as const
export type Gate = typeof gateNames[number]
const c = (r: number, i = 0): Complex => [r,i]
const add = ([a,b]:Complex,[x,y]:Complex) => c(a+x,b+y)
const mul = ([a,b]:Complex,[x,y]:Complex) => c(a*x-b*y,a*y+b*x)
export const probability = ([r,i]:Complex) => r*r+i*i
export function matrix(g:Gate, degrees=90):Matrix {
 const a=degrees*Math.PI/360, s=Math.sin(a), k=Math.cos(a), h=Math.SQRT1_2
 switch(g){
  case 'X':return [[c(0),c(1)],[c(1),c(0)]]
  case 'Y':return [[c(0),c(0,-1)],[c(0,1),c(0)]]
  case 'Z':return [[c(1),c(0)],[c(0),c(-1)]]
  case 'H':return [[c(h),c(h)],[c(h),c(-h)]]
  case 'S':return [[c(1),c(0)],[c(0),c(0,1)]]
  case 'T':return [[c(1),c(0)],[c(0),c(h,h)]]
  case 'RX':return [[c(k),c(0,-s)],[c(0,-s),c(k)]]
  case 'RY':return [[c(k),c(-s)],[c(s),c(k)]]
  case 'RZ':return [[c(k,-s),c(0)],[c(0),c(k,s)]]
 }
}
export function qubitState(theta:number,phase:number):Complex[] {
 const t=theta*Math.PI/360,p=phase*Math.PI/180,s=Math.sin(t)
 return [c(Math.cos(t)),c(s*Math.cos(p),s*Math.sin(p))]
}
export function bloch([a,b]:Complex[]):[number,number,number] {
 const [re,im]=mul(c(a[0],-a[1]),b)
 return [2*re,2*im,probability(a)-probability(b)]
}
export type Operation = {gate:Gate|'CNOT'; target:number; control?:number; angle?:number}
export function simulate(qubits:number,ops:Operation[]):Complex[] {
 if(!Number.isInteger(qubits)||qubits<1||qubits>5) throw new RangeError('Use 1–5 qubits')
 let state=Array.from({length:1<<qubits},(_,i)=>c(i===0?1:0))
 const mask=(q:number)=>{
  if(!Number.isInteger(q)||q<0||q>=qubits) throw new RangeError('Invalid qubit')
  return 1<<(qubits-q-1)
 }
 for(const op of ops){
  const bit=mask(op.target), next=state.slice()
  if(op.gate==='CNOT'){
   const ctrl=mask(op.control??-1)
   if(bit===ctrl) throw new RangeError('Control and target must differ')
   state.forEach((v,i)=>{if(i&ctrl)next[i^bit]=v})
  }else{
   const m=matrix(op.gate,op.angle)
   for(let i=0;i<state.length;i++) if(!(i&bit)){
    const j=i|bit
    next[i]=add(mul(m[0][0],state[i]),mul(m[0][1],state[j]))
    next[j]=add(mul(m[1][0],state[i]),mul(m[1][1],state[j]))
   }
  }
  state=next
 }
 return state
}
export function transform(state:Complex[],gate:Gate,angle:number):Complex[]{
 const m=matrix(gate,angle)
 return m.map(row=>add(mul(row[0],state[0]),mul(row[1],state[1])))
}
export function sample(state:Complex[],shots:number,random=Math.random){
 const weights=state.map(probability), counts=weights.map(()=>0)
 for(let shot=0;shot<shots;shot++){
  let threshold=random(), i=0
  while(i<weights.length-1&&threshold>=weights[i])threshold-=weights[i++]
  counts[i]++
 }
 return counts
}
