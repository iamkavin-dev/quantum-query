# Interactive research facility

The new frontend route is `#facility`. This feature branch adds a procedural, roofless 3D facility to the existing dashboard. The standard dashboard and all existing routes remain available; the Docker backend and SQLite volume are unchanged.

## Development checklist

- [x] Repository and API analysis; isolated development branch.
- [x] Floor plan, 3 columns × 4 rows, reception, corridors and 12 identified rooms.
- [x] Procedural metallic equipment, glass partitions, workstations, lighting, and room colors.
- [x] Overview, inspection, floor plan and keyboard walkthrough with wall/door collision and mouse look.
- [x] Room selection, search, instrument interactions, experiment routes.
- [x] New foundation and classical solver labs, enhanced existing optimization rooms.
- [x] Lazy loading, instanced floor tiles, configurable rendering and measured FPS.
- [x] Automated front-end checks for geometry and numerical simulations.
- [ ] Additional GPU/browser benchmarking and accessibility testing across hardware combinations.

## Rooms

| Room | Route | Experiment engine |
|---|---|---|
| 01 Qubit | #qubit | Exact browser statevector; sample measurements |
| 02 Gate | #gates | Exact browser gate matrices |
| 03 Entanglement | #entanglement | Two-qubit Bell states and correlations |
| 04 Circuit | #circuits | Browser statevector, 1–4 qubits and up to 32 gates |
| 05 Graph Studio | #graph | Existing graph editor with 3D graph view |
| 06 Classical | #classical | Exact enumeration, greedy, annealing, random baseline |
| 07 QAOA | #qaoa | Existing FastAPI / browser, plus exact parameter explorer |
| 08 VQE | #vqe | Illustrative browser Hamiltonian and variational scan |
| 09 Noise | #noise | Existing readout/depolarizing, browser density-matrix relaxation |
| 10 Hybrid Loop | #hybrid | Browser optimizer trace and animated playback |
| 11 Algorithm Arena | #benchmark | Existing comparison, separate browser convergence traces |
| 12 Applications | #applications | Existing FastAPI case studies including synthetic finance |

## Scope and performance

The environment uses Three.js, React Three Fiber and narrowly imported Drei controls. Models are built from original procedural geometry; room illustrations do not emulate physical scientific instruments. Room walls and doors are navigational barriers; furniture is visual. Mouse capture depends on browser permissions; drag-to-look works without pointer lock. The accessible floor plan remains available if WebGL fails.

Default balanced quality caps DPR at 1.25; low quality disables antialias and shadow rendering. High quality uses up to 1.7 DPR and a larger shadow map. FPS is measured live, not promised. The WebGL bundle is lazy loaded. The floor is instanced; models use standard lit materials and no external asset downloads. True photorealistic reflections, imported GLTF assets, spatial audio, and quantum teleportation are outside this iteration. Simulators do not demonstrate a speed advantage over classical hardware.

Do not publicly expose the unauthenticated local FastAPI/SQLite service. The local preview uses the existing Compose setup and port 5173. Keep the feature branch separate from main until review.

## Verify

```sh
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend test
(cd backend && .venv/bin/python -m unittest discover -s ../tests -v)
docker compose up --build
```

Use the browser to test the 12-room map, room inspection, camera reset, walkthrough, multiple experiment launches, QAOA parameter changes, and a real backend case. Inspect the engine badge and do not infer real quantum hardware performance from this simulator.
