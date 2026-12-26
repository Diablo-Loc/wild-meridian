# Đèo Gió eastern overlook: real scan meadow and woodland edge

This optional, native-renderer-only environment treatment is deliberately
limited to the eastern apron of the original pass. It does not change the
route, terrain triangles, collision, car, weather, camera or simulation.
The central 33–69° lake lookout stays open; the road and gravel shoulder
remain separate opaque surfaces.

## Actual source material

All source photos and geometry are the already bundled, licensed CC0
Poly Haven scans: Leafy Grass (Charlotte Baglioni), Forest Ground 04,
Forest Ground 03, forest litter/duff and moss (Rob Tuytel and other
credited contributors), and Fir Tree 01 (Rico Cilliers / Rob Tuytel).
Real photographs in the project woodland botanical pack include the
documented source grass, fern and leaf-bearing plant atlases. The
provenance JSON files in `dist/media/` contain exact source URLs, authors,
license and SHA-256 hashes; the new tests verify the local materials,
branch geometry and atlas hashes against these existing manifests.
No remote asset dependency or new source photograph is introduced.

The east ecological field is a bounded 228 × 176 RGBA texture (160,512
bytes), grounded on the actual rendered TIN. The one extra sampler
controls turf, exposed mineral/duff and local crown cover, reusing the
existing loaded PBR scans at metre scale. Near normal-map microdetail
uses the same existing sources; farther fragments avoid the new
micro-normal samples. The low-sampler profile reuses its packed
color/surface arrays and the calibrated base scan if the arrays fail.
The full shader's two existing specialized western/close programs
retain their previous program sampler counts.

Fixed young and taller conifer clusters use the actual 384-triangle
packed source volumes. Existing trees and rock footprints, water,
slope and sightline constraints reject invalid roots. The botanical
atlas is shared, not downloaded twice; 3 species in two broad static
sectors remove excessive small draw batches. Existing roadside grass
roots, matrices, random sequence, materials and triangles are unchanged;
static 384 m road districts allow ordinary frustum culling. Existing
close ground anchoring follows the refined physical mesh. Plant and
tree photo failure retains the real solid fallback stem/crown and
existing curved leaf/blade geometry; missing whole module retains
the previous world.

## Native comparison

Exact pre-feature source tree:
`75a9dce1628632011f71120ec2fc29855d6b06ab`, tree
`9825dcf6ccce4253c7b7b6def19668912b5d45fd`, dist
`25e4e01dd383962025fa6f05c4b6b5bb2b51a327`.

Native Firefox 146 software WebGL2 at the same initial pass camera,
frozen sky/plant time: 003°, 114°, 080°, 104°, 015°, 265°, 249°,
293°, 311° and 114° daylight. Both the actual full 32-unit path and
the simulated reported 16-fragment-unit path link and draw the real
programs. The 20 candidate render/depth witnesses collectively cover
7,187,098 actual terrain/road pixels, zero missing pixels and zero
unwritten depth; minimum alpha 255. No user hardware FPS inference.

The actual runtime has 69 mixed-age firs and 1,230 rooted herbs (36,336
new local triangles). Main submitted triangles are lower than v55
at every paired heading, by 17,265–80,920, because the existing global
roadside batch is spatially partitioned. Main draws rise by 7–14.
At 114° the main submission drops from 1,271,528 to 1,226,426
triangles (45,102 fewer); at 293° from 1,465,436 to 1,384,516
(80,920 fewer). At 16-unit Balanced the ground program uses 11
samplers rather than 10; at 32-unit Balanced generic 29 rather
than 28, optimized west/close remain exactly 4/14.

The 080°/104°/114° views change around 9–11% of actual pixels,
revealing real young and mature conifer silhouettes and larger rooted
low vegetation on the former bare green bank. 003°/015° change around
2–2.6% as the lake lookout remains a meadow rather than a forest wall.
The four western comparison views are byte-exact in full-cap Balanced,
and 0–5 pixels differ by more than 3 levels in the 16-cap Balanced
independent raster; the western terrain and foliage are not redesigned.
The 114° car is intentionally unchanged between frames to isolate this
environment feature. This is a useful visible improvement, not an AAA
or photorealistic completion claim.

