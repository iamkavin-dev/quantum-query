import type {Graph} from '../types/lab'

type Kind='schedule'|'route'|'assignment'|'cut'|'exams'|'portfolio'
type Scenario={id:Kind;name:string;category:string;icon:string;method:string;story:string;rule:string;limits:string;control?:{key:string;label:string;min:number;max:number;step:number};labels:string[];input:Record<string,unknown>}

export const scenarios:Scenario[]=[
 {id:'schedule',name:'Campus lab timetable',category:'Scheduling',icon:'history',method:'Constraint scheduling',
  story:'Four classes need the same two benches. Sessions can overlap only when they use different benches and don’t share equipment.',
  rule:'A session must use a slot it is available for. Conflicting sessions cannot share a slot.',
  limits:'Two named sample slots and four sessions. A real timetable would also include room sizes, duration, and instructor availability.',
  control:{key:'slots',label:'Available time slots',min:1,max:2,step:1},
  labels:['Robotics practical','Optics practical','Electronics practical','Computing practical'],
  input:{problem:'scheduling',slots:2,availability:[[0],[0,1],[1],[0,1]],conflicts:[[0,1],[1,3],[2,3]]}},
 {id:'route',name:'Campus delivery route',category:'Logistics',icon:'graph',method:'Traveling salesperson',
  story:'A courier starts at the depot, visits three campus stops, then returns to the depot.',
  rule:'Visit every stop once and minimize total round-trip distance.',
  limits:'Distances are straight-line model kilometers. The demo ignores roads, traffic, delivery windows, and vehicle capacity.',
  labels:['Depot','Library','Science block','Residence hall'],input:{problem:'tsp',cities:[[0,0],[1,2],[3,2],[2,0]]}},
 {id:'assignment',name:'Student event staffing',category:'Resource allocation',icon:'applications',method:'One-to-one assignment',
  story:'Three volunteers need to cover registration, AV, and event photography. Their experience gives each potential pairing a different score.',
  rule:'Each person gets one role, and no role is assigned twice. Maximize the combined fit score.',
  limits:'Fit scores are fictional. The model ignores availability, accessibility needs, and minimum staffing above one person.',
  labels:['Volunteer A','Volunteer B','Volunteer C'],input:{problem:'allocation',values:[[9,4,7],[5,8,6],[6,7,9]]}},
 {id:'cut',name:'Lab equipment interference',category:'Network optimization',icon:'qaoa',method:'Weighted Max-Cut',
  story:'Two testing sessions are available. Some pairs of devices interfere more strongly when operated together.',
  rule:'Split devices into the two sessions to maximize the total interference weight kept apart.',
  limits:'Weights are fictional. No capacity or balancing constraints are included. The exact solver is the classical baseline for the QAOA Lab.',
  labels:['Radio rig','Sensor rig','Camera rig','Motor rig'],input:{nodes:4,edges:[{u:0,v:1,weight:9},{u:0,v:2,weight:2},{u:0,v:3,weight:5},{u:1,v:2,weight:8},{u:1,v:3,weight:1},{u:2,v:3,weight:6}]}},
 {id:'exams',name:'Exam conflict planning',category:'Education',icon:'playground',method:'Graph coloring',
  story:'Subjects that share students cannot be assigned to the same exam period.',
  rule:'Assign a period to each subject while minimizing clashes between conflicting subjects.',
  limits:'A zero-conflict solution is feasible for the modeled conflicts only. Room capacity and invigilation are not modeled.',
  control:{key:'colors',label:'Available exam periods',min:2,max:4,step:1},
  labels:['Probability','Programming','Physics','Electronics'],input:{problem:'coloring',colors:3,graph:{nodes:4,edges:[{u:0,v:1,weight:1},{u:0,v:2,weight:1},{u:1,v:2,weight:1},{u:2,v:3,weight:1}]}}},
 {id:'portfolio',name:'Portfolio optimization',category:'Finance',icon:'benchmark',method:'Binary portfolio selection',
  story:'Choose a fixed number of fictional assets. Compare how the model changes when you put more weight on risk.',
  rule:'Select exactly the requested number of assets. Maximize the sum of their return scores minus the risk penalty multiplied by the sum of their variances.',
  limits:'Synthetic scores, not market data or investment advice. The model ignores correlations, fees, and individual suitability.',
  control:{key:'risk',label:'Risk penalty weight',min:0,max:10,step:.5},
  labels:['Asset A','Asset B','Asset C','Asset D'],input:{problem:'portfolio',returns:[7,10,5,8],variances:[2,7,1,4],picks:2,risk:1}},
]

