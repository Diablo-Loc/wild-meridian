# Pass sky and daylight

The dawn and daytime domes use the upper hemisphere of two real CC0 photographs:
[Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) and
[Kloppenheim 03](https://polyhaven.com/a/kloppenheim_03_puresky).
Greg Zaal photographed both originals; Jarod Guest edited the sky-only versions.
[License](https://polyhaven.com/license). Runtime is self-hosted; no third-party
requests and no HDR decoder. Exact source URLs, byte counts, original and product
digests are in `dist/media/pass-sky/sources.json`.

Each 4096×2048 Radiance image is decoded as linear RGBE; the camera's lower half
is thrown away. The brightest solar point anchors the panorama azimuth, and a
subdegree replacement separates the solar disk from advecting clouds. Clouds
are tone-compressed with a single global shoulder, packed as 3072×768 sRGB WebP
hemispheres, decoded to linear on the GPU, and interpolated in linear light.
The existing custom lake/dome outputs are display-referred, so the shader
encodes that linear sky once. The asset pack does not retone the entire renderer.

Solid-angle integration of the upper hemisphere, excluding the direct solar peak,
produces nine real spherical-harmonic radiance coefficients per color. The lower
hemisphere supplies a modest estimated bounced contribution, not imaginary
terrain baked into the horizon. Three.js [LightProbe](https://threejs.org/docs/pages/LightProbe.html)
evaluates the measured directional sky fill across standard materials; the
original directional light remains aligned with the canopy/shadow mechanism.
Probe chromaticity is measured; exposures, soft direct intensity, bounce, cloud
height and weather mixing are art-calibrated relative values, **not a survey of
a specific physical location or absolute lux**. Probe rotation follows the same
solar bearing as the photographs. No extra material pass, draw call or scene capture
is needed. Moon, stars and Milky Way retain the existing procedural night.

The observer and wind slowly advect the mapped cloud layers. Lake reflections use
the same sky, preserving terrain-derived shoreline occlusion. Time of day, mist,
walking, both cameras and vehicles keep their original controls. At the pole and
horizon the hemisphere is clamped vertically and wrapped only in longitude.
Derivative correction stabilizes the longitude seam. If a plate or importer is
unavailable, the original sky, fog, lake reflection and daylight continue together.
The two decoded RGBA8 textures require approximately 24 MiB including mipmaps.

Rebuild: `OPENBLAS_NUM_THREADS=1 python tools/bake-pass-sky.py /path/to/HDR-files`
(the script verifies source digests). Run `node --test tests/pass-skylight.test.mjs`.
For native QA use `WM_CHROMIUM=/path/chromium WM_SKY_OUT=/private/path node tools/pass-skylight-qa.mjs`; the QA server holds installation for baseline frames.
See also [Three.js color management](https://threejs.org/manual/pages/color-management.html).
