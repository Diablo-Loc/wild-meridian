# Wild Meridian
An original, open-ended **Vietnamese-language nature exploration game** in a fictional alpine valley. **Wild Meridian** is the product name; Vietnamese place names are part of the world. See CREDITS.md for the bundled CC0 distant panoramic photograph. The first playable release is a vertical slice, not an AAA production. The map is 4.6 × 4.6 km of bounded terrain, with a continuous winding road, four stopovers, a lake, firs, a parked off-road vehicle and a walkable character. The sky is a visual fiction, not an astronomy simulator.

## Play
Begin walking at Đèo Gió. Use **WASD** for movement (Shift to run); drag to look. Left/right arrow keys on foot turn the camera. **E** enters the car within 8 metres or exits when stopped. In the car **W/S** accelerate/reverse, **A/D** steer, **Space** brakes. **C** switches viewpoint; **T** cycles four times; **H** hides/restores the HUD; **M** opens the map and four fast-travel stops. Phone/tablet controls appear along the bottom, with drag-look on the scene. No sign-in, API key, analytics or runtime CDN; no purchases. No real vehicle physics or solid-tree collisions in this version.

## Develop
Static content in `dist/` is the canonical authored application, not generated output. Serve over HTTP rather than file://. Example: `python -m http.server 8000 --directory dist`, then open localhost:8000. No install, build or bundler required. Run `node --test tests/*.test.mjs` from the checkout. For the lightweight renderer, append `?renderer=relief`. No user/device work is needed for a hosted copy.
- `world.mjs`: deterministic terrain, route, travel stops and speed model.
- `landscape.mjs`: terrain mesh, scenic geometry, paths, vegetation instances, hiker and vehicle.
- `atmosphere.mjs`: GLSL water, sky, directional sunlight, clouds, star field and a procedural Milky Way.
- `game.mjs`: simulation, camera, HUD, map, local input and render loop.
- `low.mjs`: independent Canvas relief renderer for WebGL-unavailable devices.
- `vendor/`: Three.js 0.160.1 MIT from npm, unmodified; see included license. SHA256 of the vendored module: 3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6.

## QA for each milestone
1. Run tests. Load the preview normally; also test with WebGL disabled or `?renderer=relief`. Confirm the map's renderer label before attributing results to a GPU.
2. Start, turn, walk along/away from the road. Enter parked car, accelerate, steer, brake, exit. Toggle both camera modes on foot and in car; ensure no new console errors. Test HUD toggle and restore.
3. Warp to all four stops, select all four sky settings including night. Check the lake boundary, world boundary and window blur behavior. On a real touch device test simultaneous pointer steering/acceleration.
4. View the first scene and night sky visually. Record tested viewport/browser/renderer. A working Canvas fallback is not evidence of native GPU fidelity or mobile thermal performance.
5. Track changes and known limits; do not publish credentials or local session artifacts.

## Scope of visual claims
Day-to-night changes, water glints, celestial band and horizon are simulated, not meteorological or geographically exact. Next priorities are actual WebGL hardware QA, route-specific landmarks/ground materials, vehicle cabin depth and soundscape.


### Âm thanh thiên nhiên
Trong **Bản đồ**, bật **Âm thanh thiên nhiên** để nghe gió và tiếng nước ở Bến Sương. Âm thanh mặc định tắt mỗi lần tải trang, không tải tệp âm thanh và ngừng xử lý khi chuyển sang tab khác.

Trong **Bản đồ → Thời tiết**, chọn **Sương thung lũng**: sương rõ nhất ở bờ hồ, nhẹ dần khi lên đèo. Chọn **Trời quang** để trở lại; thời tiết không làm thay đổi mặt đường hoặc điều khiển.