export type CaseResult={title:string;metric:string;detail:string;columns:[string,string];rows:[string,string][];route?:number[];partition?:number;graph?:Graph}
const slotNames=['09:00–10:00','10:00–11:00']
const roles=['Registration','AV','Photography','Support']
const numeric=(v:unknown):number[]=>Array.isArray(v)&&v.every(i=>typeof i==='number')?v:[]
const asNum=(v:unknown)=>Number(v)
const name=(s:Scenario,i:number)=>s.labels[i]??`Item ${i+1}`
export const formatCaseNumber=(v:unknown)=>Number(v).toLocaleString('en',{maximumFractionDigits:2})

export function caseRequest(s:Scenario,control:number|undefined,availability:number[][],custom:string|null){
 if(custom!==null){
   const decoded:unknown=JSON.parse(custom)
   if(!decoded||typeof decoded!=='object'||Array.isArray(decoded))throw new Error('Enter a JSON object.')
   const data=decoded as Record<string,unknown>
   if(s.id!=='cut'&&data.problem!==s.input.problem)throw new Error('Keep the problem type for this case study.')
   return data
 }
 const data={...s.input}
 if(s.control&&control!==undefined)data[s.control.key]=control
 if(s.id==='schedule') data.availability=availability.map(options=>options.filter(slot=>slot<asNum(data.slots)))
 return data
}

export function portfolioMetrics(input:Record<string,unknown>,raw:Record<string,unknown>){
 const selected=numeric(raw.selected)
 const sum=(values:number[])=>selected.reduce((acc,i)=>acc+(values[i]??0),0)
 const returns=numeric(input.returns),variances=numeric(input.variances)
 return {assets:selected.map(i=>`Asset ${i<26?String.fromCharCode(65+i):i+1}`),returnScore:sum(returns),variance:sum(variances)}
}

export function summarizeCase(s:Scenario,input:Record<string,unknown>,raw:Record<string,unknown>|Record<string,unknown>[]):CaseResult {
 const result=(Array.isArray(raw)?raw.find(r=>r.algorithm==='Exact'):raw)
 if(!result)throw new Error('The solver did not return an exact result.')
 switch(s.id){
  case 'schedule':{
   const chosen=numeric(result.slots_by_task), ok=result.feasible===true
   return {title:ok?'Conflict-free timetable':'No feasible timetable',metric:ok?`${chosen.length} sessions placed`:'0 valid schedules',detail:ok?'All sessions fit their selected availability without overlapping a conflicting session.':'Try adding a time slot, expanding availability, or removing a conflict.',columns:['Session','Time slot'],rows:chosen.map((j,i)=>[name(s,i),slotNames[j]??`Slot ${j+1}`])}
  }
  case 'route':{
   const path=numeric(result.tour);const start=path.indexOf(0);const unique=path.slice(0,-1);const route=start>=0?[...unique.slice(start),...unique.slice(0,start),0]:path
   return {title:'Shortest model route',metric:`${formatCaseNumber(result.distance)} km`,detail:'Each stop is visited once before returning to the depot.',columns:['Order','Stop'],rows:route.map((j,i)=>[`${i+1}`,name(s,j)]),route}
  }
  case 'assignment':{
   const pairs=numeric(result.tasks_by_worker)
   return {title:'Best-fitting assignment',metric:`${formatCaseNumber(result.total_value)} fit points`,detail:'Every volunteer gets one role and no role is used twice.',columns:['Volunteer','Role'],rows:pairs.map((j,i)=>[name(s,i),roles[j]??`Role ${j+1}`])}
  }
  case 'cut':{
   const groups=numeric(result.partition)
   return {title:'Best two-session split',metric:`${formatCaseNumber(result.score)} interference points separated`,detail:'Highlighted edges connect devices assigned to different sessions.',columns:['Device','Test session'],rows:groups.map((j,i)=>[name(s,i),j?'Session B':'Session A']),graph:input as Graph,partition:parseInt(String(result.bitstring),2)}
  }
  case 'exams':{
   const chosen=numeric(result.colors)
   return {title:result.feasible?'Clash-free exam plan':'Clashes remain',metric:`${formatCaseNumber(result.conflicts)} modeled clashes`,detail:result.feasible?'No subjects sharing students use the same period.':'The available periods are not enough to avoid every modeled clash.',columns:['Subject','Exam period'],rows:chosen.map((j,i)=>[name(s,i),`Period ${j+1}`])}
  }
  case 'portfolio':{
   const selected=numeric(result.selected), returns=numeric(input.returns),variances=numeric(input.variances)
   const {assets,returnScore,variance}=portfolioMetrics(input,result)
   return {title:'Selected fictional mix',metric:`${selected.length} asset${selected.length===1?'':'s'} selected`,detail:`Total model return score: ${formatCaseNumber(returnScore)}. Sum of modeled variances: ${formatCaseNumber(variance)}. No real assets or prices were used.`,columns:['Fictional asset','Return score / variance'],rows:selected.map((i,j)=>[assets[j],`${returns[i]} / ${variances[i]}`])}
  }
 }
}
