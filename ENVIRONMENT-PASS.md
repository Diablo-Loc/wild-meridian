# Lakeside environment pass (work in progress)

The published 0.1 stays unchanged while this branch is evaluated. This is an authored fictional valley inspired by the steep shores of the Dolomites, not a reconstruction of any real site.

- Replaced the sine-wave route with a hand-shaped approach; 79 m at Đèo Gió down to 21 m beside the lake. The northern/eastern headwalls and non-circular shore replace the symmetric basin.
- Bến Sương has a ~22.5 m dry footpath from the road to a low wooden viewing deck. There is no swimming and no dock collision model.
- The terrain mesh spends vertices near that walk. Nine local CC0 material maps cover ground, mossy rock and bark at 768², adding ~1.7 MB; the far terrain still needs a separate LOD/streaming budget.
- Geometry and asset integrity pass 8 automated tests. The managed browser verified start, travel to Bến Sương and vehicle entry, through Canvas fallback only. WebGL shader output and FPS were not validated. The old renderer still supplies the water and sky: this pass is not a photographic comparison or final visual upgrade.
- Next: distinctive conifers/canopy silhouette on the footpath with few well-framed specimen trees, replace simple rock meshes near the shore, verify real WebGL material/light, then reflections and sky. Keep the 0.1 play URL until visual verification is possible.
