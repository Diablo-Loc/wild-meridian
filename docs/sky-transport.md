# Moving-sky radiometry (optional)
The active dawn and daytime sky already use two real upper hemispheres. Prior
lighting still sampled the previous Kloppenheim sources. This module makes the
directional key, L2 diffuse probe, horizon mist and two valley in-scattering
colors sample the **same** HDRs as their corresponding cloud photographs.

| Sky | Source (creator; license) | Original SHA-256 |
| --- | --- | --- |
| Low | [Citrus Orchard (Pure Sky)](https://polyhaven.com/a/citrus_orchard_puresky), Dimitrios Savva and Jarod Guest, [CC0](https://polyhaven.com/license) | `633637d9b6517c6f47eaca1a3b03bc2e958a984cc6cd0044f58336a741ee48b6` |
| High | [Sunflowers (Pure Sky)](https://polyhaven.com/a/sunflowers_puresky), Sergej Majboroda and Jarod Guest, CC0 | `d5bd90316896c6f9619f19752590f1ccac7b7190032aea28b808ccdbbc3b590e` |

Bake: place official 4K RGBE inputs at `{asset}-4k.hdr` in one directory and
run `OPENBLAS_NUM_THREADS=1 python tools/bake-sky-transport.py DIRECTORY`
(Python, NumPy, Pillow for the shared decoder). Input lengths and SHA-256 are
checked before decoding. Exact source file URLs are already in
`dist/media/moving-sky/sources.json`. No new large images or dependencies ship.

**Integration.** Compute direct-beam excess above the local angular rim by
solid-angle integration of the original 4096 px source. Bright pixels aren't
discarded or sampled sparsely; the residual is integrated into diffuse L2. Treat
the broad, cloud-obscured citrus aureole as an 11° lobe and the bright day sun
as 2°. Bake one display exposure per capture applied to **both** beam and sky.
This is a photographic fit and an SDR exposure choice, not a measurement of
the actual Dolomites at a specific time. A Lambertian floor approximation and
the established near-ground bounce stand in for multiple scattering; there
are no new per-tree shadow maps, synthetic light shafts or postprocessing.

| Source | Solar elevation | Diffuse RGB on level ground (linear, relative) | Direct normal beam RGB | Horizontal luminance incl. beam |
| --- | ---: | --- | --- | ---: |
| Low | 7.69° | 1.609, 1.856, 2.238 | 0.100, 0.063, 0.029 | 1.84 |
| High | 43.02° | 0.956, 1.040, 1.038 | 3.748, 2.937, 1.650 | 3.08 |

**L2 common white reference.** Native L1 comparison exposed excessive
amber color on neutral car paint and asphalt at 11:30. The captured sky RGB
contains source/capture white balance, not an absolute D65 camera response.
Compute a combined horizontal incident RGB from the *current* L2 SH
irradiance at Y-up, its actual diffuse/weather exposure, and the collimated
beam times the world sun elevation. At high sun, constrain this one grey
reference to neutral D65 linear-sRGB using a diagonal transform; at low
sun retain the measured palette. Interpolate continuously with the existing
sky blend. Apply *the same* three gains to the direct beam and **every**
diffuse harmonic; no per-material tint or global saturation change.
Horizontal luminance is invariant analytically. At native 11:30 clear
the fitted reference changes (4.32, 3.67, 2.51) to (3.73, 3.73, 3.73);
direct luminance differs by -0.7%, diffuse by +1.9%, while actual key
remains warm and shade cooler. These are CPU photometry values, not new
rendered-image results. The stored atmospheric plate has its own established
SDR exposure and is not regraded. This is a calibrated scene-light/display
fit, not a full spectral color-science or cloud simulation.

Weather smoothly attenuates the collimated key. Sky radiance approaches its
azimuthal mean without rotating the sun or changing vertical irradiance.
A bounded high-sun overcast gain approximates scattered fill; it isn't a
third HDR capture. Land uses the existing dawn-only haze calculation; its
sunward and antisolar colors now come from the matching panorama. Fog uses
the measured 1.5°–5° horizon band. Sky movement, phases, source images, night
stars, terrain, placement, vehicle, controller and graphics presets are unchanged.

**Cost/failure.** Reuse the existing probe, key light, two skydome samplers and
haze. The per-material haze uses two RGB uniforms instead of constants; no
new texture, geometry, draw call, shadow pass or per-pixel noise. If either
optional calibration file is unavailable the existing moving sky still works
with its previous lighting. If the moving photographs fail, the original
Kloppenheim plate + lighting pair remains intact. No hardware FPS is inferred.

**Verification.** `node --test tests/sky-transport.test.mjs` checks horizon
bands, source SHA equality, reconstructed horizontal energy (within 2.5% after
L2 reduction), nonnegative diffuse over 251 directions, loss of directional
contrast under mist, the actual absent-module fallback, and unchanged night
light/fog state. L2 adds eight actual sun/weather conditions checking the
single white reference, direct and diffuse luminance (each within 2.5% of
measured L1 values in these conditions), identical transform across
harmonics, and a real day→night→day probe transition. At night the now
dormant probe and photographic horizon are reset once, and the valley
haze uses its previous default uniform colors. L1 native screenshots
were held owing to the off-white noon materials and 41/129600 pixels with
a maximum channel difference of 2 in the strict night equality check.
L2 has not yet passed that native check. Separate unmodified full-frame
evidence is required for release.
