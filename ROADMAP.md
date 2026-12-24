# Đường Trời · tiêu chí phát hành

Một chuyến khám phá thiên nhiên 3D trong trình duyệt, không nhiệm vụ buộc làm, không cài game. Đồ họa ưu tiên cảnh có chiều sâu, ánh sáng có không khí, và chuyển động ổn định. Không gọi bản đầu là game AAA.

## Mốc
- **M1 · Chơi được:** một tuyến có điểm xuất phát, đường núi, rừng, hồ hoặc bờ nước và điểm ngắm sao. Đi bộ, lái xe, camera 1/3, phục hồi khi kẹt, tối thiểu một chuyển đổi ngày/đêm. Mở được từ URL riêng tư.
- **M2 · Cảnh quan:** làm rõ ba khu vực khác biệt trong một bản đồ liền mạch, có mốc nhìn thấy để khám phá. Bầu trời chuyển từ bình minh đến đêm và dải Ngân Hà đọc được. Cải thiện chất liệu cận cảnh, độ sâu và hiệu năng trước khi tăng diện tích.
- **M3 · Khoảnh khắc:** kết hợp âm thanh môi trường tùy chọn, ít nhất một thời tiết hoặc chuyển cảnh, góc chụp ảnh, điều khiển dễ học, nút lưu/tiếp tục nếu khả thi. Không cài thêm gì ở máy người chơi.
- **M4 · Chốt v1:** chạy kiểm thử từ link bản phát hành, gồm đi bộ, lái xe, camera, mốc ngắm cảnh, ngày/đêm, điều khiển chạm/nút dự phòng nếu có, và trạng thái thiếu WebGL. Ghi thiết bị và giới hạn kiểm thử, không tự hứa FPS hay ảnh chụp như thật. Phát hành riêng tư, giữ lịch sử Git. Chỉ đồng bộ sang GitHub đã được chủ dự án chỉ đích danh với quyền ghi xác nhận.

## Nguyên tắc lặp
Mỗi lượt sửa một mốc có thể kiểm tra. Thay đổi có lợi cho trải nghiệm hơn thay đổi cho đủ lượt. Không xuất bản khi có hồi quy nghiêm trọng. Tạm dừng khi đạt tiêu chí v1, người dùng dừng, hoặc có lỗi cần quyết định mà không còn việc độc lập. Dùng tài nguyên tự tạo hoặc có giấy phép và ghi nguồn. Không lưu token, dữ liệu cá nhân hay khóa API vào Git.

## Chuẩn hình ảnh trước khi thay link chơi
Dùng ba góc bình minh ở bờ Bến Sương (017°, 113°, 264°) để so bản cũ và mới trong WebGL cùng vị trí. Kiểm tra đường chân trời, mảng nền tối mất chi tiết, dáng vách núi, tán cây và xe nhìn gần. QA tự động phát hiện lỗi render/điều khiển; không thay cho việc xem cảnh. Hoãn mở rộng bản đồ và tính năng phụ đến khi tuyến từ đường xuống bờ hồ đạt. Chỉ phát hành lại sau khi thấy hình ảnh tiến bộ rõ ở góc kiểm tra; giữ link hiện tại nếu chưa đủ bằng chứng.

### Đèo Gió: near specimen evaluation
Use a bounded authored conifer mesh tier at existing close planting positions, with original instanced near/middle/far trees as the atomic fallback. Compare 311° at 06:26, close walking and the daylight pass scene; keep the same road, terrain and controls. Do not treat a change in silhouette or passed WebGL tests alone as proof that the forest is complete.
