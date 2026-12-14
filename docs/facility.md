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

The environment uses Three.js, React Three Fiber and narrowly imported Drei controls. Models are built from original procedural geometry; room illustrations do not emulate physical scientific instruments. Room walls, doors and approximate major furniture footprints are navigational barriers. Mouse capture depends on browser permissions; drag-to-look works without pointer lock. The accessible floor plan remains available if WebGL fails.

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

## Facility refinement: real-world usability and efficiency

- Clicking a lab in the overview, directory or floor plan starts a finite, quintic-eased camera flight and fades into the actual experiment page. Explicit Inspect room mode keeps the 3D view open; flight can be cancelled, and reduced-motion preference bypasses camera flight. The route chunk is requested during travel and loaded only when needed.
- Equipment uses original, schematic representations of optical benches, microwave control/rack instrumentation, dilution cryostat thermal stages, compute clusters and operations tables. Studio lighting/reflections are generated locally at small resolution; the 3D environment is not an engineering-accurate facility model.
- Rendering is on demand: static scenes stop requesting frames, while movement, camera flights and input invalidate frames. Static directional shadows are recomputed only on scene/quality changes. Shared box/cylinder geometry and material palettes reduce allocations; per-room structural trim, desks, rack bodies and the floor use instanced draw batches. Major equipment and desks have approximate first-person collision footprints. Adaptive quality starts balanced and switches to low after six sustained sub-32-FPS half-second active samples (manual quality selection remains available). Frame rate/call/triangle readouts are last active samples, not guaranteed performance.
- Algorithm Arena now provides a target-quality decision panel on the same graph, separates classical score-table setup and search time from simulated QAOA and whole comparison time, and discloses exponential storage for the current algorithms. Single measurements are indicative only. For production, evaluate representative datasets and repeated end-to-end timings; no actual quantum hardware advantage is demonstrated. A physical research facility would also need shared cryogenic/control infrastructure, power/cooling, accessibility, safety and maintenance planning outside this virtual model.

Verify direct lab clicks, cancellation, explicit inspect, floor plan, keyboard walkthrough, route returns, reduced-motion mode, adaptive/explicit graphics and an Algorithm Arena comparison. All experiment engines remain independent of graphics quality.

### Local verification (MacBook Air, Chrome, balanced/adaptive)

In the tested overview, the unbatched intermediate scene reported 822 draw calls and 20,534 triangles; after batching it reported 404 draw calls and the same 20,534 triangles (about 51% fewer draws), with a last-active sample of 61 FPS. Another room-entry sample showed 50 FPS. These are individual active-frame observations, not a cross-device or sustained benchmark. Click-to-enter was exercised from the 3D scene to QAOA and the floor plan to Entanglement, and back navigation was checked. The Qiskit Aer comparison returned actual engine and preparation timings. The active browser graph had no edges, so its zero objective cannot demonstrate solver quality.


### Live simulation validation

- **Hybrid Loop:** runs a bounded depth-one classical search, evaluating each proposed gamma/beta pair with Qiskit exact statevector (explicit browser statevector option). Each candidate and best-so-far expectation appears in the trace. The evaluation budget is selectable; controls start, pause, resume, reset, or rerun. The latest evaluated point is retained for the same graph in the Energy Landscape.
- **Energy Landscape:** `/api/landscape` evaluates a batched exact statevector grid (8–32 points per axis in the UI). The displayed quantity is the expected weighted Max-Cut; minimization energy is its negative. The projected rotatable surface and interpolated contour map show the grid maximum, not a guaranteed continuous optimum. The exact parameter probe and classical optimum are shown separately.
- **Noise Lab:** `/api/noise-study` uses Qiskit Aer with native-gate depolarizing, amplitude damping, phase damping, or calibrated independent readout error; exact mixed-state and measurement-distribution fidelity are distinct. Seeded finite-shot counts are actual simulator measurement counts. Up to ten nodes are supported. Changing channel, rate, angles, or shots updates the experiment after a short debounce; stale responses are discarded.
- The same active graph feeds all optimization rooms. Edgeless graphs legitimately have zero expected cut for every angle; the UI explains that case and offers a triangle preset. Constant nonzero traces use labeled axes and show actual measured values. Backend connection status is checked periodically; errors are shown instead of fabricated scores.
- These are classical simulations of quantum circuits, not quantum-hardware jobs or evidence of quantum advantage.
