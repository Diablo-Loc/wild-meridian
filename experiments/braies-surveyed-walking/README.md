# Braies North — surveyed walking preview (independent experiment)

**Not a Wild Meridian release, playable full route, native-verified game, or reproduction of today's lake.**
This independent 200 × 200 m sample scene uses actual official CC0 DTM/DSM and historical orthophoto source coverage. Do not change or deploy the normal Wild Meridian site. No road/vehicle/navigation over water.

Source: exact V67-R3 donor commit e1f31f12037ca42a489fc527bb3f945f58ed6a95, root tree ed47ab19a4e8f8f8e93835b912259b10b5b46ee0, dist 7f7a8a3c0ba54b7d7e46303d658843bc75448e2a. All credit/license details in CREDITS.md.

## Reproduce in isolated experiment checkout

The repository does not duplicate large runtime binary blobs. From the experiment folder:

1. With Node24.24.0 and the exact Debian Python toolchain described in Dockerfile.assets, run `node tools/materialize-preview.mjs seed`. This copies exact verified V67 source material/atlas/vendor bytes and bakes the existing CC0 tree geometry, with no network.
2. Verify Python versions with `python3 tools/assert-python-toolchain.py`. Set `OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 PYTHONHASHSEED=0`. Run `python3 tools/prepare-survey.py`, `python3 tools/pack-ground.py`, `python3 tools/place-canopy.py source media/canopy`.
3. Run `node tools/materialize-preview.mjs verify`. This requires 43 actual runtime assets to match the exact validated SHA256 and size, verifies 5 public source files and exact previously validated runtime source/test scripts, and refuses a changed donor baseline or wrong toolchain. No fallback bytes are allowed to pass as original.
4. Run `npm test` (11 source/geometry/HTTP tests). After materialization, `npm run serve` starts a loopback-only server at http://127.0.0.1:8080/. Use WASD, Shift to run, mouse to look (pointer lock or drag), R to return to the source-derived spawn. This branch is not published as a Site.

The independent hosted native workflow is scoped only to the exact experimental preview branch. It uses a pinned Debian processing container and stock Playwright Firefox, Xvfb; sequential WebGL2 cap16/32, four source-valid 960×540 captures per cap, real linked shader uniforms, actual source/Three.js ray, literal movement/mouse/collision, true optional404. No hardware FPS claim. A native browser error, missing executable, mismatch or visual defect is HOLD, not a release decision.

## Source geometry

EPSG:25832 ETRS89/UTM32N, 80×80 native 2.5m centers, 6,400 source values; y uses local sample median water-reference 1490.4100341796875m, **not** a final surveyed lake level or bathymetry. 12,482 source faces; source polygon clipping yields 9,682 dry land triangles. Orthophoto is historical mask data, not photos painted as fake trees. 778 statistical conifer proxy stems derived from DSM−DTM and source masks, not measured individual species/stems. Existing true CC0 geometry and textures, bounded near/mid/far batches, stable trunk collisions. Walking uses the same native b–c diagonal TIN, excludes the lake and 5m buffer, conservative structure area and bounded sample edge. Real road and structure footprints are not inferred.

Local source proof of regenerated exact assets and CPU tests does not mean actual browser rendering or today's landscape is correct. See hosted native artifacts only when they actually exist.
