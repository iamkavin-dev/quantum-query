import type {Row} from '../types/lab'
const comparable=(ms:number)=>Number.isFinite(ms)&&ms>=0
export function summarizeArena(rows:Row[], fraction:number){
  const exact=rows.find(r=>/^exact/i.test(r.name))
  const simulated=rows.find(r=>/^QAOA/i.test(r.name))
  if(!exact||!simulated)return null
  const target=exact.score*fraction
  const reaches=(score:number)=>score+1e-9*Math.max(1,Math.abs(target))>=target
  const matching=rows.filter(r=>r!==simulated&&reaches(r.score)&&comparable(r.ms))
  const winner=matching.reduce<Row|undefined>((best,r)=>!best||r.ms<best.ms?r:best,undefined)
  return {exact,simulated,winner,target,simulationReached:reaches(simulated.score),gap:Math.max(0,exact.score-simulated.score)}
}
