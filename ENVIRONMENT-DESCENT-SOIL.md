# Descent till and Bến Sương's footpath

This optional world detail addresses the flat strip between the road, meadow and lake. On the descent, a sinuous gravel runnel and asymmetrical banks of deposited soil leave islands of the existing grass. On the approach to the lake, a worn gravel core opens through broken banks of loam and conifer litter. The dry floor blends out into the existing mineral beach. Neither is a decal or a raised plane.

Only one nearby region is refined at once. Selected original terrain triangles are **removed** from the rendering index; a continuous indexed patch replaces them. Edge positions, existing normals, UVs and other terrain attributes interpolate from the same underlying triangles. Positive relief is always below 0.37 m. Walking blends into the actual, barycentrically sampled replacement surface on raised ground. Cars, road grades, deck, layby, water and the mature pass remain outside this treatment. Refinement is scheduled by small batches; the original terrain stays intact until its replacement index and local geometry are both complete.

| Local region | Z limits (m) | Replaced cells | Triangles added, net | Additional draws |
| --- | ---: | ---: | ---: | ---: |
| Descent | 168 to 443 | 212 | 33,920, plus ≤3,080 for close cobbles | ≤2 |
| Bến Sương | −129 to −34 | 551 | 16,530, plus ≤10,656 for near-bank herb mats | ≤2 |
| Outside both | — | 0 | 0 | 0 |

Low, discontinuous mats of pioneer herbs frame the lake trail without occupying its compacted core. Existing shoreline stones are re-seated on the visible earth; a small local instance batch of embedded irregular stones supplies ground parallax on the descent. The compacted core keeps its lighter gravel. The combined shader reuses the already-loaded, credited Poly Haven CC0 **Forest Ground 05** (Charlotte Baglioni), **Forest Ground 03** (listed in the existing provenance), and **Leafy Grass** (Charlotte Baglioni) and **Gravel Ground 01** (Rob Tuytel) color/normal data. No additional image fetch or texture sampler. Deposited soil and litter map at 2 m; gravel maps at 3 m. If the soil module is blocked or its parent photo layers never become ready, the original world remains complete, with no replacement material or altered walking.

Run `npm test`. With Playwright Firefox/WebGL2 available, `node tools/descent-soil-qa.mjs` checks the actual game at the deterministic `bay-footpath`, `till-runnel` and protected `pass-feedback` poses. `WM_CHROMIUM` can point to a WebGL2 Chromium for software rendering. `WM_SOIL_CAPTURES` optionally saves native before/after PNGs and frame telemetry to a private directory outside the game.
