# Surveyed near cirque: northern Seekofel / Croda del Becco

A local, deliberately transformed fragment of the **northern Seekofel / Croda del Becco mountain slope south of Lago di Braies**, not a 1:1 reconstruction, not a billboard, and not a random rock-noise heightmap.

Source: Autonomous Province of Bolzano / South Tyrol, Office of Territorial Planning and Cartography, [DTM 2.5 m](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m), [exact WCS resource, CC0 1.0 Universal](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m/resource/28b5248b-b568-4bc9-8f68-d86ee40198ff). GeoTIFF ETRS89/UTM32N: E 734200..737200, N 5171500..5175700; 1200 × 1680 at 2.5 m per sample. Returned pixel origin 734198.7500009, 5175701.24987863. SHA-256 `453a24c12af47a50536e37d3f283eefc7bb14dc0c55574cdb14107f4c7b5eac4`. The 43 out-of-range pixels are outside the transformed sampling area; the baker asserts every sample is over ten source pixels away.

[2006 RGB orthophoto WMS resource, CC0 1.0](https://data.civis.bz.it/dataset/ortofoto-2006/resource/71f65a3b-63b0-4ac5-bd07-35d8c6a0136a), same bounding box, four 768×1024 tiles stitched to 1536×2048 (approximately 1.95×2.05 m per sample). PNG mosaic SHA-256 `1dd0ed5c8dcbd94182f5efd884286e23fc3916e8dc409626803729ab686e50fe`. The WMS crop is used for local material reflectance variation, not a sky image or its original fixed sun.

    curl -gL 'https://geoservices9.civis.bz.it/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=p_bz-Elevation__DigitalTerrainModel-2.5m&subset=E(734200,737200)&subset=N(5171500,5175700)&scalesize=i(1200),j(1680)&format=image/tiff' -o seekofel-detail.tif
    python tools/fetch-seekofel-ortho.py seekofel-ortho.png
    python tools/bake-headwall-survey.py seekofel-detail.tif seekofel-ortho.png
    node tools/bake-lake-horizon.mjs
    node tools/bake-survey-horizon.mjs

Python dependencies NumPy, Pillow, SciPy. Source ETRS89/UTM32N world transform: for c = 407 + worldZ × .063, r = 392 + (worldX−1075) × .175, Easting = 729505.399308583+(c+.5)×15.6233247304252; Northing = 5181008.15823015−(r+.5)×15.622287864511. Fictional height = 35 + .50×(DTM−1490) metres. This rotates and anisotropically rescales a real north face into the eastern side of the fictional valley.

Height grid: 133 × 277, half-metres, x1160–2150 z−1410–660. A bounded smooth transition keeps the lower glacial apron, valley route and shoreline outside the rock relief. The same continuous rendered terrain triangles supply collision and planting elevations in the altered area.

The left 512×1024 half of the single 1024×1024 `facets.webp` atlas is lossless, non-colour data. The right half packs repeated copies of the already credited CC0 RGBA cliff texture, with a generous mipmap gutter. R: shadow-suppressed relative reflectance of the mapped orthophoto and measured local rock concavity; G/B: octahedral orientation of surveyed terrain, computed from actual height derivatives with sub-metre fine reflectance detail. Its normals receive the game's changing light, not baked directional highlights. It does not repeat or add a draw; each active path takes one sample from the same atlas/sampler; the standalone legacy texture serves as a fallback if the atlas cannot load. Existing sources in [headwall provenance](../headwall/provenance.json).

Geomorphological references:
- [Dolomites UNESCO Foundation, Dolomitic Landscape](https://www.dolomitiunesco.info/en/the-dolomites-unesco-world-heritage-site/outstanding-universal-value/landscape/dolomitic-landscape): vertical rock walls, talus debris slopes, alpine meadows and montane woodland.
- [Dolomites UNESCO Foundation, System 5 geological notes](https://www.dolomitiunesco.info/wp-content/uploads/2023/05/geologia-sistema-5-EN.pdf): repeated dolomitic beds interrupted by subvertical fractures, steps, ledges and pinnacles.
- [ISPRA geological map explanatory notes, Dobbiaco sheet 016, §4.4.2.5](https://www.isprambiente.gov.it/Media/carg/note_illustrative/16_Dobbiaco_ita.pdf#page=164): angular local limestone/dolomite debris at the feet of ice-weathered walls, and talus cones at couloirs.
