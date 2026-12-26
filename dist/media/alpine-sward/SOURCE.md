# Surveyed pass sward (habitat classes only)

Source: Autonomous Province of Bolzano / South Tyrol, Office for Geoinformation. [2006 RGB orthophoto](https://data.civis.bz.it/dataset/ortofoto-2006), [WMS distribution and CC0 1.0 Universal license](https://data.civis.bz.it/dataset/ortofoto-2006/resource/71f65a3b-63b0-4ac5-bd07-35d8c6a0136a). Dry meadow and alpine rock mosaic on the east side of Prato Piazza / Plätzwiese, not a replica of that plateau. The WMS JPEG is **not** used as a colour texture, backdrop, billboard or lighting map. No request to any external server is made by the game.

Source crop ETRS89 / UTM 32N (EPSG:25832): E 743800–744270 m, N 5171760–5172120 m. 940 × 720, 0.5 m/pixel. Reproduction command:

    curl -fLsS 'https://geoservices.buergernetz.bz.it/mapproxy/ows?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=p_bz-Orthoimagery%3AAerial-2006-RGB&STYLES=&SRS=EPSG%3A25832&BBOX=743800%2C5171760%2C744270%2C5172120&WIDTH=940&HEIGHT=720&FORMAT=image%2Fjpeg' -o grass-ortho.jpg
    python tools/bake-alpine-sward.py grass-ortho.jpg

Source JPEG SHA256 bd06b844f13457368bd083a997799ff5b2519d9051fd656cbf76bbaafb7fa65f; the derived 470 × 360 RGB data image is linear **rock, green vegetation, dry/transition weights**, not RGB appearance. Its lossless WebP SHA256 is 3aa61c9bfe016443efd71cd9e82ebd79ddce7ed22a05c271ca6e4dfeba3008a0. Dark crown/shadow pixels are replaced by neighbouring open-ground observations before classification. The ecological data has no camera-scale surface detail. The ground uses the separate scans below. Plant silhouettes come from local CC0 geometry and photographed atlases (see ../woodland-botany/). The morphological weights are an interpretation of the historical imagery, not a scientific habitat or species survey.

The near surface is reconstructed from two **separate tileable ground scans**: Rob Tuytel's [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), physical span 15 m, and Charlotte Baglioni's [Grass Ground](https://polyhaven.com/a/grass_ground), 2.51 m. Each diffuse image remains a colour image and is decoded to linear light in the shader. XY normal and roughness are packed in a separate data layer. These are distinct from the municipal orthophoto. They replace, rather than stack atop, the older eastern-only sample sequence. Four 512 × 512 local slices plus the bounded habitat field share one WebGL2 texture-array sampler.

Three different, weathered rock silhouettes retain original UVs from Kless Gyzen's CC0 [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01); three meshes selected from the six scanned objects. Actual source positions and per-vertex normals are reduced offline using meshoptimizer 0.24.0, then quantized. The old fallback is untouched if any required asset fails. Geometry, UVs and diffuse/normal textures are independently traced and hashed in provenance.json. Sources and tooling used solely to generate the local runtime assets are not fetched by the game.

At runtime each specimen selects between 439/320/320 close triangles and 55/48/48 distance triangles (one mesh, never both). All six geometry records are serialized in one 21,662-byte file.
