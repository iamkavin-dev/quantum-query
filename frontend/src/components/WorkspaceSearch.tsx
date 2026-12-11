import {useEffect,useRef,useState} from 'react'
import {Icon} from './Icon'

export type Page = readonly [id:string,label:string,description:string]
export default function WorkspaceSearch({pages,go}:{pages:readonly Page[];go:(id:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const input=useRef<HTMLInputElement>(null)
 const [query,Q]=useState('')
 const visible=pages.filter(p=>p.slice(1).join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function open(){const box=dialog.current;if(box&&!box.open){Q('');box.showModal();input.current?.focus()}}
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}}
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[])
 function choose(id:string){dialog.current?.close();go(id)}
 return <><button className="workspace-search" aria-label="Find a page" onClick={open}><Icon name="search" size={15}/><span>Find a page</span><kbd>⌘ K</kbd></button>
 <dialog className="command-dialog" ref={dialog} aria-label="Find a workspace page"><form onSubmit={e=>{e.preventDefault();if(visible[0])choose(visible[0][0])}}><div className="command-input"><Icon name="search"/><input ref={input} value={query} onChange={e=>Q(e.target.value)} aria-label="Search workspace" placeholder="Search pages and tools…"/><button className="quiet" type="button" onClick={()=>dialog.current?.close()}>Close</button></div></form>
 <div className="command-list">{visible.length===0?<p>No matching pages.</p>:visible.map(([id,label,description])=><button key={id} onClick={()=>choose(id)}><Icon name={id}/><span><strong>{label}</strong><small>{description}</small></span><Icon name="arrow" size={15}/></button>)}</div><p className="command-foot">Enter opens the first match · Esc closes search</p></dialog></>
}
