export type Angles={gamma:number;beta:number}
export type Trial=Angles&{expected:number}
export function bestTrial<T extends Trial>(trials:readonly T[]):T|undefined{
  return trials.reduce<T|undefined>((best,t)=>!best||t.expected>best.expected?t:best,undefined)
}
// Coarse bounded search followed by progressively finer coordinate searches.
// Angles are proposals, never fabricated scores. Each proposal is evaluated by
// the exact circuit engine; the following proposals depend on the actual best.
export function nextAngles(history:readonly Trial[],seed:number,maxWeight:number,budget:number):Angles{
  const at=history.length,weight=Math.max(.01,maxWeight)
  if(!at)return {gamma:0,beta:0}
  let n=(seed+Math.imul(at,2654435761))>>>0
  const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const anchors=[[Math.PI/2,Math.PI/8],[.6,.35],[.3,.25],[1.1,.25],[2.2,.35],[.8,.55],[2.8,.6],[4.2,1.1]]
  const explore=Math.min(anchors.length,Math.max(4,Math.floor(budget/3)))
  if(at<=explore){
    const [g,b]=anchors[at-1]
    if(at<=2)return {gamma:g/weight,beta:b}
    return {gamma:(g+(rand()-.5)*.18)/weight,beta:b+(rand()-.5)*.08}
  }
  const best=bestTrial(history)!
  const local=at-explore-1, step=.4*.57**Math.floor(local/4)
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
  const [x,y]=dirs[(local+(seed%4))%4]
  // Beta's pi/2 symmetry is valid for Max-Cut by global bit-flip symmetry;
  // gamma is sampled only on the displayed finite domain (not assumed periodic).
  return {gamma:Math.max(0,Math.min(2*Math.PI/weight,best.gamma+x*step/weight)),
    beta:((best.beta+y*step*.5)%(Math.PI/2)+Math.PI/2)%(Math.PI/2)}
}
