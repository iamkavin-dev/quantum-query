import type { Graph, Row, Run, Saved } from '../types/lab'
export const apiConfigured = Boolean(import.meta.env.VITE_API_URL)
export const publicDemo = import.meta.env.VITE_PUBLIC_DEMO === '1'
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/,'')

export class ApiUnavailable extends Error {}
export async function api<T>(path:string, body?:unknown, method?:string, signal?:AbortSignal):Promise<T> {
  if(!apiConfigured) throw new ApiUnavailable('No API URL configured')
  let response:Response
  try {
    response=await fetch(base+'/api'+path,{method:method??(body===undefined?'GET':'POST'),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(120000)]):AbortSignal.timeout(120000),
      ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})})
  } catch(error) {
    if(error instanceof Error && (error.name==='AbortError'||error.name==='TimeoutError')) throw error
    throw new ApiUnavailable('Could not connect to FastAPI')
  }
  if(!response.ok){
    const failure=await response.json().catch(()=>({}))
    const detail=failure.detail
    throw new Error(typeof detail==='string'?detail:Array.isArray(detail)?detail.map((e:{msg?:string})=>e.msg).filter(Boolean).join('; '):`FastAPI returned HTTP ${response.status}`)
  }
  if(response.status===204) return undefined as T
  try {return await response.json() as T} catch {throw new Error('FastAPI returned a response that is not valid JSON.')}
}
export async function checkBackend(signal:AbortSignal){
  return (await api<{status:string}>('/health',undefined,undefined,AbortSignal.any([signal,AbortSignal.timeout(4000)]))).status==='ok'
}
type SolveRow={algorithm?:string;score:number;bitstring:string;ms:number;counts?:Record<string,number>;mean?:number;optimal_sample_rate?:number;shared_score_table_ms?:number}
type SampleRow=SolveRow&{counts:Record<string,number>;mean:number;optimal_sample_rate:number}
export type Solve={id?:number;ideal:SampleRow;noisy:SampleRow;classical:SolveRow[];expected:number;params:number[];history:number[];circuit:string;engine:string;optimizer_converged:boolean;noise_model:string;mitigated:{mean:number}|null;optimal:number}
export type ServerInput={graph:Graph;depth:number;shots:number;seed:number;noise:number;noise_model?:'readout'|'depolarizing'}
export type ServerEntry={id:number;created:string;nodes:number;depth:number}
export type SavedResponse={input:ServerInput;result:Solve}
export async function solve(input:ServerInput,save=false){
  const result=await api<Solve>('/solve/qaoa'+(save?'?save=true':''),input)
  assertSolve(result)
  return result
}
function assertSolve(result:Solve){
  const finite=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)
  const validRow=(row:SolveRow)=>row&&finite(row.score)&&finite(row.ms)&&typeof row.bitstring==='string'&&/^[01]+$/.test(row.bitstring)
  if(!result||!finite(result.expected)||!finite(result.optimal)||!Array.isArray(result.params)||!result.params.length||result.params.length%2||!result.params.every(finite)||
    !Array.isArray(result.history)||!result.history.length||!result.history.every(finite)||!Array.isArray(result.classical)||!result.classical.length||!result.classical.every(validRow)||
    !validRow(result.ideal)||!validRow(result.noisy)||!finite(result.ideal.mean)||!finite(result.ideal.optimal_sample_rate)||result.ideal.optimal_sample_rate<0||result.ideal.optimal_sample_rate>1||
    !result.ideal.counts||typeof result.ideal.counts!=='object'||!Object.values(result.ideal.counts).length||
    !Object.entries(result.ideal.counts).every(([key,value])=>/^[01]+$/.test(key)&&Number.isInteger(value)&&value>0)||typeof result.engine!=='string')
      throw new Error('Invalid or incomplete QAOA simulation response. Run the experiment again; no placeholder scores were used.')
}
export function toRun(result:Solve):Run {
  assertSolve(result)
  const history=result.history.reduce<number[]>((values,value)=>{values.push(Math.max(value,values.at(-1)??-Infinity));return values},[])
  return {best:result.ideal.score,bits:parseInt(result.ideal.bitstring,2),expected:result.expected,
    chance:result.ideal.optimal_sample_rate,params:result.params,history,ms:result.ideal.ms,
    counts:Object.entries(result.ideal.counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([label,value])=>({label,value})),
    engine:result.engine,circuit:result.circuit}
}
export function toRows(result:Solve):Row[]{
  assertSolve(result)
  return [...result.classical,{...result.ideal,algorithm:'QAOA · best sampled'}].map(row=>({name:row.algorithm??'QAOA',score:row.score,bits:parseInt(row.bitstring,2),ms:row.ms}))
}
export function savedRun(entry:ServerEntry,data:SavedResponse):Saved {
  return {id:'api-'+entry.id,date:entry.created.replace(' ','T')+'Z',graph:data.input.graph,depth:data.input.depth,shots:data.input.shots,result:toRun(data.result)}
}
export function errorText(error:unknown){return error instanceof Error?error.message:'Unexpected error'}
