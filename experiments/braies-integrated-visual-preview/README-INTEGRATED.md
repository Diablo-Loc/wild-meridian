# Braies North — integrated surveyed walking research candidate

**HOLD: awaiting integrated actual native WebGL2 results and independent visual review.** This is a new local-only standalone experiment assembled from exact original native-verified research pilot (cd23c9a03011fa0a4c4805c1f27e0c1f5c800a6b, tree 421822219ca2960d69febb7bf75c09bbab897f21) plus five independent source-verified modules. It is not the normal Wild Meridian game, no live publication, no route/vehicle and no hardware FPS claim.

## Exact scope

- Protected original 200m DTM/DSM terrain, all walk bounds/triangle collision and literal controls. Additional genuine surveyed 1.2×1.6km exterior land context, exact shared inner boundary, real source heights, coarse ≤20m mesh, no exterior walking. Official complementary whole-lake polygon on existing **provisional local plane only**, no bathymetry/final lake elevation. No new road, actual 2006 visible access observation only.
- Real CC0 conifer geometry/relief and directional far crowns, source statistical placement and trunk collision unchanged; optional near detail failure must retain genuine near/mid 3D instead of camera-blocking close billboard.
- Real source-constrained floor/undergrowth: source dry TIN roots, fern/grass/moss/woody/stone model batches, 4 registered real ground scans with original outside-inner material behavior; optional floor failure leaves original PBR and opaque base; Full plus Balanced native QA selectable.
- Measured CC0 daylight, actual sky, one static native shadow atlas from genuine source tree casters and inner ground (no per-frame shadow bake); root contact disabled in light module to avoid duplication with floor.
- Actual cached proxy planar reflection with measured shared sky and exact outer land mesh, optical shoreline from official polygon distance (not measured depth). Exterior land and matching water/closure appear as one pair, hidden as one pair if optional lake/outer data fails. No fabricated substitute landscape.
- Optional modules load after a visible coherent base and real source-collision controls are available. Shader recovery restores coherent base. No new collision beyond inner. Coarse 4km source preflight is separate and NOT included.

All source licenses and attributions in CREDITS.md, CREDITS-OUTER.md, BRAIES-FLOOR-CREDITS.md and actual per-asset provenance/manifest. Original project license unchanged. No external runtime asset loading. Real source remote sensing is historical and does not guarantee present-day plant species, landscape/road access/current lake conditions.

## Run and verify

Extract whole source package. Node.js 24.24.0: run node tools/verify-integrated-files.mjs and npm test. All runtime assets pre-materialized with exact digests; baseline source and module generator tools included. Node tools/local-server.mjs or npm run serve opens loopback-only http://127.0.0.1:8080/. Start walking: WASD, mouse or drag, Shift run, R return.

Native QA on supported installed stock Playwright Firefox1.58.2 and Xvfb only:
    WM_PILOT_CAPS=16,32 WM_PILOT_QA_OUT=qa-integrated-native bash tools/run-integrated-native-xvfb.sh

Actual native harness includes four original source-valid views + critique249/293/311, cap16/32 full-on, actual linked inventory and ground/source rays, actual RGBA/alpha and QA-specific native depth attachment, static shadow and real reflected target, actual literal W/A/S/D mouse & boundary stops, fixed same-pose water/floor A/B; extra Balanced/relief-off and measured synchronized software ABBA (no hardware-FPS claim), actual genuine grouped optional404 and literal / controls. Base remains playable even if optional modules load; absence/failure is reported. Local environment lacked Firefox executable, so this integration has no native output yet. If any gate fails or visual quality does not meet instructions, HOLD.

Source-only prior per-module tests retained; original base rerun separately. Agent standalone native tools remain source reference, integrated-native-qa.mjs is the actual combined native entry. The source metadata can be reproduced from official raw outer data and pinned original seed; do not publish private proof/scratch directories. No workflow push or Site changes authorized by this package.
