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
