# A crown pattern for the eastern mountain-pass wood
The 2006 RGB orthophoto belongs to the Autonomous Province of Bolzano – South Tyrol,
[dataset](https://data.civis.bz.it/dataset/ortofoto-2006),
[WMS / CC0 1.0 Universal](https://data.civis.bz.it/dataset/ortofoto-2006/resource/71f65a3b-63b0-4ac5-bd07-35d8c6a0136a).
A 300 × 300 m crop around Lago di Braies, corresponding to EPSG:25832
E 735900–736200, N 5176180–5176480, is sampled at 0.5 metres/pixel.
The actual picture includes shoreline, dense groves, water and a path.
The offline process only samples a hand-bounded grove on its western side,
selecting local green highlights with 4 m horizontal separation. It avoids
the water and does not stamp cast shadows, imagery or tree cutouts into the world.
This produces 70 crown **proxies**, not a measured stem inventory or tree heights.
Downloaded WMS JPEG SHA256: 63deb48628f8d9ab3129333032d5d85b7ad01421cc28a2fef2f2eccb9a57ac94.

    curl -fLsS 'https://geoservices.buergernetz.bz.it/mapproxy/ows?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=p_bz-Orthoimagery%3AAerial-2006-RGB&STYLES=&SRS=EPSG%3A25832&BBOX=735900,5176180,736200,5176480&WIDTH=600&HEIGHT=600&FORMAT=image%2Fjpeg' -o braies-edge.jpg
    python tools/bake-forest-edge.py braies-edge.jpg

Runtime code projects the compact position list into two differently oriented
lobes of the fictional east meadow. Group support modulates the balance of
adult overstory, subcanopy and young stems; heights and ages are designed,
not recovered from a single aerial photograph. The [nature park's habitat
guide](https://parchi-naturali.provincia.bz.it/en/fanes-sennes-prags-fanes-senes-braies-nature-park-habitats)
documents conifer woods interspersed with clearings, meadows and undergrowth;
it is context, **not** a source of image pixels. Existing 384-triangle
instanced fir geometry is derived from Rico Cilliers and Rob Tuytel's CC0
[Fir Tree 01](https://polyhaven.com/a/fir_tree_01).
The renderer, road, collision, lighting and per-tree geometry have not been replaced.
No data is fetched from third-party servers at runtime. If either local module
is unavailable, the original complete tree/plant layout is used.

The original v60 survey meadow, stones, soil patches and grasses are persistent site features. Their placement seed roots stay byte-identical; only displayed trees and the canopy shadow cast from their new positions use the new cohort. Six sub-two-metre bole-seat corrections clear the already planted herbs. No herb or stone is moved or deleted to make room. The surface at an old stem can retain its earlier organic soil; this surface is not a baked cast shadow.
