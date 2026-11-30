# Reality View và công cụ kiểm tra chuyến xe

Mở `index.html` trong Chrome hoặc Edge. Để mang demo sang máy khác, từ gốc repository chạy:

```sh
python demo/package_offline.py RealMap-Reality-View.html
```

Tệp HTML chứa video mẫu và cảnh stereo. Có thể mở trực tiếp khi ngoại tuyến. Phần khảo sát 3D cần WebGL.

## Dùng dữ liệu của xe

1. Chuẩn bị clip H.264 đã giải mã, có Tesla SEI. Ingest gốc đọc sáu camera cho mỗi đoạn tại `DATA/clips/<clip>/<clip>-<camera>.mp4`. Camera gồm front, back, left_pillar, right_pillar, left_repeater và right_repeater.
2. Trong môi trường Python của pipeline với PyAV, OpenCV và NumPy, chạy `python pipeline/ingest/ingest.py DATA`. Bước này giải mã ảnh từng camera và ghi bảng t, pts, speed, heading, steer, lat, lon và tọa độ quỹ đạo vào `DATA/drive/cams/`. Dùng thư mục DATA riêng cho mỗi chuyến để bảng trung gian đúng bộ clip.
3. Trong **Kiểm tra chuyến xe của bạn**, chọn các MP4 gốc rồi chọn các JSON cùng chuyến. Trang ghép tên camera và tên clip, cho phép phát hoặc tua từng luồng. Có thể chọn một phần bộ tệp để kiểm tra. Dùng MP4 gốc để giữ trục PTS. Bảng đọc trong bộ nhớ của trình duyệt. Khi bảng JSON toàn hành trình lớn, thời gian tải và bộ nhớ tăng theo kích thước bảng.
4. Chọn camera hoặc đoạn phim. Thời gian hành trình lấy từ t đã căn chỉnh, còn khung video ghép theo PTS gần nhất. Khoảng trống lớn hơn dung sai sẽ hiện trạng thái thiếu mẫu. Quỹ đạo Đông–Bắc dùng ego_x, ego_y từ tích phân tốc độ và hướng. Mục này phục vụ kiểm tra các clip đã ingest. Muốn dựng cảnh cho chuyến mới, dùng [hướng dẫn pipeline và rig](../pipeline/run/README.md).

## Đọc số đo

Xem mục **Bảy công đoạn** trên giao diện để mở báo cáo gốc. Độ phân giải atlas tính bằng cm/texel, độ lệch điểm ảnh tính bằng pixel, thời lượng video và thời gian tính trên máy là các đại lượng riêng. Đám mây tương tác dùng mẫu stereo được dựng bằng `build_cloud.py`. Video Difix-ref phát lại ở góc camera đã dựng. Cả hai chưa cung cấp số đo độ trễ từ camera đến màn hình của Tesla.
