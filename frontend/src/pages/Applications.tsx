import {useState} from 'react'
import {api,ApiUnavailable,errorText} from '../services/api'
import {Icon} from '../components/Icon'
import {GraphPlot} from '../components/Visuals'
import {csv,validateGraph} from '../utils/simulation'
import {caseRequest,formatCaseNumber,portfolioMetrics,scenarios,summarizeCase} from '../utils/caseStudies'
import type {CaseResult} from '../utils/caseStudies'
import type {Graph} from '../types/lab'

const portfolioIndex=scenarios.findIndex(s=>s.id==='portfolio')
type PortfolioComparison={baseline:ReturnType<typeof portfolioMetrics>;chosen:ReturnType<typeof portfolioMetrics>;risk:number}

const scheduleAvailability=()=>((scenarios[0].input.availability as number[][]).map(a=>a.slice()))
function RouteMap({coordinates,route,names}:{coordinates:unknown;route:number[];names:string[]}){
 if(!Array.isArray(coordinates)||!coordinates.every(p=>Array.isArray(p)&&p.length===2&&p.every(c=>typeof c==='number'))||!route.every(i=>coordinates[i]))return null
 const points=coordinates as [number,number][]
 const span=(i:0|1)=>{const p=points.map(v=>v[i]);return [Math.min(...p),Math.max(...p)]}
 const [x0,x1]=span(0),[y0,y1]=span(1)
 const scale=Math.min(230/Math.max(x1-x0,1),120/Math.max(y1-y0,1))
 const xy=points.map(([x,y])=>[150+(x-(x0+x1)/2)*scale,95-(y-(y0+y1)/2)*scale])
 return <svg viewBox="0 0 300 190" className="graph-svg" role="img" aria-label={`Route: ${route.map(i=>names[i]??`Stop ${i+1}`).join(' to ')}`}>
 <polyline points={route.map(i=>xy[i].join(',')).join(' ')} fill="none" stroke="#76ead1" strokeWidth="3"/>
 {xy.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="11" fill="#14383c" stroke="#76ead1" strokeWidth="2"/><text x={x} y={y+4} textAnchor="middle">{i+1}</text></g>)}</svg>
}

