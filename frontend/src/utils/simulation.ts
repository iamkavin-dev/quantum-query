import type { Distribution, Graph, Row, Run } from '../types/lab'

export const triangle: Graph = { nodes: 3, edges: [{u:0,v:1,weight:1},{u:1,v:2,weight:1},{u:0,v:2,weight:1}] }
export const bitsLabel = (bits: number, nodes: number) => bits.toString(2).padStart(nodes, '0')
export function rng(seed: number) {
  let n = seed >>> 0
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296)
}
export function generate(nodes: number, density: number, weight: boolean, seed: number): Graph {
  const rand = rng(seed), edges = []
  for (let u = 0; u < nodes; u++) for (let v = u+1; v < nodes; v++) {
    if (rand() < density) edges.push({u,v,weight: weight ? 1 + Math.floor(rand()*9) : 1})
  }
  return { nodes, edges }
}
export function validateGraph(g: unknown): g is Graph {
  if (!g || typeof g !== 'object') return false
  const candidate = g as Graph
  if (!Number.isInteger(candidate.nodes) || candidate.nodes < 2 || candidate.nodes > 10 || !Array.isArray(candidate.edges) || candidate.edges.length > 45) return false
  const seen = new Set<string>()
  for (const e of candidate.edges) {
    if (!e || !Number.isInteger(e.u) || !Number.isInteger(e.v) || e.u < 0 || e.v < 0 || e.u >= candidate.nodes || e.v >= candidate.nodes || e.u === e.v || !Number.isFinite(e.weight) || e.weight <= 0 || e.weight > 100) return false
    const key = [e.u,e.v].sort((a,b)=>a-b).join(':')
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}
export function allCosts(g: Graph) {
  return Array.from({length: 1 << g.nodes}, (_, bit) => g.edges.reduce((n,e) => n + ((((bit >> e.u) ^ (bit >> e.v)) & 1) ? e.weight : 0), 0))
}
export function classical(g: Graph, seed: number, trace?: (name: string, score: number) => void, onPreparation?: (ms: number)=>void): Row[] {
  const prepStart=performance.now(),c=allCosts(g);onPreparation?.(performance.now()-prepStart)
  const rand=rng(seed)
  const run = (name: string, solve: () => number) => {
    const t = performance.now(), bits = solve()
    return { name, bits, score: c[bits], ms: performance.now() - t }
  }
  return [
    run('Exact enumeration', () => c.reduce((best,v,i)=>{
      const next=v>c[best]?i:best; trace?.('Exact enumeration',c[next]); return next
    },0)),
    run('Greedy', () => {
      let b = 0
      trace?.('Greedy',c[b])
      for (;;) {
        let k = b
        for (let i = 0; i < g.nodes; i++) if (c[b ^ (1<<i)] > c[k]) k = b ^ (1<<i)
        if (k === b) return b
        b = k
        trace?.('Greedy',c[b])
      }
    }),
    run('Annealing', () => {
      let b = Math.floor(rand()*c.length), best = b
      const t = Math.max(1, g.edges.reduce((n,e)=>n+e.weight,0)/g.nodes)
      for(let i=0;i<240;i++){
        const k=b^(1<<Math.floor(rand()*g.nodes)), delta=c[k]-c[b]
        if(delta>=0 || rand()<Math.exp(delta/(t*.98**i))) b=k
        if(c[b]>c[best]) best=b
        trace?.('Annealing',c[best])
      }
      return best
    }),
    run('Random sampling', () => {
      let best=0
      for(let i=0;i<64;i++){const k=Math.floor(rand()*c.length);if(c[k]>c[best])best=k;trace?.('Random sampling',c[best])}
      return best
    }),
  ]
}
export function probabilities(g: Graph, params: number[], cost = allCosts(g)) {
  const r = new Float64Array(cost.length).fill(1 / Math.sqrt(cost.length))
  const im = new Float64Array(cost.length)
  for (let layer=0;layer<params.length;layer+=2) {
    for(let i=0;i<r.length;i++){
      const a=-params[layer]*cost[i], old=r[i]
      r[i]=old*Math.cos(a)-im[i]*Math.sin(a)
      im[i]=old*Math.sin(a)+im[i]*Math.cos(a)
    }
    const c=Math.cos(params[layer+1]), s=Math.sin(params[layer+1])
    for(let q=0;q<g.nodes;q++) for(let i=0;i<r.length;i++){
      if(i&(1<<q)) continue
      const j=i|(1<<q), a=r[i], b=im[i], d=r[j], e=im[j]
      r[i]=c*a+s*e; im[i]=c*b-s*d; r[j]=c*d+s*b; im[j]=c*e-s*a
    }
  }
  return r.map((v,i)=>v*v+im[i]*im[i])
}
export function qaoa(g: Graph, depth: number, shots: number, seed: number): Run {
  const start=performance.now(), c=allCosts(g), max=Math.max(...c), rand=rng(seed)
  const scale=Math.max(1,...g.edges.map(e=>e.weight))
  let expected=-1, params=Array<number>(depth*2).fill(0), history:number[]=[]
  const tryParams=(candidate:number[])=>{
    const p=probabilities(g,candidate,c)
    const value=p.reduce((sum,k,i)=>sum+k*c[i],0)
    if(value>expected){expected=value;params=candidate}
    history.push(expected)
  }
  for(let i=0;i<28;i++)tryParams(params.map((_,k)=>rand()*Math.PI/(k%2?1:scale)))
  for(let i=0;i<48;i++){
    const factor=.35*(1-i/49)
    tryParams(params.map((v,k)=>v+(rand()-.5)*factor/(k%2?1:scale)))
  }
  const p=probabilities(g,params,c), accum=p.slice()
  for(let i=1;i<accum.length;i++)accum[i]+=accum[i-1]
  const count=new Map<number,number>()
  let bits=0,best=-1
  for(let s=0;s<shots;s++){
    const pick=rand()
    let lo=0,hi=accum.length-1
    while(lo<hi){const k=(lo+hi)>>1;if(pick<accum[k])hi=k;else lo=k+1}
    count.set(lo,(count.get(lo) ?? 0)+1)
    if (c[lo]>best){best=c[lo];bits=lo}
  }
  return {expected,best,bits,params,history,ms:performance.now()-start,
    chance:p.reduce((sum,v,i)=>sum+(Math.abs(c[i]-max)<1e-9?v:0),0),
    counts:[...count].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>({label:bitsLabel(k,g.nodes),value:v}))}
}
export function readoutNoise(g: Graph, params: number[], rate: number) {
  const c=allCosts(g), max=Math.max(...c), p=probabilities(g,params,c)
  for(let q=0;q<g.nodes;q++)for(let i=0;i<p.length;i++){
    if(i&(1<<q))continue
    const j=i|(1<<q), a=p[i], b=p[j]
    p[i]=a*(1-rate)+b*rate; p[j]=b*(1-rate)+a*rate
  }
  return {mean:p.reduce((sum,v,i)=>sum+v*c[i],0), chance:p.reduce((sum,v,i)=>sum+(Math.abs(c[i]-max)<1e-9?v:0),0)}
}
export function qubit(gate: string, angle: number): {probabilities: Distribution; circuit: string} {
  const a=angle*Math.PI/180
  const presets:Record<string,number>={I:0,X:1,Y:1,Z:0,H:.5,RX:Math.sin(a/2)**2,RY:Math.sin(a/2)**2,RZ:0}
  if(gate==='Bell') return { probabilities:[{label:'00',value:.5},{label:'01',value:0},{label:'10',value:0},{label:'11',value:.5}],
    circuit:'q0: |0〉 ── H ── ● ── Measure\nq1: |0〉 ──────── X ── Measure' }
  const p=presets[gate] ?? 0
  return { probabilities:[{label:'0',value:1-p},{label:'1',value:p}],
    circuit:'q0: |0〉 ── '+gate+' ── Measure' }
}
export function csv(rows: (string | number)[][], filename: string) {
  const data = rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')
  download(data,filename,'text/csv')
}
export function download(data: string, name: string, type = 'application/json') {
  const url=URL.createObjectURL(new Blob([data],{type}))
  const link=document.createElement('a'); link.href=url; link.download=name; link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
