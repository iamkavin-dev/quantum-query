import {useState} from 'react'
const examples=[
  ['Max-Cut','Assign each node to one of two groups to maximize weighted edges crossing the boundary.','Implemented in Graph Studio and QAOA Lab.'],
  ['Portfolio selection','Use binary variables to choose assets under a budget, balancing modeled return and risk.','Concept only. No optimizer or investment recommendation.'],
  ['Graph coloring','Assign colors so neighboring nodes are separated, while minimizing the number of colors.','Concept only. The Max-Cut solver does not solve coloring.'],
  ['Traveling salesperson','Choose a route visiting every location once while minimizing travel cost.','Concept only. A QUBO would need visit-once and position constraints.'],
  ['Resource allocation','Assign limited resources to tasks under capacity and priority constraints.','Concept only. Define the objective and constraint penalties first.'],
]
export default function Applications() {
 const [active,A]=useState(0)
 return <><section className="title"><div className="kicker">09 / EXPLORE</div><h1>Applications</h1><p>See how a binary optimization problem becomes a lab experiment.</p></section><section className="card"><div className="actions">{examples.map(([name],i)=><button aria-pressed={i===active} onClick={()=>A(i)} key={name}>{name}</button>)}</div><h2>{examples[active][0]}</h2><p>{examples[active][1]}</p><p>{examples[active][2]}</p></section></>
}
