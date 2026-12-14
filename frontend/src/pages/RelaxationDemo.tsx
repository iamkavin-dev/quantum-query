import {useState} from 'react'
import {Bars} from '../components/Visuals'
import {relaxation,type Channel} from '../utils/relaxation'
export function RelaxationDemo(){
 const [channel,C]=useState<Channel>('amplitude'),[strength,S]=useState(.25)
 const {p1,coherence,purity}=relaxation(channel,strength)
 return <section className="card"><div className="kicker">EXACT BROWSER SIMULATION</div><h2>Single-qubit decoherence</h2><p>Apply a quantum channel after H prepares |+〉. Compare population loss in the Z basis with coherence loss in the X basis. This separate calculation does not modify the Aer run above.</p>
 <label>Channel<select value={channel} onChange={e=>C(e.target.value as Channel)}><option value="amplitude">Amplitude damping</option><option value="phase">Phase damping</option><option value="combined">Combined relaxation and dephasing</option></select></label>
 <label>Channel probability: {Math.round(strength*100)}%<input type="range" min="0" max="1" step=".01" value={strength} onChange={e=>S(+e.target.value)}/></label>
 <Bars percent rows={[{label:'Z: Ideal |1〉',value:.5},{label:'Z: Noisy |1〉',value:p1},{label:'X: Ideal |+〉',value:1},{label:'X: Noisy |+〉',value:.5+coherence}]}/>
 <dl className="stats"><div><dt>Off-diagonal magnitude</dt><dd>{coherence.toFixed(3)}</dd></div><div><dt>State purity</dt><dd>{purity.toFixed(3)}</dd></div></dl>
 <p>Density matrix in the computational basis:</p><pre>{`[[${(1-p1).toFixed(3)}, ${coherence.toFixed(3)}],\n [${coherence.toFixed(3)}, ${p1.toFixed(3)}]]`}</pre></section>
}
