# Licenses and attribution

This independent research preview contains genuine source data and existing licensed derivatives, not a representation of today's surveyed landscape. All included third-party model/texture data are CC0, and Three.js is MIT. The existing project license is unchanged; this preview makes no new project-code license declaration.

## Official topographic / remote-sensing data (CC0 1.0 Universal)

Autonomous Province of Bolzano / South Tyrol, Italy: Ufficio Pianificazione territoriale e cartografia (DTM, DSM, orthophoto); Ufficio Gestione sostenibile delle risorse idriche (lake polygon). License: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Verified official dataset/resource metadata at these source pages:

* [DTM 2.5m official dataset](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m) and [WCS resource](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m/resource/28b5248b-b568-4bc9-8f68-d86ee40198ff).
* [DSM 2.5m WCS resource](https://data.civis.bz.it/dataset/modello-digitale-della-superficie-dsm-25m/resource/68c8660e-5909-4ff4-ac00-15dcb09f0301).
* [Ortofoto 2006 WMS resource](https://data.civis.bz.it/dataset/ortofoto-2006/resource/71f65a3b-63b0-4ac5-bd07-35d8c6a0136a).
* [Laghi lake WFS resource](https://data.civis.bz.it/it/dataset/laghi/resource/97ba7eda-6394-4bfc-8f90-6a14e48a7107).
* [Official elevation technical notes](https://natura-territorio.provincia.bz.it/it/modelli-digitali-di-elevazione).

Raw files: `source/{dtm-sample.tif,dsm-sample.tif,ortho-sample.png,lake-wfs-feature.json}`; minimal manifest lists exact hashes, affine, official source metadata: `source/source-public-manifest.json`. Derived source-local Float32 terrain/DSM, lake mask and TIN clips: `media/survey/`. Derived statistical canopy placement: `media/canopy/placements.json`. Road and forest WFS resources were researched, not represented as an official road or intersecting forest layer in this pilot. Lake surface and protective exclusions are provisional interpretations, not surveyed final hydrology or legal access boundaries.

## Photo-based ground materials (CC0)

[Poly Haven CC0 terms](https://polyhaven.com/license). Existing exact V67-R3 asset donors: [Forest Ground 04](https://polyhaven.com/a/forest_ground_04), [Mossy Rock](https://polyhaven.com/a/mossy_rock), [Forest Leaves 02](https://polyhaven.com/a/forest_leaves_02). Raw adapted maps and author/source metadata: `media/materials/provenance.json`, `media/humus/provenance.json`; newly packed derivative arrays and exact source/derived hashes: `media/pilot-ground/provenance.json`. Resampled/packed actual PBR material maps, not newly invented photo textures.

## Canopy (CC0)

* Poly Haven [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), [Pine Tree 01](https://polyhaven.com/a/pine_tree_01), [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium), [Knotted Pine Bark](https://polyhaven.com/a/knotted_pine_bark), [CC0 terms](https://polyhaven.com/license). Source author names, exact source IDs and hashes are in the copied per-asset provenance. For example Rico Cilliers / Rob Tuytel are the Fir assets' source authors.
* ambientCG [Bark014](https://ambientcg.com/a/Bark014), [CC0 terms](https://docs.ambientcg.com/license/).

Exact donor commit e1f31f12037ca42a489fc527bb3f945f58ed6a95, tree ed47ab19a4e8f8f8e93835b912259b10b5b46ee0, dist 7f7a8a3c0ba54b7d7e46303d658843bc75448e2a. `media/canopy/asset-manifest.json` binds every original donor and repacked geometry/atlas file with SHA256 plus actual model counts. `media/canopy/*provenance.json` preserves source and original derivative metadata. No vehicle models, proprietary textures, music/audio or brand marks are imported.

## Renderer

`vendor/three.module.min.js`: exact existing Three.js r160 distribution from V67-R3, Copyright 2010–2023 Three.js Authors, SPDX MIT. Full upstream notice copied from the same exact V67-R3 donor: `vendor/THREE-LICENSE.txt`. [Three.js project](https://github.com/mrdoob/three.js).

## Integrated R3 source research derivatives (CC0)

The exterior forest is a visual statistical reconstruction from the same official Bolzano EPSG:25832 DTM/DSM and 2006 orthophoto and S128 official lake already credited above and in `CREDITS-OUTER.md`. The `media/outer-forest/stand.json` table records exact source hashes, measured canopy-height proxy and the conservative known historic-access reservation. It is not a current stem/species census, aerial texture painted onto the terrain, or navigable route. All roots are anchored to the actual rendered coarse source TIN; the native-vs-rendered terrain elevation difference is not concealed. The actual CC0 directional crown and base 3D fir donors are reused; distant sparse crown volumes use median green pixel colour from that exact model atlas.

The new close physical twig geometry uses the exact original CC0 Poly Haven Fir Tree 01 geometry and photographed source twig image (Rico Cilliers / Rob Tuytel), not a fabricated tree. `tools/physical-twig-expected.json` and original canopy provenance preserve source and derivative hashes. The Moss01 colony atlas groups actual existing CC0 moss source-top-projection stamps at their source scale; no new alpha was painted. `media/forest-floor/provenance.json` records original donor and exact derived asset hashes. The project license and all original third-party source notices remain unchanged.
