# Low-crowned firs at the pass

The existing pass stand contains 196 mature trees in four instanced batches. Its older Fir C had live needles starting at roughly 48% of its source height. The replacement Fir B starts at roughly 28%, with long, downward-bending lower branches. It replaces only the fir crowns and limbs at existing planting positions. Pines, roots, trunk, collisions, roads, ground and the selection radius stay unchanged.

## Source and exterior bake

Both tiers come from the bundled [Poly Haven Fir Tree 01 B](https://polyhaven.com/a/fir_tree_01), modeled by Rico Cilliers and photographed by Rob Tuytel ([CC0](https://polyhaven.com/license)). No landscape image or camera-facing sprite stands in for a nearby tree. An alignment measured along the two trunk axes keeps woody branch and twig origins together; normals follow the same transformation. A radial bend lowers free branch ends without moving their insertion points on the trunk. The original root skirt, bark coordinates and per-instance scale and lean are kept.

* **Near:** keep all 4,316 woody source triangles. Score complete connected needle islands by their visible extent from 50 directions and their projected area. The fixed near mesh keeps 957 source islands (4,414 original textured leaf triangles) on the exterior of the tree.
* **Middle:** group the transformed wood and needles around 39 branch masses. Sample them in two directions along their real local axes, lifting the polygon boundaries into relief from the source depth buffer. Rank the 78 candidate surfaces by additional visible coverage for their projected area. The retained 17 surfaces are fixed in 3D as the player turns; they are not camera-facing billboards.
* Both tiers use the same local atlas. The number of stand batches and the shader sampler budget do not increase. A missing or malformed part retains the previous stand rather than displaying a bare trunk or blocking play.

The offline selection budget is not a frame-time estimate. The separate native WebGL check measures all projected fragments, accepted alpha samples and distinct covered pixels for the changed fir meshes, including overlapping instances.

Run `python3 tools/bake-mature-bough.py` from the repository root with Pillow, NumPy, SciPy and a C compiler. Asset source hashes, selection outputs and product hashes are in `dist/media/mature-bough/provenance.json`. Hardware FPS is not verified.
