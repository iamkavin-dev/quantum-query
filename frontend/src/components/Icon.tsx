const paths:Record<string,string>={
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 graph:'M6 7l12 0 M6 7l6 11 M18 7l-6 11 M5 5h2v4H5z M17 5h2v4h-2z M11 16h2v4h-2z',
 playground:'M3 7h18 M3 17h18 M8 4h5v6H8z M14 14h5v6h-5z',
 qaoa:'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
 benchmark:'M4 20V4 M4 20h17 M9 16v-4 M14 16V8 M19 16V5',
 noise:'M2 12h4l3-7 4 14 3-7h6',
 landscape:'M3 18l6-10 4 6 3-4 5 8z M3 21h18',
 research:'M9 3h6 M10 3v8l-6 9a1 1 0 001 1h14a1 1 0 001-1l-6-9V3 M7 16h10',
 history:'M3 12a9 9 0 109-9 9 9 0 00-6 2.3L3 8 M3 3v5h5 M12 7v6l4 2',
 applications:'M12 3l9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
 hybrid:'M7 5h10l3 3-3 3 M17 19H7l-3-3 3-3 M20 8v4 M4 16v-4',
 vqe:'M3 6h18 M3 18h18 M8 6c0 7 8 5 8 12 M16 6c0 7-8 5-8 12',
 search:'M11 18a7 7 0 100-14 7 7 0 000 14z M16 16l5 5',
 arrow:'M4 12h16 M14 6l6 6-6 6',
 external:'M6 18L18 6 M6 6h12v12',
}
export function Icon({name,size=18}:{name:string;size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]??paths.home}/></svg>
}
