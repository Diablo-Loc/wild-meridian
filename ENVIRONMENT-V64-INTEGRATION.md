# V64 candidate: a road verge, an expedition SUV, and a layered mountain horizon

Base: public V63 R2 commit 5e0a4e72ff763e0d78b2780a24472b87e361d16f; root tree 029c498c94f4ea46d484d3950af92b8ac0511613; distribution 9d823b3b9bbc4b11d32e4b03417c351340893dce. This is an integration candidate, not a release or a performance result. None of the three changes replaces survey geometry, original vehicle geometry, stand placement or controls.

* A 2.17 m stony dirt track from Poly Haven dissolves into humus at the western verge. Its color, normal and height data use the existing material arrays. See ENVIRONMENT-VERGE-ECOTONE.md.
* Bodywork, glass and lamp housings of the licensed SUV respond to locally measured route reflections. Original materials remain until all three staged programs link. Fallback does not replace the model. See ENVIRONMENT-SUV-REFLECTIONS.md.
* Daylight terrain and distant ridges use altitude-dependent atmospheric attenuation in the existing fog pass. Near/night, lake and sky are separately protected. See ENVIRONMENT-LAYERED-AERIAL.md.

## Release inspection (required, not claimed)

Keep all 58 earlier native gates, plus eight V64 jobs (verge/car/air/full comparison at cap16 and cap32). Every new job verifies/downloads the pinned R2 distribution and uploads evidence; verify all jobs against the specific candidate SHA. Software WebGL is not an Intel UHD hardware FPS result.

1. Compare actual full-game baseline/candidate/optional-404 720x405 viewport frames at the reported 249°, 293°, 311°, 114° plus the east/north ridge at dawn/noon/dusk/night. Inspect PNG at 100%, not just percentage changes. The full-game soil/integration output includes unscaled bottom-up RGBA gzip, hash, camera, real linked program sources and counts. Make sure the edge reads as gravel/duff, trunks do not float, aerial layers have contrast and boulders/lake do not look painted over.
2. Isolate ground material with genuinely unavailable later SUV and atmosphere modules on both candidate/optional-scan-404 fixture sessions. Require exact R2 raw bytes at the protected east view and on missing scan. Whole-scene jobs enable every feature; literal controls serve the unaltered application.
3. Review the actual licensed SUV at front, side, chase, cockpit and night in pinned R2, then the fully integrated build. Within the integrated game also switch original/enhanced resident car materials without moving the camera or changing geometry. Independently run real module and image 404s; retain four wheel pivots/clear cockpit. See raw/PNG and per-program active sampler inventories.
4. Judge the isolated atmosphere rig (real DEM/sky/water) AND the full game; the isolated rig must retain original night pixels. The full game can also change from ground and bodywork. No arbitrary recomposition or synthetic comparison image passes.
5. Literal root route: open the map, Auto to Balanced, walk, enter and drive, brake, switch camera both ways, exit, and read terrain diagnostics. Missing assets must leave the original renderer operational.

Release requires retained, reviewed native artifacts; neither CPU tests, a checksum, nor the existence of CI configuration confirms appearance.

## R2 native-evidence correction

Candidate fe5fd690365fc2ef15d68dc95f7c3081e34ac0d2, native run 52085771157, is HOLD. Native soil coverage was opaque at both caps. The actual foreground material darkened the verge too uniformly, so R2 balances the scanned tonal range and organic transitions. Existing true-404 and exact east-view assertions are retained. R2 native capture observes completion of the production asynchronous woodland shadow field and admits only three consecutive byte-identical native renders; visible east-apron/sward instance matrices are also compared. Full scenes synchronize the actual stopped vehicle update to the selected hour, then measure native night SUV shader uniforms and its framebuffer luminance relative to the same scene with only the actual car temporarily hidden and restored. Historical old-growth comparison queries actual optional V64 module 404 separately; the V57 pixel-exact assertion and original material/photo fallback remain unchanged. No performance or native pass claim for R2 until the corresponding new exact Git SHA's hosted artifacts exist.
