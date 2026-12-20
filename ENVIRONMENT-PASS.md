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

### Lake water and coast · 20 December 01:45 ICT

The water shader now samples a terrain-derived bathymetry grid plus a finer
grid at Bến Sương. The fine grid follows the terrain within 2.5 cm at the six
test points along a transect from the lookout into the lake. The two grids
add 640 KiB of generated texture data and no download. View angle, depth-tinted
transmission, directional ripples, and fog now determine the surface color;
waterlogged ground gets a darker band. The shader still reflects the sky,
not the actual nearby trees or ridges. The design follows the small-wave
normal and depth attenuation ideas in [NVIDIA GPU Gems, Chapter 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models).

13 Node tests pass. The water shaders compile and link in an isolated native
OpenGL ES smoke test with Mesa llvmpipe, not a browser WebGL test. The managed
browser verified entering the game, arriving at Bến Sương and changing to
daylight in Canvas only. Final appearance and hardware timing are unverified;
no production deployment was made.

### Broken stone and scree · 20 December 02:45 ICT

Replaced spherical placeholder boulders with three low-poly fractured shells:
slabs, blockier joints, tilted caps, flat faces and buried lower heels. The
karst reference is [Dolomites UNESCO: Dolomitic Landscape](https://www.dolomitiunesco.info/en/the-dolomites-unesco-world-heritage-site/outstanding-universal-value/landscape/dolomitic-landscape),
especially ledges and talus below cliffs. Placement combines five larger
shoreline pieces with 99 clustered smaller rocks and gravel. Rock coordinates
sample the terrain and leave the Bến Sương path and road clear. Existing CC0
mossy rock textures are reused; no new network payload.

15 tests pass, including closed mesh edges and route clearances. The managed
browser verified start, Bến Sương and vehicle entry only in Canvas. Its GL
backend is disabled at context creation, before game geometry runs. No
3D appearance or hardware performance was verified; private release unchanged.

### Ground contact · 20 December 03:45 ICT

The ground now receives a static contact mask under 113 rock or trunk
footprints in the Bến Sương view. It is terrain-space shading to help the
rocks and roots look seated, not a directional sun shadow. Footprints fade to
zero at the mask boundary; dense overlaps use the strongest local footprint
instead of turning the ground black. One generated 512×512 RGBA8 texture
(1 MiB unpacked), no network transfer and no extra draw calls. The material
reads the mask only inside the lakeside bounds.

17 Node tests pass, including the material shader hooks, resource disposal,
and contact-map body and edge behavior. The GPU appearance is not verified:
the previous browser run established that the Cloud Chrome GL backend is
disabled. No redundant browser probe or production deployment was performed.

### Lakeside grasses · 20 December 06:45 ICT

The large straight grass triangles identified in the offline review are now
narrower curved blades with staggered heights and green/straw tips. 257
hand-clustered tufts frame the Bến Sương trail and stones while leaving dry
walking surfaces clear. A cheaper version is distributed along the road.
The total authored grass-triangle count is capped at the former renderer's
117,800-triangle upper bound. No asset download.

A Blender still at the identical roots camera confirms the large blades
no longer stand above the stones in the foreground. This is a geometry check,
not a WebGL frame; the near tree shapes and across-lake headwall still need
work. 20 Node tests pass. No production deployment.

### East headwall · 20 December 07:45 ICT

Across the lake, three similar pointed profiles give way to a continuous
dolomite escarpment with an uneven crest, saddles, stepped rock faces,
gullies and a gentler slope below the cliff. The change uses existing terrain
vertices and materials; its color layers depend on slope and elevation.
The footpath and western lake bank are untouched. The same Bến Sương pose
was exported into Blender before and after: the new cliff now reads as a
connected ridge rather than repeated cones, at the same 266,191 visible
geometry triangles. The offline frame cannot validate WebGL appearance
or frame rate. 22 Node tests pass; no live release.

### Near spruce crowns · 20 December 08:45 ICT

The nearest spruces now have irregular branch heights, narrow tapered
shoots and hanging secondary sprays. Foliage stays fuller on the upper
branches. Mid/far models, bark and root material, and per-tree triangle
counts are unchanged. Comparing the same roots camera in Blender shows
more gaps between shoots and fewer flat horizontal plates, though the
crown is still stylized. Both offline frames have 318,620 visible
geometry triangles. 23 Node tests pass. No WebGL validation or release.

### Reference-led fir study · 20 December 09:45 ICT

The [Three.js mountain-pass showcase](https://github.com/flowith-ai/awesome-gpt-6.3-astra/blob/main/cases/3d.md)
suggests testing against real scenes instead of relying on the silhouette
generated by code. The [South Tyrol Lake Braies reference](https://www.suedtirol.info/en/en/experiences-and-events/nature/lakes-and-natural-pools/pragser-wildsee-lake)
sets the visual target: trunks and conifers framing the teal lake, not
reference photography incorporated into the game.

Using the same roots camera, planting point and 4.45 m height, the
[Poly Haven Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium)
variant C LOD2 showed visibly finer, fuller branching than the procedural
comparison. This is a fir understory candidate, not Norway spruce. Its
8,393 triangles plus cutout foliage are more expensive than the 1,464
triangles of the procedural study. The upstream 1K Blender file alone is
over 39 MiB. It remains outside the game and the repository. Do not
copy this into every forest cell or add the upstream archive to the site.
Next: compress a small near-field variant with a fixed budget, and keep
the procedural tree if the asset fails to load.

The source model and its texture maps are [CC0](https://polyhaven.com/license),
by Rico Cilliers (model) and Rob Tuytel (photography). For reproducibility,
download the Blender 1K version and the `branches_diff`, `twigs_diff` and
`twigs_alpha` PNGs from the [official manifest](https://api.polyhaven.com/files/fir_sapling_medium).
Keep the three named files in a `textures/` directory beside the Blender
file. Pass that Blender file as the last argument to the fir render:

```sh
node tools/export-review.mjs roots /tmp/procedural.json procedural
node tools/export-review.mjs roots /tmp/fir.json fir
blender -b -t 4 --python-exit-code 21 --python tools/render-review.py -- /tmp/procedural.json /tmp/procedural.png
blender -b -t 4 --python-exit-code 21 --python tools/render-review.py -- /tmp/fir.json /tmp/fir.png /path/to/fir-source.blend
```

The Python tool only appends the named mesh; it replaces source materials
with simple diffuse/alpha nodes. These are offline geometry and cutout
comparisons, not WebGL or performance validation. No live code changed.

### Packed near-field fir · 20 December 10:45 ICT

One fir sapling is now integrated off the walking trail in the development
build. A procedural tree stands in until the two-material model is loaded.
The game makes no fir requests until the camera is within 95 m, and uses
the cheaper tree again beyond 135 m. Missing assets retain the fallback.
The two 512px WebPs and quantized indexed mesh total 299,416 bytes before
any transport compression. The source files and per-file checksums are
listed in `dist/media/fir/provenance.json`.

To reproduce the pack from the three verified maps and the 1K Blender
source above:

```sh
blender -b -t 4 --python-exit-code 21 --python tools/pack-fir-mesh.py -- /path/to/fir-source.blend dist/media/fir/tree.bin
python3 tools/pack-fir-textures.py /path/to/textures dist/media/fir
node tools/export-review.mjs roots /tmp/packed-fir.json packed
blender -b -t 4 --python-exit-code 21 --python tools/render-review.py -- /tmp/packed-fir.json /tmp/packed-fir.png
```

The same-camera offline render of the packed files retains the source
sapling's fine silhouette. This is not a WebGL or frame-rate check.
25 Node tests pass, including geometry bounds, byte budget, lazy loading,
near/far switching and missing-file fallback. The live game is unchanged.

### Road and shoulders · 20 December 11:45 ICT

The old asphalt and gravel sat at the same height and covered the same
pixels. Coarse ground triangles could also cross the road on the descent.
Replaced the five strips with one continuous surface: muted shoulder gravel,
worn asphalt and paint share edges rather than competing for depth. Ground
mesh vertices in cells beneath the road are graded just below the new
surface. The collision function, centerline and grades did not change.

The same drive camera in Blender shows a continuous lane without the broken
shimmering patches seen in the before frame. The road costs one mesh draw
instead of five, with 8,408 more road triangles and no new asset download.
27 tests pass. The grade regression test checks the actual triangular
terrain cross-section at 23,000 on-road points. These are geometry checks,
not real browser frame-rate verification. No production release.

### Browser QA gate · 20 December 12:45 ICT

An opt-in `?qa=1` signal distinguishes a configured Three.js renderer
from a completed draw with nonzero calls and triangles. Fir readiness is
separate from the renderer. The test probes a stock browser and accepts
forced relief as a negative control, not 3D evidence. On a WebGL2-capable
runner it checks canvas content at four fixed poses and exercises vehicle
movement and braking separately. Diagnostic canvas captures stay in
runner memory; no artifacts or private site are used. A runner without
WebGL2 is reported as blocked rather than a graphical pass. No hardware
performance claim or production release follows from this check alone.
