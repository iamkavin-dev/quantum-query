import type {Edge,Graph} from '../types/lab'

export function edgeKey(u:number,v:number){return `${Math.min(u,v)}:${Math.max(u,v)}`}
export function sameGraph(a:Graph,b:Graph){
  const signature=(g:Graph)=>g.edges.map(e=>`${edgeKey(e.u,e.v)}=${e.weight}`).sort().join(';')
  return a.nodes===b.nodes&&signature(a)===signature(b)
}
export function applyEdge(graph:Graph,edge:Edge,original:string|null){
  const {u,v,weight}=edge
  const key=edgeKey(u,v)
  if(!Number.isInteger(u)||!Number.isInteger(v)||u<0||v<0||u>=graph.nodes||v>=graph.nodes||u===v)
    throw new Error('Choose two different nodes in the active graph.')
  if(!Number.isFinite(weight)||weight<.01||weight>100)
    throw new Error('Weight must be between 0.01 and 100.')
  if(graph.edges.some(e=>edgeKey(e.u,e.v)===key&&key!==original))
    throw new Error('That edge already exists. Edit it from the table.')
  if(original!==null&&!graph.edges.some(e=>edgeKey(e.u,e.v)===original))
    throw new Error('That edge is no longer in the graph.')
  const next={u:Math.min(u,v),v:Math.max(u,v),weight}
  return {...graph,edges:original===null?[...graph.edges,next]:graph.edges.map(e=>edgeKey(e.u,e.v)===original?next:e)}
}
export const cycle:Graph={nodes:4,edges:[{u:0,v:1,weight:1},{u:1,v:2,weight:1},{u:2,v:3,weight:1},{u:0,v:3,weight:1}]}
export const weightedSquare:Graph={nodes:4,edges:[{u:0,v:1,weight:3},{u:1,v:2,weight:1},{u:2,v:3,weight:3},{u:0,v:3,weight:1},{u:0,v:2,weight:2}]}
