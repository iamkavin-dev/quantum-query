import {useState} from 'react'
import {api,errorText} from '../services/api'
import type {Graph} from '../types/lab'

const examples=[
  ['Max-Cut','Assign each node to one of two groups to maximize weighted edges crossing the boundary.','Run the Max-Cut solver in Graph Studio and QAOA Lab.'],
  ['Portfolio selection','Choose assets using modeled returns and independent variances.','Illustrative data only, not an investment recommendation.'],
  ['Graph coloring','Assign colors so neighboring nodes differ.','The exact demo accepts up to 16 binary variables (nodes × colors).'],
  ['Traveling salesperson','Find a short route visiting every location once and returning to the start.','The exact demo accepts three or four cities.'],
  ['Resource allocation','Assign workers to distinct tasks while maximizing total modeled value.','The exact demo accepts up to four workers and tasks.'],
  ['Timetable scheduling','Assign each task to an available time without putting conflicting tasks in the same slot.','Availability contains allowed slot indices by task; conflicts are pairs of task indices.'],
]
function sample(index:number,graph:Graph):unknown {
  switch(index){
    case 1:return {problem:'portfolio',returns:[2,1,3],variances:[.5,.1,1],picks:2,risk:1}
    case 2:return {problem:'coloring',graph:graph.nodes<=5?graph:{nodes:3,edges:[{u:0,v:1,weight:1},{u:1,v:2,weight:1},{u:0,v:2,weight:1}]},colors:3}
    case 3:return {problem:'tsp',cities:[[0,0],[0,1],[1,1],[1,0]]}
    case 4:return {problem:'allocation',values:[[1,3],[4,1]]}
    default:return {problem:'scheduling',slots:2,availability:[[0],[0,1],[1]],conflicts:[[0,1]]}
  }
}
export default function Applications({graph,go}:{graph:Graph;go:(page:string)=>void}) {
  const [active,A]=useState(0),[input,I]=useState(''),[result,R]=useState<Record<string,unknown>|null>(null),[busy,B]=useState(false),[error,E]=useState('')
  function select(i:number){A(i);I(i?JSON.stringify(sample(i,graph),null,2):'');R(null);E('')}
  async function run(){
    B(true);E('');R(null)
    try{R(await api<Record<string,unknown>>('/solve/application',JSON.parse(input)))}
    catch(err){E(errorText(err))}finally{B(false)}
  }
  return <><section className="title"><div className="kicker">09 / EXPLORE</div><h1>Applications</h1><p>Run small exact optimization examples using the local FastAPI backend.</p></section><section className="card"><div className="actions">{examples.map(([name],i)=><button disabled={busy} aria-pressed={i===active} onClick={()=>select(i)} key={name}>{name}</button>)}</div><h2>{examples[active][0]}</h2><p>{examples[active][1]}</p><p>{examples[active][2]}</p>
  {active===0?<button onClick={()=>go('qaoa')}>Open QAOA Lab</button>:<><label>Problem input (JSON)<textarea spellCheck={false} rows={10} value={input} onChange={e=>I(e.target.value)}/></label><button className="primary" disabled={busy} onClick={()=>void run()}>{busy?'Solving…':'Solve with FastAPI'}</button></>}
  {error&&<p className="error" role="alert">{error}</p>}{result&&<div aria-live="polite"><h3>Exact solver result</h3><pre>{JSON.stringify(result,null,2)}</pre></div>}</section></>
}