export default function Applications({graph,setGraph,go}:{graph:Graph;setGraph:(graph:Graph)=>void;go:(page:string)=>void}) {
 const [active,A]=useState(0),[value,V]=useState<number|undefined>(2),[availability,Avail]=useState(scheduleAvailability)
 const [picks,P]=useState(2)
 const [custom,C]=useState<string|null>(null),[result,R]=useState<{summary:CaseResult;input:Record<string,unknown>;comparison?:PortfolioComparison}|null>(null),[busy,B]=useState(false),[error,E]=useState('')
 const item=scenarios[active]
 function reset(i:number){A(i);V(scenarioDefault(i));Avail(scheduleAvailability());P(Number(scenarios[portfolioIndex].input.picks));C(null);R(null);E('')}
 function scenarioDefault(i:number){const option=scenarios[i].control;return option?Number(scenarios[i].input[option.key]):undefined}
 function toggle(session:number,slot:number){Avail(availability.map((list,i)=>i===session?(list.includes(slot)?list.filter(j=>j!==slot):[...list,slot]):list));R(null)}
 async function run(){
    B(true);E('');R(null)
    try{
      const request=custom===null?preview:caseRequest(item,value,availability,custom)
      if(item.id==='cut'&&!validateGraph(request))throw Error('Enter a weighted graph with 2–10 nodes and unique edges.')
      const path=item.id==='cut'?'/solve/classical':'/solve/application'
      if(item.id==='portfolio'){
        const chosen=await api<Record<string,unknown>>(path,request)
        const risk=Number('risk' in request?request.risk??1:1)
        const baseline=risk===0?chosen:await api<Record<string,unknown>>(path,{...request,risk:0})
        R({summary:summarizeCase(item,request,chosen),input:request,comparison:{
          chosen:portfolioMetrics(request,chosen),baseline:portfolioMetrics(request,baseline),risk,
        }})
        return
      }
      const raw=await api<Record<string,unknown>|Record<string,unknown>[]>(path,item.id==='cut'?{graph:request,seed:42}:request)
      R({summary:summarizeCase(item,request,raw),input:request})
    }catch(err){E(err instanceof ApiUnavailable?'FastAPI is unavailable. Start the local backend to run this example.':errorText(err))}finally{B(false)}
 }
 const preview:Record<string,unknown>={...caseRequest(item,value,availability,null),...(item.id==='portfolio'?{picks}:{})}
 const summary=result?.summary
 const comparison=result?.comparison
 const finance=scenarios[portfolioIndex]
 const comparisonRows=comparison?[
   ['Return only (penalty 0)',comparison.baseline.assets.join(', '),formatCaseNumber(comparison.baseline.returnScore),formatCaseNumber(comparison.baseline.variance)],
   [`Your settings (penalty ${formatCaseNumber(comparison.risk)})`,comparison.chosen.assets.join(', '),formatCaseNumber(comparison.chosen.returnScore),formatCaseNumber(comparison.chosen.variance)],
 ]:[]
 const comparisonColumns=['Objective','Fictional assets','Return score','Sum of variances']
 return <><section className="title"><div className="kicker">RESEARCH / CASE STUDIES</div><h1>Real-world applications</h1><p>Explore how an everyday problem becomes an optimization model. Each case uses clearly labeled fictional data and a real solver.</p></section>
 <div className="module-grid case-grid">{scenarios.map((s,i)=>s.id!=='portfolio'&&<button className="card nav-card" key={s.id} disabled={busy} aria-pressed={active===i} onClick={()=>reset(i)}><span className="module-icon"><Icon name={s.icon} size={20}/></span><span className="case-category">{s.category}</span><div><h3>{s.name}</h3><p>{s.method}</p></div></button>)}</div>
 <section className="card finance-section" aria-labelledby="finance-heading">
 <div><div className="kicker">APPLICATION AREA</div><h2 id="finance-heading">Finance</h2><p>Explore the trade-off between return and risk in a fictional portfolio.</p></div>
 <button aria-pressed={item.id==='portfolio'} disabled={busy} onClick={()=>{if(item.id!=='portfolio')reset(portfolioIndex)}}><Icon name={finance.icon} size={17}/> {finance.name}</button>
 </section>
 <div className="grid case-workspace"><section className="card"><div className="kicker">THE SCENARIO</div><h2>{item.name}</h2><p>{item.story}</p><h3>What the solver optimizes</h3><p>{item.rule}</p><h3>What this model leaves out</h3><p>{item.limits}</p>
 {item.id==='route'&&<ol className="case-points">{item.labels.map((label,i)=><li key={label}>{i+1}. {label}</li>)}</ol>}
 {item.id==='cut'&&<div className="actions"><button disabled={busy} onClick={()=>{C(JSON.stringify(graph,null,2));R(null);E('')}}>Use active graph</button><button disabled={busy} onClick={()=>{try{const model=caseRequest(item,value,availability,custom);if(!validateGraph(model))throw Error('Enter a valid graph before opening QAOA.');setGraph(model);go('qaoa')}catch(err){E(errorText(err))}}}>Open scenario in QAOA Lab <Icon name="arrow" size={15}/></button></div>}</section>
 <section className="card"><div className="kicker">TRY IT</div><h2>Case settings</h2>
 {item.control&&<label>{item.control.label}<input disabled={busy||custom!==null} type="number" min={item.control.min} max={item.control.max} step={item.control.step} value={value??''} onChange={e=>{const n=Number(e.target.value);if(n>=item.control!.min&&n<=item.control!.max)V(n);R(null)}}/></label>}
 {item.id==='portfolio'&&<><label>Number of assets<select disabled={busy||custom!==null} value={picks} onChange={e=>{P(Number(e.target.value));R(null);E('')}}>{item.labels.map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
 <div className="table-wrap"><table aria-label="Fictional portfolio inputs"><thead><tr><th scope="col">Asset</th><th scope="col">Return score</th><th scope="col">Variance</th></tr></thead><tbody>{item.labels.map((label,i)=><tr key={label}><th scope="row">{label}</th><td>{(preview.returns as number[])[i]}</td><td>{(preview.variances as number[])[i]}</td></tr>)}</tbody></table></div>{custom!==null&&<p className="status-note">Table shows the sample inputs. The solver will use your JSON below.</p>}</>}
 {item.id==='schedule'&&<div className="availability"><p>Choose the slots each session can use.</p>{item.labels.map((label,i)=><fieldset key={label} disabled={busy||custom!==null}><legend>{label}</legend>{['09:00','10:00'].slice(0,value??2).map((slot,j)=><label className="check" key={slot}><input type="checkbox" checked={availability[i].includes(j)} onChange={()=>toggle(i,j)}/>{slot}</label>)}</fieldset>)}</div>}
 <details className="case-json"><summary>Advanced input (JSON)</summary><label>Problem input<textarea disabled={busy} spellCheck={false} rows={8} value={custom??JSON.stringify(preview,null,2)} onChange={e=>{C(e.target.value);R(null);E('')}}/></label>{custom!==null&&<p className="status-note">Using your custom JSON instead of the controls above.</p>}</details>
 <div className="actions"><button className="primary" disabled={busy} onClick={()=>void run()}>{busy?'Solving…':item.id==='portfolio'?'Compare portfolios':'Run case study'}</button><button disabled={busy} onClick={()=>reset(active)}>Reset example</button></div>{error&&<p className="error" role="alert">{error}</p>}</section></div>
 {summary&&result&&<section className="card case-result" aria-live="polite"><div className="section-heading"><div><div className="kicker">EXACT SOLVER RESULT</div><h2>{summary.title}</h2></div><strong>{summary.metric}</strong></div><p>{summary.detail}</p>
 <div className={summary.route||summary.graph?'grid':''}>
 {summary.route&&<div className="plot-surface"><RouteMap coordinates={result.input.cities} route={summary.route} names={item.labels}/></div>}
 {summary.graph&&<div className="plot-surface"><GraphPlot graph={summary.graph} bits={summary.partition}/></div>}
 {summary.rows.length>0&&<div className="table-wrap"><table><thead><tr>{summary.columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{summary.rows.map(([a,b],i)=><tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div>}</div>
 {comparison&&<><h3>Return-only vs. risk-adjusted</h3><p>Both runs select the same number of assets from the same inputs. Only the risk penalty changes.</p><div className="table-wrap"><table aria-label="Portfolio comparison"><thead><tr>{comparisonColumns.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead><tbody>{comparisonRows.map((row,i)=><tr key={i}>{row.map((v,j)=>j===0?<th scope="row" key={j}>{v}</th>:<td key={j}>{v}</td>)}</tr>)}</tbody></table></div></>}
 <div className="actions"><button onClick={()=>csv([['Case',item.name],['Outcome',summary.metric],summary.columns,...summary.rows,...(comparison?[[],comparisonColumns,...comparisonRows]:[])],`case-${item.id}.csv`)}>Export case result CSV</button></div></section>}</>
}
