# Lakeside environment pass (work in progress)

The published 0.1 stays unchanged while this branch is evaluated. This is an authored fictional valley inspired by the steep shores of the Dolomites, not a reconstruction of any real site.

- Replaced the sine-wave route with a hand-shaped approach; 79 m at Đèo Gió down to 21 m beside the lake. The northern/eastern headwalls and non-circular shore replace the symmetric basin.
- Bến Sương has a ~22.5 m dry footpath from the road to a low wooden viewing deck. There is no swimming and no dock collision model.
- The terrain mesh spends vertices near that walk. Nine local CC0 material maps cover ground, mossy rock and bark at 768², adding ~1.7 MB; the far terrain still needs a separate LOD/streaming budget.
- Geometry and asset integrity pass 8 automated tests. The managed browser verified start, travel to Bến Sương and vehicle entry, through Canvas fallback only. WebGL shader output and FPS were not validated. The old renderer still supplies the water and sky: this pass is not a photographic comparison or final visual upgrade.
- Next: distinctive conifers/canopy silhouette on the footpath with few well-framed specimen trees, replace simple rock meshes near the shore, verify real WebGL material/light, then reflections and sky. Keep the 0.1 play URL until visual verification is possible.

### Norway spruce pass · 20 December 00:45 ICT

Original vertex geometry, not imported game assets. Close trees have segmented
tapered trunks, five surface roots, independent boughs and drooping branchlets;
eight manually placed shoreline specimens frame the path without blocking it.
Form references: [National Arboretum Canberra](https://www.nationalarboretum.act.gov.au/living-collections/forests-and-trees/forest-52)
and the [European Atlas of Forest Tree Species](https://forest.jrc.ec.europa.eu/media/atlas/Picea_abies.pdf).
Existing Poly Haven CC0 bark maps are reused; no new texture payload.

Three distance tiers, switching with hysteresis. Reclustering coarse instances
into districts keeps draw candidates down: **69 spruce mesh candidates and
372,294 spruce triangles** at the worst of 16 station/heading samples, using
Three.js frustum math, not GPU timing. One crown per tree and 11 tests pass.
The managed browser opened the game and verified start, Bến Sương travel and
third-person switch in Canvas only. Real WebGL appearance and frame time are
still unverified. The private release was not changed.
