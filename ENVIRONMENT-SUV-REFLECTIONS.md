# Roadside reflection response

The previous procedural gradient was multiplied by Three's indirect **diffuse** result. On the source's fully metallic chrome and wheel alloy, that irradiance is zero; it is also tiny on dark window tint. Glossy and matte components consequently look nearly the same even though their source roughness and metallic values remain in the authored batches.

One optional 1024×512 local texture supplies four directional roadside environment proxies from the same ground TIN and real tree inventory at the four parked stops (640 directions × 210 distances, within the playable world). Above the ground silhouette, the same measured dawn/day sky images rotate with the game sun. Original CC0 photographed crown LODs approximate pine occlusion; rough surfaces use angular mip filtering. Clear-coat, tinted conductor and thin glazing use distinct Fresnel responses, with a deliberately weaker exterior probe inside the cockpit. Distant stations blend by route coordinate; the woodland proxy fades outside the surveyed road corridor. These are filtered, stationary approximations, **not** dynamic mirror images, local parallax, SSR or a claim of photo accuracy. No new geometry, wheels, lighting passes or physics.

Old materials stay visible during optional image load and shader preflight. An unavailable optional module, invalid/missing image or failed link preserves the original licensed SUV. Ground, woods and sky shaders are unchanged. To reproduce the offline atlas with Node 22+ and Python/NumPy/Pillow:

    node tools/bake-vehicle-probe-site.mjs /tmp/wm-vehicle-probe
    python tools/bake-vehicle-probes.py /tmp/wm-vehicle-probe

This is an optimisation-conscious material candidate, not a hardware FPS result. A release still requires native WebGL2 cap16/32 A/B captures at the parked hood/glazing, chase, and first-person cockpit, genuine 404 controls, plus the unchanged driving gates.
