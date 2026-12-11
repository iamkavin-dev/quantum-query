# Quantum Query project layout

The older diagram says Quantum-Nexus. The repository and app keep the current name, **Quantum Query**.

```text
quantum-query/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Playground.tsx
│   │   │   ├── GraphStudio.tsx
│   │   │   ├── QAOALab.tsx
│   │   │   ├── HybridLoop.tsx
│   │   │   ├── Landscape.tsx
│   │   │   ├── NoiseLab.tsx
│   │   │   ├── AlgorithmArena.tsx
│   │   │   ├── VQELab.tsx
│   │   │   ├── Applications.tsx
│   │   │   ├── Research.tsx
│   │   │   └── History.tsx
│   │   ├── hooks/
│   │   ├── services/
│   │   └── App.tsx
│   ├── tests/
│   └── package.json
├── backend/
│   ├── main.py
│   ├── api/
│   ├── quantum/
│   │   ├── circuits.py
│   │   ├── qaoa.py
│   │   ├── vqe.py
│   │   ├── hamiltonian.py
│   │   └── noise.py
│   ├── classical/
│   │   ├── optimizer.py
│   │   ├── brute_force.py
│   │   ├── greedy.py
│   │   └── annealing.py
│   ├── applications/
│   │   ├── maxcut.py
│   │   ├── portfolio.py
│   │   ├── scheduling.py
│   │   ├── problems.py
│   │   └── qubo.py
│   ├── research/
│   │   ├── benchmark.py
│   │   ├── landscape.py
│   │   └── reports.py
│   ├── database/
│   └── requirements.txt
├── tests/
├── notebooks/
├── docs/
├── docker-compose.yml
├── .gitignore
└── README.md
```

VS Code normally displays folders alphabetically. This tree lists them in the same conceptual order as the diagram. Existing frontend history, shared types, utilities and assets are retained. Root tests cover Python and live HTTP behavior; the TypeScript unit tests remain in the frontend package.
