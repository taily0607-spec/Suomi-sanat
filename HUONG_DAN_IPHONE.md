# Cài ứng dụng lên iPhone (miễn phí, 0 euro)

Ứng dụng là trang web có thể cài lên màn hình chính. Không cần App Store, không cần tài khoản Apple Developer.

## Phần A. Đưa ứng dụng lên mạng (làm một lần, trên máy tính)
1. Vào https://github.com và tạo tài khoản miễn phí.
2. Bấm dấu **+** ở góc trên bên phải, chọn **New repository**. Đặt tên, ví dụ `suomi-sanat`, chọn **Public**, bấm **Create repository**.
3. Giải nén tệp `finnish-vocab.zip` trên máy tính.
4. Trong kho mới, bấm **uploading an existing file**. Kéo thả **toàn bộ nội dung bên trong thư mục `finnish-vocab`** (các thư mục `css`, `js`, `data`, `icons`, `tools`... và các tệp `index.html`, `sw.js`, `manifest.webmanifest`...) vào trang. Chờ tải xong, bấm **Commit changes**.
   - `index.html` phải nằm ngay ở ngoài cùng của kho, không nằm trong thư mục con.
5. Vào **Settings** > **Pages**. Ở mục **Branch** chọn `main` và thư mục `/ (root)`, bấm **Save**.
6. Chờ 2–5 phút. Địa chỉ ứng dụng sẽ hiện ở đầu trang Pages: `https://<tên-tài-khoản>.github.io/suomi-sanat/`.

## Phần B. Cài lên iPhone
1. Mở địa chỉ trên bằng **Safari**. Không dùng Chrome hay Zalo, vì chỉ Safari có tính năng cài đặt này.
2. Chờ ứng dụng tải xong (lần đầu cần có mạng).
3. Bấm nút **Chia sẻ** (ô vuông có mũi tên hướng lên, ở thanh dưới).
4. Cuộn xuống, chọn **Thêm vào Màn hình chính**.
5. Bấm **Thêm** ở góc trên bên phải.

Biểu tượng ứng dụng sẽ hiện trên màn hình chính. Mở từ đó là toàn màn hình, như một app.

## Kiểm tra chạy khi không có mạng
1. Mở ứng dụng từ biểu tượng, đợi vài giây cho tải xong.
2. Bật chế độ máy bay, mở lại ứng dụng. Nếu vẫn học được thì đã ổn.

## Phát âm tiếng Phần Lan
Vào **Cài đặt iPhone** > **Trợ năng** > **Nội dung được đọc** > **Giọng nói** > **Tiếng Phần Lan** và tải một giọng. Nếu không có giọng, nút 🔊 sẽ không hoạt động.

## Lưu ý quan trọng
- **Tiến độ học lưu ngay trên iPhone.** Nếu bạn xóa dữ liệu Safari hoặc gỡ biểu tượng, tiến độ có thể mất. Hãy vào **Cài đặt** trong ứng dụng, bấm **Sao lưu** và cất tệp (iCloud Drive hoặc email) thỉnh thoảng.
- Nếu iPhone lâu không mở ứng dụng (khoảng vài tuần), iOS có thể dọn dữ liệu. Sao lưu giúp khôi phục.
- Khi có phiên bản mới: tải các tệp mới lên GitHub (ghi đè), rồi mở ứng dụng hai lần, lần đầu tải bản mới, lần sau mới dùng bản mới.

## Nếu gặp lỗi
- **Không thấy "Thêm vào Màn hình chính":** bạn chưa mở bằng Safari.
- **Trang trắng hoặc 404:** `index.html` không nằm ở ngoài cùng của kho, hoặc chưa chờ đủ vài phút sau khi bật Pages.
- **Không có từ vựng:** xem lại việc đã tải đủ thư mục `data` chưa.
