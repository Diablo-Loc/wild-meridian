# Outer cirque: Braies open elevation data

Source: Autonomous Province of Bolzano / South Tyrol, Office of Territorial Planning and Cartography. [Digital Terrain Model (DTM), 2.5 m](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m), [WCS distribution, CC0 1.0 Universal](https://data.civis.bz.it/it/dataset/modello-digitale-del-terreno-dtm-25m/resource/28b5248b-b568-4bc9-8f68-d86ee40198ff). The DTM represents terrain, not tree crowns.

WCS 2.0.1 GetCoverage, GeoTIFF, EPSG:25832, layer `p_bz-Elevation__DigitalTerrainModel-2.5m`, E 729500–741500, N 5169000–5181000, 768 × 768:

    curl -gL 'https://geoservices9.civis.bz.it/geoserver/ows?service=WCS&version=2.0.1&request=GetCoverage&coverageId=p_bz-Elevation__DigitalTerrainModel-2.5m&subset=E(729500,741500)&subset=N(5169000,5181000)&scalesize=i(768),j(768)&format=image/tiff' -o braies.tif
    python tools/fetch-survey-ortho.py braies-ortho2006.png
    python tools/bake-survey-massif.py braies.tif braies-ortho2006.png
    node tools/bake-survey-horizon.mjs

The fictional valley is **not a reconstruction** of Lago di Braies. The original route, road, terrain, collision and lake bed stay in place. A rotated crop with a compressed lake interior and rescaled heights around Braies supplies the slopes, saddles, rock facets and gullies of the outer scenery; it transitions beyond the playable boundary and rolls off on its far side. The octahedral vertex normals and geological albedo are separate local derivatives of the survey, not satellite photography, hillshading with a fixed sun or a photographic backdrop. Fine facies detail in the colour bake reuses the existing CC0 [Cliff Side](https://polyhaven.com/a/cliff_side) and [Rock Face 03](https://polyhaven.com/a/rock_face_03) resolved in ../headwall/provenance.json. GeoTIFF SHA-256: 2a116b5b1eb7135d9c88e637bf784cad138e1096c457a329bcd6c351f52f470b. Landform/talus interpretation: [Dolomites UNESCO Foundation: the Dolomitic landscape](https://www.dolomitiunesco.info/en/the-dolomites-unesco-world-heritage-site/outstanding-universal-value/landscape/dolomitic-landscape).

Orthophoto reference: [Ortofoto 2006 RGB, 50 cm](https://data.civis.bz.it/dataset/ortofoto-2006), Autonomous Province of Bolzano, [exact WMS resource with CC0 1.0 license](https://data.civis.bz.it/dataset/ortofoto-2006/resource/71f65a3b-63b0-4ac5-bd07-35d8c6a0136a). The climate-independent material uses high-pass local reflectance and chroma-derived vegetation/scree/rock classes from an aligned 2048 × 2048 WMS crop (about 5.86 m per sample), suppressing deep original cast shadows. It is not an unlit orthophoto wall. Lighting continues to follow the game sun and time. None of the underlying survey services is contacted by the game.

SHA-256 of 2048 × 2048 PNG mosaic (Pillow PNG encoder): 2891c2e5cd48bc8df526c845ff3dedef18ac8499774e02ad80292968d732b60b. Upstream imagery is a reference for texture classification, not an included downloadable original.

The shipped matte diffuse terrain takes a single albedo sample. Surveyed normals are carried on the original mesh vertices (octahedral encoding); the renderer interpolates them and responds to real scene lighting. There is no normal-map texture or extra draw.

The two inner rows overlap only the exterior terrain fringe (square radii 2,350 and 2,420 m, outside the 2,300 m walkable square). The geometry test checks all intersections with the original mesh edges, so the buried and emerging rows bracket that entire seam.
