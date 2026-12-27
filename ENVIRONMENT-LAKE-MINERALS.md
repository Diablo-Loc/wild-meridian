# Experimental mineral shallows

Near-shore daylight water samples the bundled **Gravel Ground 01** photograph (Rob Tuytel, Poly Haven, CC0) at its three-metre material scale. The existing 384×384 signed-bathymetry texture retains its original R/G channels; spare B/A channels hold wrapped, prefiltered mineral luminance and normal projection. No additional texture sampler, mesh or render pass is introduced.

The material uses the existing bathymetry for a bounded refracted-ray estimate, measured scene lighting, Beer attenuation and Fresnel mixing with the existing sky. Directional wave packets add local shallow-water variation. The shoreline geometry, terrain, collision and other scene materials are unchanged. The effect is limited to daylight, 0.035–4.15 m depth and a range under 108 m; missing optional assets retain the original water path. Deep water continues to use the existing approximate reflection model.

`node --test tests/lake-shallows.test.mjs` checks the packed depth bytes, actual source photograph, material assembly and fallback behavior. The dedicated native preview workflow compares the actual full game against its exact released baseline at Balanced quality and a 16-fragment-texture limit, preserving raw frames, linked shader/depth measurements, literal controls, genuine HTTP 404 rollbacks and same-resident software-renderer timing samples.

This is an experiment, not release qualification or a hardware FPS result. A release additionally requires meaningful visual review, acceptable render cost, native coverage at both 16/32 fragment texture limits and Balanced/High quality, and the entire historical release gate.
