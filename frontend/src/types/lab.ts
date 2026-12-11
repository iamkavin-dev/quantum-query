export type Edge = { u: number; v: number; weight: number }
export type Graph = { nodes: number; edges: Edge[] }
export type Distribution = { label: string; value: number }[]
export type Row = { name: string; score: number; bits: number; ms: number }
export type Run = { expected: number; best: number; bits: number; chance: number; params: number[]; history: number[]; counts: Distribution; ms: number; engine?: string; circuit?: string }
export type Saved = { id: string; date: string; graph: Graph; depth: number; shots: number; result: Run }
