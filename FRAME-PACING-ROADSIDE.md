# Optional render-only roadside submission

This candidate affects **only** the existing `Roadside grass` InstancedMesh batches. At this revision the established east-pass path already uses 12 districts (384 m each). Those remain unchanged. A smaller 48 m grid conservatively selects inside each district for the primary camera. No assets, shader, camera, traffic/collision, planting, original order, terrain geometry, shadow caster or surface values change. The original matrices, tints, instance counts and visibility are restored immediately after each draw, in `finally`. A versioned reseat rebuilds only the affected index; unchanged views reuse the scratch buffers. Unsupported attributes, transforms, cameras and any casting mesh fall back to the original drawing. The module is imported after setup; a real HTTP 404 or preparation error retains the full original renderer. QA keeps its independent original counts unless the new comparison explicitly activates the exact same culler.

Conservative geometry: transform every local AABB (including the root to cover the original shrink-to-root operation). Expand in world space by 0.16 m for the maximum original `.076 × 1.0` m X and `.0342 × 1.0` m Z bend, plus screen-edge precision margin. Cull a cell only if its combined whole AABB is outside one of the six active WebGL camera planes. Keep original render-object and surviving instance order. Do not add broad rock/forest optimizations in this candidate.

## Evidence required before release

- `node --test tests/roadside-submission.test.mjs`: ordered raw matrix/tint equality, root/wind envelope, reseat and tint invalidation, shadows/unsupported inputs, exception-safe ordinary app integration.
- `node tools/roadside-submission-bench.mjs`: actual Three.js authored V64 roadside transforms reassembled through the same 384 m production splitter. This counterfactual measures exactly the grass submission geometry plus CPU scope cost, **not raster timings or hardware FPS**.
- Hosted Firefox native run (both required; no synthetic frame or FPS claims):
  ```sh
  WM_ROADSIDE_CAP=16 WM_ROADSIDE_OUT="$RUNNER_TEMP/roadside16" xvfb-run -a node tools/roadside-submission-qa.mjs
  WM_ROADSIDE_CAP=32 WM_ROADSIDE_OUT="$RUNNER_TEMP/roadside32" xvfb-run -a node tools/roadside-submission-qa.mjs
  ```
  Archive unmodified full-game PNGs, matching compressed native RGBA bytes and measured JSON. Same-resident-scene ABBA insists on byte equality at grounded 249°, forest 293°/311°, road 003°/east 114°, and the actual lake. It additionally compares actual WebGL attachment depth bytes from the same scene, actual linked grass wind/sampler limits and draw/triangle counts. Cap32 separately requires the existing High shadow path. Literal app walk/drive/brake/views/map/exit is required in both healthy and genuine module-404 sessions. The two runs are **not** a GPU hardware benchmark. Do not ship this candidate unless both pass and the saving is worth the CPU work.

Independent rollback: `?roadGrass=original` leaves the underlying game intact and runs the uncropped original grass batches. The western plant assets are independent; an actual missing culling module also leaves the original grass rendering path. This is a rendering-workload candidate, not a verified Intel/RTX FPS improvement.

V64-R3 rebase: the new East apron canonical row IDs and height-repair/culling code are intentionally untouched. Roadside grass is a strictly separately named instanced set; it cannot take ownership of an eastern meadow/adorned tree matrix, and its original buffers are restored even on failed draw. The combined native artwork gate records actual eastern matrix prefixes as well as unchanged terrain and rollback colors.
