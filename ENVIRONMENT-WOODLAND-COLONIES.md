# Western forest herb layer (candidate, not a release)

V64 parent: `55c31d5d4f58ae3a1f85d0d9891f5b3983ac0d4a`. Narrow western Đèo Gió visual change. No map, car, control, collision, terrain-material, district culling or sky change. The east meadow keeps its original pack. This patch does not prove that the overall game looks realistic or runs smoothly on a physical Intel device.

## What is different

The old 18–19 cm upright herb with a little moss disc repeated across the forest floor. A single donor slot now holds three to five distinct rooted plants: actual broad leaf rosettes (including weathered leaves), tapered leaf-bearing shoots, and interleaved curling fern fronds above scanned moss. Three different assemblages have different ages, growth directions, relative heights, and side/top silhouettes. The mixed patch spans 68 cm in source metres. Source anchors stay on accepted terrain and their local azimuth is independent of the old species selector. There is no new grass ribbon or full-scene overlay.

World-fixed, curved patches favour cool hollows. Between them a proportion of the original shoots remains low and the duff stays exposed. The planting uses **fewer donor slots**, not a blanket of repeated extra instances. Varying camera and frustum settings are not used to scatter plants. A disk broadphase protects the road and existing physical props. Secondary ramets follow the local tangent and sample the actual surface when first used; cached matrices require no new per-frame soil sampling while standing. The western apron uses the revised physical surface only on the opt-in plants and rebuilds their cache on a terrain revision.

## Render budget and trade-offs

* The three near model costs are 188/151/333 triangles (previously 192/164/360). The middle representations still cost 8 triangles each: four independent photographic projections of these same specimens.
* No extra draw batch, shader attribute or sampler is introduced. West near albedo/GL-normal use their existing two slots; the middle atlas still uses the same one color sampler. Original fallback and hardware compatibility are retained. Three maps and six meshes add **647,550 bytes** of optional scene payload; there is no runtime imagery synthesis.
* Count alone does **not** ensure lower fragment work. Per ecological tile, original and new geometry are compared for both 3D and projected foliage. An actual unoccluded, arbitrary-view triangle area proxy is measured from geometry. Alpha-area coefficients are measured by sampling 6,400 barycentric points per triangle against the true photograph / cutoff. At the submitted *donor* level, unweighted area stays within the old budget; alpha-weighted area may grow up to 25% for increased visible foliage. These are conservative per-tile estimates, **not** a bound on actual selected/camera-visible pixels, fill rate, FPS or GPU duration. Different camera placement/LOD, occlusion and mip filtering matter. The 8 m apron limits each layer independently. Ground-contact and tile-selection work also consume CPU; actual frame pacing still needs measuring.
* Shadows and normal-map mip sampling are renderer/platform-dependent. This candidate is HOLD unless the actual side-by-side scene reads better without noisy flicker, visibly floating clusters, obvious repeated cards, or a material slowdown.

## Rebuild and validate

`python tools/bake-woodland-colonies.py` runs entirely on the tracked licensed inputs. Requires NumPy, SciPy, and Pillow. `python tools/woodland-colonies-alpha.py` independently reports projected geometry/photo area. `node --test tests/woodland-colonies.test.mjs` verifies source hashes, authentic richer geometry + LOD bounds, sampler shape, resource/404 rollback, multi-root seating, actual per-tile coverage budgets and clearance. `WM_COLONY_SITE_JSON=result.json node tools/woodland-colonies-site-proof.mjs` samples the actual production world, terrain TIN, exclusion index, and herb plan at feedback views + two walk positions. It does not render the game.

For separately approved heavy native QA, use an unmodified exact V64 checkout for the baseline; do not compare two candidates calling one another baseline. With functioning display/Firefox software WebGL and a Playwright package:

```sh
WM_COLONY_RUN_NATIVE=yes WM_PLAYWRIGHT_PACKAGE=/absolute/path/to/playwright \
 WM_COLONY_BASE_DIST=/absolute/path/to/clean-v64/dist WM_COLONY_OUT=/absolute/path/to/qa16 \
 WM_COLONY_CAP=16 xvfb-run -a node tools/woodland-colonies-native-qa.mjs
```

Repeat at cap 32 into a distinct output directory. The gate opens independent sessions for V64, new, an actual optional module 404 and a real atlas 404. It records full frames from the runtime + independent native terrain depth/alpha witnesses (249°, 293°, 311°, two walking positions and the opposite lake-facing view), checks bound material program slots and camera equality. Both missing paths must precisely match the V64 baseline. The native runner has only passed syntax validation until a real run is reported; its pixel deltas are not a quality score. Separately replay real walking/drive/brake/view/map controls and compare representative warmed frame-time distributions on physical Intel hardware. Do not deploy on structural results alone.

Integration baseline: public V64 R4, exact commit `55c31d5d4f58ae3a1f85d0d9891f5b3983ac0d4a`, served dist `ce1fd45686cc22b103e421b0b63913d1d3a9ed9d`. Normal gameplay, literal controls, and V65 comparison keep the V64 surface, atmosphere and vehicle. Four extra mandatory native jobs (16/32 for each independent change) accompany all 66 historical jobs; CPU success is not a substitute for them or for physical Intel frame pacing. Exact-404 pictures, raw readbacks, and measurements are retained per job.

V64 R4 updates only the historical pinned native draw-order proof; its dist remains byte-identical to R3. The V65 native colonies test pins exact R4 public commit/tree/distribution, retains strict full-frame byte equality in both failure cases, and does not substitute the historical draw-order replay for its actual A/B.
