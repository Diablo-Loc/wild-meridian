# Wild Meridian · mốc đồ họa

## Nguồn tham khảo, không sao chép
- [Grand Teton](https://noahesbjerg.github.io/grand-teton/) và [repo của tác giả](https://github.com/noahesbjerg/grand-teton): điểm ngắm cảnh, đi quanh hồ, thời tiết và menu ảnh. Tác giả báo làm bằng GPT-6.3 Astra Ultra. License game không cho tự ý phân phối lại; chỉ tham khảo trải nghiệm.
- [Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra): Three.js, vật liệu, ánh sáng dội dựng trước, phản chiếu theo góc nhìn. Nắng cố định làm bake hữu dụng; không áp y nguyên cho ngày-đêm ngoài trời.
- [Void Explorer](https://developers.openai.com/blog/how-to-build-games-with-astra): chia địa hình thành ô, chuyển sinh địa hình sang worker khi cần, mốc tái hiện cố định và bộ đếm draw calls/triangles.
- [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html): gộp cây/đá dùng chung mesh, kết hợp LOD và culling theo ô sau khi đo.
- [Poly Haven](https://polyhaven.com/license): ưu tiên vật liệu và mesh CC0 cho bờ hồ; lưu URL, tên tác giả nếu có, license và đường dẫn từng tài nguyên. Không lấy artwork, nhạc hoặc địa hình chưa rõ quyền sử dụng.

## Khung hình chuẩn thử đầu tiên
Giữ map 4,6 × 4,6 km, chọn một đoạn ven hồ để tăng chất lượng trước khi tăng diện tích. Cố định vị trí và góc máy ở 4 mẫu: từ đường nhìn ngang mặt hồ lúc hoàng hôn, cận mép đường và đất/đá, dưới tán cây nhìn ra vùng sáng, đêm trong nhìn dải Ngân Hà. So sánh cùng vị trí trước/sau, ở 1080p nếu có trình duyệt GPU. Cảnh phải đứng được cả khi đi bộ sát vật thể, không chỉ khi chụp xa.

Ưu tiên làm vật liệu PBR riêng cho đá/đất/đường, chuyển vật liệu không lộ ô lặp, bóng tiếp xúc rõ, phản chiếu nước ổn theo góc camera và theo giờ. Kế đến phân tầng cây theo khoảng cách; đo draw calls, texture memory ước lượng và frame time trước khi đề xuất mở rộng. Không dùng Canvas fallback làm bằng chứng chất lượng 3D. Nếu nơi kiểm thử thiếu WebGL, báo giới hạn và giữ build nhẹ; không hứa FPS hay ngang AAA.

## Art pass: phản hồi của người chơi
Người chơi muốn trải nghiệm đi bộ kiểu Grand Teton nhưng chê cả hai bản hiện tại nhìn nhựa. Dùng Grand Teton để đối chiếu hướng đi, điểm dừng và nhịp khám phá, không lấy làm chuẩn đồ họa. Mục tiêu đầu: **đường ven hồ đủ thật khi nhìn từ tầm mắt và cúi sát đất**, không phải thêm màu và hiệu ứng phủ lên mô hình thô.

- [Electric Dreams Forest / Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/electric-dreams-environment-in-unreal-engine): tham khảo cách phân lớp cây lớn, tầng cây thấp, rêu và đá ven nước; không nhập asset dành riêng cho Unreal. Bố trí theo độ dốc, độ ẩm, vùng sáng, cụm cây và khoảng trống, không rải cùng mật độ.
- [Naughty Dog / SIGGRAPH](https://www.naughtydog.com/blog/naughty_dog_at_siggraph_2020): tham khảo sương theo chiều sâu và ưu tiên ngân sách hiệu năng. Gần camera phải rõ, núi xa tách lớp; tránh phủ một màu sương đều cả bản đồ.
- Tài nguyên ứng viên CC0: [Forest Ground 03](https://polyhaven.com/a/forrest_ground_03) cho thảm lá thông, [Ground 086](https://ambientcg.com/view?id=Ground086) cho đường đất đá, [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) cho đá/rêu. Lấy bản 1K/2K theo diện tích hiển thị, tải về kiểm giấy phép và ghi nguồn. Phân albedo sRGB và normal/roughness linear; đường, đất, đá không được cùng độ bóng.
- **Thứ tự triển khai:** (1) bỏ độ bóng đều và hoạ tiết ô lặp trên một đoạn đường; thay texture và thêm đá/rêu cận cảnh. (2) đổi tán cây hình nón ở gần thành nhiều thế cây có cành bất đối xứng; bổ sung cây thấp, cỏ, thân đổ và bóng tiếp xúc. (3) phản chiếu bờ đối diện trên nước, dùng gợn và Fresnel để tách vùng nước nông/sâu, Reflection pass giới hạn ở chế độ đẹp. (4) cập nhật lớp trời lúc hoàng hôn/đêm, thêm âm thanh và thời tiết sau khi cảnh căn bản đứng được.
- **Cổng chất lượng:** ảnh trước/sau phải từ camera trong game, tại cùng pose, hai giờ (ban ngày và hoàng hôn); kiểm riêng tầm mắt, mặt đất sát chân, đường phản chiếu và cảnh đêm. Không dùng ảnh concept hoặc Canvas dự phòng để chứng minh WebGL. Nếu cloud thiếu WebGL, chỉ báo phần đã kiểm chứng, không ghi hình "như thật" hay bịa FPS. Đo frame time và tải tài nguyên trước khi nâng kích thước map.

## Repeatable camera checks (environment branch)

Append one of these query strings to the game entry point:

| Query | What the frame exercises |
| --- | --- |
| `?view=drive` | downhill road, ridge parallax, tree spacing |
| `?view=roots` | eye-level bark, roots and gravel at the trail |
| `?view=shore` | shallow/deep water and far headwall in daylight |
| `?view=dusk` | same shore camera and ripple time, sunset lighting |
| `?view=stars` | sky at the northern pass, raised eye-level camera |

The pose holds camera and game clocks at fixed values and starts with HUD
hidden. H shows the HUD without leaving the pose. Camera, walking, travel,
vehicle or time input returns to ordinary play; reload to reset. Keep viewport,
DPR, quality setting, and commit visible in the QA record. Before recording
evidence, confirm the journal's renderer is Three.js (also
`#game[data-renderer="webgl"]`); Canvas is only a fallback-controls check.

Node verifies the five positions are dry and stable and that shore/dusk have
exactly the same camera and ripple time. Managed browser verified dusk at
17:27, H retains pose/time, and T returns to regular play at 23:00, in Canvas.
This does not pass the visual gate; no new production deployment.

## Offline geometry check, not a browser capture

When WebGL is unavailable, the accompanying scripts can render the actual
terrain and visible level-of-detail meshes from the same camera poses in
Blender. This is for silhouettes, intersections and composition only:
it uses a simple water material and separate lighting, not the game shaders,
wet-contact shading, character/vehicle, sky or hardware performance.

```sh
out=$(mktemp -d)
node tools/export-review.mjs shore "$out/shore.json"
blender -b -t 4 --python-exit-code 21 --python tools/render-review.py -- "$out/shore.json" "$out/shore.png"
```

Repeat with `roots` for the footpath. The two sampled exports contained
264,176 shore and 321,790 roots triangles, with view culling and active
forest tiers. These are offline counts, not browser draw calls or FPS.
First review: the shoreline boulder shapes read better, but the close
needles and tall grass still resolve into visible triangle ribbons.
The far headwall silhouette also reads as a series of smooth peaks;
add irregular scree and break up the headwall before broadening the map.

### Bến Sương: sky/terrain boundary
- `?view=bay-north`, `?view=bay-east`, `?view=bay-west` use the same position and fixed dawn light, at 017°, 113° and 264°. These are matching bearings, not pixel-exact reconstructions.
- The legacy 3D panorama used a wrapped longitude with an edge at 280.8°. Its edge pixels do not match; the edge is visible within the west pose. Its photographed mountains also competed with the modeled ridge. WebGL now uses directional clouds with no photo texture, letting modeled terrain define the horizon; lake and sky share that lighting source. The lightweight Canvas fallback retains its licensed panorama.
- This resolves an inconsistent background layer, not the foreground terrain, trees or vehicle. A gameplay or non-uniform frame test is not an art acceptance test.

### Far-shore foothills
The eastern woodland layer plants crowns on the rendered triangle surface,
with a gradual treeline and slope/water exclusions. The three distant
photographic crown cards transition to disjoint near and middle-detail trees
as the player approaches. A low-resolution canopy field modulates the
existing photo ground material; cliff strata remain separate. Compare
`?view=shore`, `?view=bay-east`, and `?view=bay-north` with the exact prior
release. `?view=east-foot` exercises the local tier. Keep the exposed cliff
walls and lake clear; avoid equating higher tree counts with visual quality.

### Mineral shore foreground
At the lookout, compare `?view=shore` and `?view=shore-detail` against the
prior release from the same camera. Reuse the licensed existing gravel photo
and normals, distinguish wet and dry sediment by rendered terrain elevation,
and add rounded, partially buried stones in clustered patches. Cap local
instances and transition them out with distance; leave the compacted walking
path, decking and paved lane intact. The bay/forest comparison and live
walking/driving gates remain independent. This is real WebGL terrain dressing,
not a new shoreline heightfield or an offline concept image.
