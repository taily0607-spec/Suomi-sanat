# Hướng dẫn đưa ứng dụng lên điện thoại (miễn phí, không cần biết lập trình)

Ứng dụng là một trang web. Bạn đưa nó lên GitHub Pages (miễn phí) một lần, rồi cài lên điện thoại như một ứng dụng thường.
Sau lần mở đầu tiên có mạng, ứng dụng học được cả khi mất mạng.

## Phần 1. Đưa lên GitHub Pages (làm một lần, khoảng 10 phút)
1. Giải nén `finnish-vocab.zip` trên máy tính. Bạn sẽ có thư mục `finnish-vocab`.
2. Vào https://github.com, tạo tài khoản miễn phí (nếu chưa có).
3. Bấm dấu **+** ở góc phải trên, chọn **New repository**.
   - Đặt tên, ví dụ `suomi-sanat` (chỉ dùng chữ không dấu, số và dấu gạch ngang).
   - Chọn **Public**. Bấm **Create repository**.
4. Ở trang kho mới, bấm liên kết **uploading an existing file**.
5. Mở thư mục `finnish-vocab` đã giải nén, chọn **tất cả** tệp và thư mục bên trong (không chọn chính thư mục `finnish-vocab`), rồi kéo thả vào trang GitHub. Chờ tải xong, kéo xuống bấm **Commit changes**.
   - Kiểm tra: ở trang kho phải thấy ngay `index.html`, `sw.js`, `manifest.webmanifest` và các thư mục `js`, `css`, `data`, `icons`.
6. Vào **Settings** > **Pages** (cột bên trái). Ở mục **Branch**, chọn `main` và thư mục `/ (root)`, bấm **Save**.
7. Chờ 1–3 phút, tải lại trang Pages. Địa chỉ ứng dụng hiện ở đầu trang, dạng:
   `https://TEN-TAI-KHOAN.github.io/suomi-sanat/`

## Phần 2. Cài lên điện thoại
**Android (Chrome):** mở địa chỉ trên, chờ vài giây, mở menu ⋮ > **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**). Hoặc vào Cài đặt trong ứng dụng, bấm **Cài ứng dụng lên thiết bị**.

**iPhone/iPad (bắt buộc dùng Safari):** mở địa chỉ trên, bấm nút **Chia sẻ** (ô vuông có mũi tên lên) > **Thêm vào Màn hình chính** > **Thêm**.

**Máy tính (Chrome/Edge):** bấm biểu tượng cài đặt ở cuối thanh địa chỉ.

Cách kiểm tra offline: mở ứng dụng khi có mạng, vào **Cài đặt** và chờ dòng "✅ Đã tải đủ dữ liệu, dùng được khi không có mạng". Sau đó bật chế độ máy bay và mở lại ứng dụng.

## Phần 3. Thêm từ vựng (không cần sửa mã)
**Cách nhanh, trên điện thoại:** Cài đặt > **Nhập từ vựng (CSV/JSON)**, chọn tệp theo mẫu `mau-nhap-tu-vung.csv` (soạn bằng Excel/Google Sheets rồi lưu dạng CSV UTF-8). Từ nhập được lưu trên máy bạn, kèm trong tệp sao lưu.

Cột: `fi`, `vi`, `level` (A1–C2) bắt buộc; `pos`, `topic`, `example_fi`, `example_vi`, `id` tùy chọn. Chủ đề mới tự được tạo. Từ trùng ID bị bỏ qua.

**Cách lâu dài, cho bộ dữ liệu lớn (hàng chục nghìn từ), dùng chung mọi thiết bị:**
1. Soạn tệp JSON hoặc CSV, chuyển thành pack theo mẫu `data/packs/sample-30.json` (có thể dùng Cài đặt > Xuất JSON làm mẫu).
2. Trên GitHub, vào thư mục `data/packs`, bấm **Add file** > **Upload files**, tải tệp pack lên.
3. Mở `data/index.json`, bấm biểu tượng bút chì, thêm tên tệp vào danh sách `packs`, bấm Commit.
4. Điện thoại tự tải dữ liệu mới lần mở sau có mạng. Không cần sửa mã.

**Lưu ý khi cập nhật bản mới lên GitHub:** tải lại toàn bộ thư mục `data` và tệp `sw.js` (ZIP luôn có sẵn đủ). Tiến độ học của bạn nằm trên điện thoại nên không bị mất.

## Phần 4. Sao lưu tiến độ (quan trọng)
Tiến độ nằm trong bộ nhớ trình duyệt của điện thoại. Xóa dữ liệu trình duyệt, gỡ ứng dụng hoặc đổi máy sẽ mất. Hãy vào Cài đặt > **Tải bản sao lưu** định kỳ và cất tệp vào Google Drive hoặc email. Sang máy mới: **Khôi phục từ tệp sao lưu**.

## Phần 5. Khi bạn (hoặc nhờ ai đó) sửa mã
Sau mỗi lần sửa tệp trong `js`, `css`, `data`, `index.html`, phải chạy `python3 tools/release.py` trên máy tính trước khi tải lên GitHub, để điện thoại nhận bản mới. Nếu chỉ thêm pack từ vựng theo Phần 3 thì không cần.
Khi có bản mới, ứng dụng hiện thanh "Có bản cập nhật mới", bấm **Tải lại**.

## Xử lý sự cố
- **Trang trắng hoặc "Không tải được dữ liệu":** chưa tải đủ thư mục lên GitHub (thiếu `data` hoặc `js`). Kiểm tra lại Phần 1, bước 5.
- **Không thấy nút cài đặt trên iPhone:** phải dùng Safari, không dùng Chrome.
- **Không phát âm:** vào Cài đặt xem thiết bị có giọng tiếng Phần Lan không. Android: cài giọng "Suomi" trong cài đặt Chuyển văn bản thành giọng nói của Google. iPhone: Cài đặt > Trợ năng > Nội dung được đọc > Giọng nói > Tiếng Phần Lan.
- **Không thấy bản mới:** đóng hẳn ứng dụng, mở lại khi có mạng.