## Verification

`node --test tests/east-pass-apron.test.mjs` covers the rendered
257 × 257 road-graded terrain, mixed-age placement, physical roots,
lake/road clearance, bounded field, shared opaque full/compact
shaders, unchanged roadside matrices and actual CC0 hashes.
`tools/east-apron-qa.mjs` performs pinned native comparisons, linked
sampler inventory, depth witnesses, High local-shadow inspection,
real optional load failures and other-view tests. It also has an
optional warmed ABBA/BAAB software timing mode. Historical fixture
gates explicitly block the new optional module, keeping their original
oracles and assertions; integrated live controls do not block it.

Actual High also passes at 114°/293° on the native 16/32 paths with
the real local shadow receiver and active shadow-map sampler. Active
samplers: compact 12 (was 11); full generic 30 (was 29), specialized
5/15 unchanged. Genuine missing-module captures at 003°/114°/293°
return byte-identical v55 scene pixels, draws and submitted triangles.
The independently failed direct new fir atlas and botanical clump pack
retain 69/1,230 rooted fallback plants, 51,318 local fallback triangles,
and linked opaque terrain with zero depth leaks. This deliberately does
not block the existing mature-pass atlas's independent query URL.

At 640 × 360, six warmed paired ABBA/BAAB blocks per pose (72 total
synchronous real native software renders, frame time measured around
render + `gl.finish()`) produced the following median of paired block
changes on the simulated 16-fragment-unit path. Negative is faster:

| Heading | Old / new raw frame median | Median paired change | Faster blocks |
| --- | ---: | ---: | ---: |
| 003° | 688.0 / 632.5 ms | −9.42% | 5/6 |
| 114° | 242.0 / 233.5 ms | −5.16% | 5/6, one tie |
| 293° | 451.0 / 413.5 ms | −7.67% | 4/6 |

These are software llvmpipe timings, not laptop FPS, and contain noisy
outliers (003° range −11.38% to +41.72%; 293° −28.30% to +29.42%).
14 of 18 blocks were faster, 1 tied and 3 slower. There is no evidence
of a consistent regression in the affected tested software workload.

A real HTTP404 on the shared compact soil scan also passes with the
calibrated opaque photo-base material: 6 actual active samplers, still
69/1,230 ready trees/herbs, zero missing pixels and zero unwritten depth
at 003°/114°. It does not return the formerly missing gray/blue surface.

The vehicle composition is based on exact public v56
`ff38f3b9daffcb24b1e863c0816ec5848f8d9dd3` (tree
`0435d2f811990809df635d685274ba69003b1f81`). Its SUV source, texture
bytes, game and HTML are unchanged by this east patch. The four
shipped east source blobs match independent east proof commit
`acfe4123f9124c6998d5e0f9161b38d970ffdace` exactly.
The combined full source test suite passes 298/298 (including the
existing vehicle checks and five new source/ecology/scan checks).
Each pinned historical fixed visual fixture suppresses both optional
later art modules, while the existing literal controls and the new
`tools/east-vehicle-combined-qa.mjs` deliberately allow both.

Final combined native witness: at forced 16 fragment texture units,
actual loaded both features at the initial 003°/114°/080° headings
and Bến Sương parked-car view. The unmodified player route `/`
uses both loaded source assets and actual Auto quality, enters the
car, accelerates, steers, brakes, switches to the real cockpit,
exits and walks, opens map, selects Balanced and walks again.
Actual car travel 69.00 m; wheel contact gaps under 0.012 m in the
driving/cockpit captures. Terrain uses 11 active samplers, road 9
at pass, car 2. Combined 114° scene submits 1,255,799 triangles and
125 draws with the actual detailed SUV. No native page/shader error.
This is software WebGL evidence, not hardware FPS.

Separate unchanged shore/night audit against the pinned v55 art,
with the later SUV suppressed solely in that fixed art oracle:
both shore and stars images are byte-identical RGB. Submitted
triangles decrease by 91,329 and 81,270 respectively. All 42
previous v56 native test scripts are byte-identical when only the
new east optional-route intercept is removed. The 44th native
phase includes exact independent east checks and an explicit
literal combined feature/drive check.
