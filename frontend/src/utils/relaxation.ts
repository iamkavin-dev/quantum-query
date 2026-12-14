export type Channel='amplitude'|'phase'|'combined'
export function relaxation(channel:Channel, strength:number){
  const amplitude=channel==='phase'?0:strength
  const phase=channel==='amplitude'?0:strength
  const coherence=Math.sqrt((1-amplitude)*(1-phase))/2
  return {p1:(1-amplitude)/2,coherence,purity:(1+amplitude**2+4*coherence**2)/2}
}
