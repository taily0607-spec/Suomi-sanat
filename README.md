# Học từ vựng Phần Lan – Việt

Ứng dụng web học từ vựng tiếng Phần Lan cho người Việt, trình độ A1–C2. Chạy hoàn toàn trên trình duyệt, không cần máy chủ trả phí, không dùng AI khi học.

Trạng thái: **v0.24.0**, đủ 15 chức năng, PWA + offline. **Hướng dẫn đưa lên điện thoại: xem `HUONG_DAN_CAI_DAT.md`.** Chi tiết kỹ thuật: `PROJECT_STATE.md`.

## Chạy thử trên máy tính
Trình duyệt chặn đọc dữ liệu khi mở trực tiếp `index.html`, nên cần một máy chủ web đơn giản.
Nếu máy có Python, mở terminal trong thư mục này và chạy:

```
python3 -m http.server 8000
```

Rồi mở http://localhost:8000 trong trình duyệt.

## Thêm từ vựng mới (không cần sửa mã)
1. Tạo tệp mới trong `data/packs/`, ví dụ `a1-basic.json`, theo mẫu `sample-30.json`.
2. Thêm tên tệp vào danh sách `packs` trong `data/index.json`.
3. Mỗi từ phải có `id` duy nhất, `fi`, `vi`, `level` (A1–C2). Từ lỗi sẽ được báo ở Cài đặt.

## Triển khai miễn phí lên GitHub Pages
1. Tạo tài khoản GitHub và một kho (repository) công khai mới.
2. Tải toàn bộ nội dung thư mục này lên kho (nút Add file > Upload files).
3. Vào Settings > Pages, chọn nhánh `main`, thư mục `/ (root)`, bấm Save.
4. Sau vài phút, ứng dụng chạy tại `https://<tên-tài-khoản>.github.io/<tên-kho>/`.

## Kiểm thử
```
node tests/test_data.mjs        # kiểm thử dữ liệu
node tests/test_logic.mjs       # kiểm thử tìm kiếm, bộ thẻ
node tests/test_core.mjs        # SRS, trắc nghiệm, nhập/xuất, sao lưu
python3 -I tests/test_ui.py      # giao diện giai đoạn 1 (cần Playwright)
python3 -I tests/test_ui2.py     # giao diện giai đoạn 2
python3 -I tests/test_ui3.py     # giai đoạn 3-7, gồm offline thật
python3 tools/release.py         # BẮT BUỘC chạy sau mỗi lần sửa mã/dữ liệu, trước khi triển khai
```
