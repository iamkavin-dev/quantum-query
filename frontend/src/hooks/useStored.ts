import { useState } from 'react'

export function useStored<T>(key:string,initial:T) {
  const [value,update]=useState<T>(()=>{try{const s=localStorage.getItem(key);return s?JSON.parse(s) as T:initial}catch{return initial}})
  const set=(next:T)=>{update(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{/* browser storage may be disabled */}}
  return [value,set] as const
}
