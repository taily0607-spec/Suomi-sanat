# PROJECT_STATE.md — Ứng dụng học từ vựng Phần Lan – Việt

## BẮT ĐẦU NHANH (chat mới chỉ cần đọc mục này, đọc thêm bên dưới khi cần)
- Kho: github.com/taily0607-spec/Suomi-sanat (add_repo + clone --depth 1, push lên main). Web: taily0607-spec.github.io/Suomi-sanat. HTML/CSS/JS thuần, không build.
- Người dùng: nói tiếng Việt, không biết lập trình, muốn Claude tự làm không hỏi lại, tiết kiệm hạn mức (làm lô nhỏ ~300–400 mục mỗi lượt).
- QUY TẮC: mọi phát triển phải đủ tất cả ngôn ngữ (vi, ru, et, ar, uk, en) — xem mục "QUY TẮC ĐA NGÔN NGỮ". Giữ nguyên ID từ, chỉ THÊM vào cuối tệp wordlists.
- Mỗi lần sửa: `python3 tools/release.py` rồi `npm test` (+ `npm run test:ui` khi đổi giao diện); sau đó sửa PROJECT_STATE.md, commit, push. Không commit tests/*.png đổi do kiểm thử.
- Việc tiếp theo (theo thứ tự): (1) TỪ VỰNG: kho 4691 từ, mục tiêu 6000; còn ~1300 từ (tệp kế tiếp: 23-…, tiền tố ID chưa dùng; tệp 22 đã dùng mz; lưu ý ~65% từ soạn mới bị trùng, nên chọn từ ít phổ biến hơn: danh từ ghép chuyên đề, động từ + cách hiếm, từ B2–C1) (ưu tiên B1–B2 cho YKI: danh từ ghép, động từ + cách, cụm từ, thành ngữ). Quy trình: soạn danh sách tiếng Phần Lan thuần → lọc trùng với data/packs (từ đã có ~75%) → gán nghĩa `fi|vi|loại|cấp` rồi THÊM vào cuối tools/wordlists/21-mo-rong-yki-1.txt (hoặc tệp 22-…) → `python3 tools/build_packs.py`; từ mới xếp từ A2 trở lên (A1 bắt buộc có nghĩa 5 ngôn ngữ); (2) nghĩa 5 ngôn ngữ cho từ A2+ (A2 đã đủ nghĩa 5 ngôn ngữ sau v0.45; tiếp theo B1 còn ~1091: rồi B1 1091…): `python3 tools/add_word_meanings.py --missing A2 300` → soạn `fi|en|ru|et|ar|uk` → `python3 tools/add_word_meanings.py tệp.txt`; (3) luyện YKI: dịch nội dung đề/bài (data/exam.json, chỉ có tóm tắt tiếng Việt), thêm bài C2 và chủ đề; (4) dịch tên chủ đề (data/topics.json), data/grammar.json, tracks; (5) câu ví dụ: B1 còn ~630 từ, B2 còn ~492, C1 642, C2 206 (data/examples.json, khóa là từ tiếng Phần Lan; lọc từ chưa có câu rồi thêm; B2 lô 1–2 (600 câu) đã xong 2026-12-12); (6) chọn giấy phép LICENSE cho kho (người dùng quyết định); nội dung toàn bộ do AI soạn, chưa người bản ngữ duyệt. ĐÃ XONG: ngữ pháp Suomen mestari 31 chủ điểm đủ 3 quyển (v0.37); luyện YKI: 10 đề mô phỏng A2–C1, bấm giờ, trang hướng dẫn #/yki (v0.38), ngân hàng 64 bài nghe/nói/đọc/viết theo chủ đề (v0.39); 630 từ mới (v0.40); 67 từ mới (cụm động từ + cách, thành ngữ, từ ghép đời sống/việc làm) đủ 6 ngôn ngữ (v0.41).
- Phiên bản hiện tại: xem dòng "Cập nhật" ngay bên dưới.

Cập nhật: 2026-12-12 · Phiên bản **0.49.0** · Giai đoạn 1–9 đã hoàn thành ở mức mã nguồn; còn việc cần người dùng làm (xem cuối).

## Công nghệ
HTML + CSS + JavaScript thuần (ES modules), không thư viện, không bước build. Hash-router (chạy được trên GitHub Pages). IndexedDB cho tiến độ. Service worker + manifest cho PWA/offline. Chi phí 0 EUR.

## Cấu trúc tệp
```
index.html, manifest.webmanifest, sw.js, icons/        PWA (sw.js: khối GENERATED do tools/release.py ghi)
css/styles.css                                         Giao diện sáng/tối
js/app.js        Khởi động, tuyến, xử lý sự kiện, nhập/xuất tệp
js/router.js     Hash-router
js/data.js       Tải/kiểm tra từ vựng, applyUserWords (gộp từ người dùng nhập)
js/db.js         IndexedDB + dự phòng bộ nhớ tạm
js/store.js      Tiến độ SRS, yêu thích, thống kê ngày, cài đặt, từ nhập, sao lưu/khôi phục (gộp)
js/srs.js        Thuật toán ôn tập ngắt quãng (SM-2 rút gọn), hàng đợi, thống kê, chuỗi ngày
js/flashcard.js  Flashcard 2 chiều, chấm mức nhớ, chế độ Ôn tập SRS
js/practice.js   Trắc nghiệm, nhập từ, tự ôn lại từ sai
js/search.js     Tìm kiếm bỏ dấu
js/grammar.js    Ngữ pháp theo Suomen mestari: tải data/mestari.json, tuyến #/mestari (và #/grammar là bí danh), tiến độ "đã học" (meta grammarDone)
js/skills.js     Luyện nghe/nói/đọc/viết + đề thi YKI mô phỏng (tuyến #/skills, #/listen, #/speak, #/read, #/write, #/exam)
js/speech.js     Phát âm fi-FI
js/io.js         Nhập/xuất CSV/JSON
js/pwa.js        Đăng ký SW, nút cài đặt, báo offline/cập nhật
js/views.js, ui.js, theme.js                           Màn hình, tiện ích HTML, giao diện sáng/tối
data/index.json, topics.json, packs/*.json             Dữ liệu: sample-30 (30 từ mẫu, dùng cho kiểm thử) + yki-trung-cap (261 từ). Thêm pack = khai báo trong index.json
tools/wordlists/*.txt (NGUỒN từ vựng) + tools/build_packs.py (tạo data/packs/*.json, topics.json, index.json), make_icons.py, release.py                  Tạo biểu tượng; cập nhật sw.js (CHẠY MỖI LẦN SỬA MÃ/DỮ LIỆU)
tests/                                                 Xem mục Kiểm thử
HUONG_DAN_CAI_DAT.md, README.md, mau-nhap-tu-vung.csv  Tài liệu và tệp mẫu
```

## Tuyến (hash)
`#/` · `#/study` · `#/study|quiz|typing/<scope>/<dir>` (scope: `all`, `fav`, `level-A1`, `topic-<id>`; dir: `fi-vi`, `vi-fi`, `mix`) · `#/placement` (kiểm tra trình độ) · `#/courses` (khoá học) · `#/grammar` · `#/grammar/<cấp A0–C2>` (ngữ pháp) · `#/review` · `#/search` · `#/levels` · `#/level/A1` · `#/topics` · `#/topic/<id>` · `#/favorites` · `#/stats` · `#/settings`

## Chức năng (15/15 theo đề bài) và trạng thái
1 Học theo cấp A1–C2 ✅ · 2 Theo chủ đề ✅ · 3 Flashcard 2 chiều ✅ · 4 Phát âm ✅ (kiểm thử bằng giả lập) · 5 Trắc nghiệm ✅ · 6 Nhập từ (chấp nhận thiếu dấu ä/ö, nhiều nghĩa) ✅ · 7 SRS ✅ · 8 Tự ôn lại từ sai (đưa lại cuối phiên + hẹn 10 phút) ✅ · 9 Yêu thích ✅ · 10 Tìm kiếm ✅ · 11 Thống kê ✅ · 12 Nhập/xuất từ vựng CSV/JSON ✅ · 13 Sao lưu/khôi phục (gộp, không xóa) ✅ · 14 Sáng/tối ✅ · 15 Cài lên màn hình + offline ✅ (đã kiểm thử offline thật trên Chromium).


## Từ vựng: 3663 từ, 53 chủ đề (xem các tệp tools/wordlists/*.txt)
Mục tiêu người dùng: **6000 từ**, làm dần theo lô ~400–500 từ mỗi lượt "Tiếp tục" (không thể làm một lượt vì hạn mức Claude Free và chất lượng dịch). Còn thiếu khoảng 2481 từ. Tệp lô kế tiếp: 15. Phân bố cấp độ hiện tại: A1 352, A2 603, B1 1031, B2 784, C1 543, C2 206. Ưu tiên B2, C1, C2 (mỗi cấp cần ~1000+), bổ sung B1 nếu còn thiếu.
Quy trình thêm một lô: tạo tệp mới `tools/wordlists/NN-ten.txt` (định dạng ở đầu tools/build_packs.py: @pack, @prefix, @desc, @topic, #chủ_đề, dòng `fi|vi|loại|cấp`), rồi chạy `python3 tools/build_packs.py && python3 tools/release.py && npm test`. Script tự bỏ từ trùng, tạo ID, đăng ký pack/chủ đề.
**Quy tắc sống còn:** ID sinh theo thứ tự dòng trong tệp; chỉ được THÊM vào cuối tệp, không xóa/chèn/đổi thứ tự (làm lệch tiến độ học đã lưu). Sửa nghĩa trong dòng thì an toàn.
Nội dung đã có: `yki-trung-cap` (tình huống đời sống kiểu YKI mức trung cấp; KHÔNG phải danh sách chính thức vì Opetushallitus không công bố) và `co-ban-1` (số đếm, màu sắc, cơ thể, quần áo, động vật, ăn uống, nhà cửa, thiên nhiên, địa điểm, gia đình, chào hỏi, từ chức năng, 100+ động từ và tính từ, giao tiếp/công nghệ). Chưa có câu ví dụ. Do AI soạn, chưa người bản ngữ rà soát. Phân bố cấp độ lệch về A1–B1; cần thêm nhiều B2–C2.
Lô 3 (`b1-1`): truyền thông, môi trường, kinh tế, pháp luật/chính trị, xã hội, từ trừu tượng, động từ B1, tính từ B1, từ nối. Lô 4 (`b1-2`): văn hóa Phần Lan, dịch vụ và nhà ở, quan hệ, công sở, khoa học/công nghệ. Lô 2 (`co-ban-2`): sinh hoạt, cảm xúc, thể thao, nghề nghiệp, du lịch, mua sắm/tiền, giao thông, lịch và ngày lễ Phần Lan, sức khỏe, học tập, công việc. Gợi ý lô sau: lô 3–5 (B1: đời sống, xã hội, truyền thông, môi trường, nhà ở, quan hệ), lô 6–9 (B2), lô 10–13 (C1–C2: từ trừu tượng, báo chí, luật, kinh tế, khoa học). Nên đưa cho lô mới ~450 từ, ưu tiên từ B1–C2 vì A1–A2 đã khá đầy; có thể thêm cột ví dụ khi cần. Kiểm thử: `node tests/test_yki.mjs` (kiểm tra mọi từ ngoài bộ mẫu).
Các bài kiểm thử cũ dùng bộ 30 từ mẫu qua tests/fixture.mjs (Node) và máy chủ thử nghiệm giả lập index.json (Playwright).

## Kiểm thử (tất cả đạt ngày 2026-12-04)
```
node tests/test_data.mjs && node tests/test_logic.mjs && node tests/test_core.mjs   # logic: 27 nhóm
python3 -I tests/test_ui.py     # 18/18   giao diện cơ bản
python3 -I tests/test_ui2.py    # 35/35   flashcard, tìm kiếm, phát âm (giả lập)
python3 -I tests/test_ui3.py    # 49/49   SRS, trắc nghiệm, nhập từ, yêu thích, thống kê, nhập/xuất, sao lưu, IndexedDB, offline thật
python3 tools/release.py --check
```
Lỗi thật đã tìm thấy và sửa nhờ kiểm thử: (1) service worker không được đăng ký vì `initPwa` chạy sau sự kiện `load`; (2) báo lỗi nhập CSV nói "thiếu id" thay vì "cấp độ không hợp lệ".

## Kiểm tra trình độ (v0.19)
js/placement.js: 36 câu (6/cấp, từ chưa học), cấp đạt = ≥60% và liên tiếp từ A1; gợi ý cấp bắt đầu + số buổi học; nút "loại từ đã biết" (store.markKnown: thẻ interval 30 ngày, cờ known:1, không ghi đè từ đã học) và hoàn tác ở Cài đặt (store.unmarkKnown). Kiểm thử: tests/test_placement.mjs, tests/test_ui4.py.

## Khoá học & phiên 10 phút (v0.24)
js/courses.js. Kết quả kiểm tra → tạo khoá (lưu trong meta 'courses'/'activeCourse', đi theo sao lưu): cấp bắt đầu, targetIds (từ chưa học của cấp đó), điểm từng cấp, mốc tiến độ lúc tạo, số từ mới/phiên (5/8/12) và số phiên/ngày. Phiên 10 phút = ôn từ đến hạn (tối đa 30, 12 giây/lượt) + từ mới (45 giây/từ), tự giảm từ mới khi dồn bài ôn. Làm lại kiểm tra = thêm khoá mới; xóa khoá không mất tiến độ từ (SRS dùng chung). Trang chủ và #/review dùng khoá đang chọn; không có khoá thì dùng cài đặt cũ. Kiểm thử: tests/test_courses.mjs, tests/test_ui4.py. Tự đọc cả giọng fi-FI và vi-VN (speech.js speakSeq).

## Ngữ pháp A0–C2 (v0.25)
data/grammar.json: 7 cấp, 31 chủ điểm (giải thích tiếng Việt, bảng chia dạng, ví dụ Suomi–Việt, từ vựng liên quan, 1 câu kiểm tra nhanh). Mở từ Trang chủ hoặc trang Cấp độ. Tiến độ lưu trong cài đặt (meta `grammarDone`), đi theo sao lưu. Thêm chủ điểm = sửa data/grammar.json (ID duy nhất, không đổi ID cũ) rồi chạy `python3 tools/release.py && npm test`. Nội dung do AI soạn, chưa người bản ngữ rà soát. Từ vựng liên quan chưa nằm trong bộ thẻ SRS. Kiểm thử: tests/test_grammar.mjs, tests/test_ui5.py.

## Luyện kỹ năng, đề YKI, hình minh họa (v0.26)
data/exam.json: 3 đề (A2, B1, B2), mỗi đề có 2 bài đọc, 2 bài nghe, 2 đề nói, 1 đề viết, kèm bài mẫu và bảng tự đánh giá. Phần nghe dùng giọng đọc của thiết bị (cần giọng fi-FI); ghi âm dùng MediaRecorder, bản ghi chỉ giữ trong bộ nhớ trang. Đọc/nghe tự chấm, nói/viết tự đánh giá; kết quả đề lưu trong meta `examResults`. Đáp án trong dữ liệu có thể luôn ở vị trí đầu: mã tự xáo thứ tự khi hiển thị. Thêm đề = sửa data/exam.json (ID duy nhất) rồi `python3 tools/release.py && npm test`. Đề do AI soạn, chưa người bản ngữ rà soát, không phải đề YKI chính thức.
Hình minh họa: data/emoji.json (từ Phần Lan → emoji, ~326 từ) do `python3 tools/build_emoji.py` tạo; gắn lúc tải dữ liệu nên không đổi ID/tiến độ. Từ nhiều nghĩa nằm trong BLOCK của script.
Từ vựng: thêm lô 15 (bo-sung-1, 79 từ) và 16 (cum-tu-1, 65 từ: cụm từ, thành ngữ, xã hội) → 3663 từ. Ngữ pháp: thêm 6 chủ điểm (37 chủ điểm).
Đánh giá phương pháp: docs/DANH_GIA_PHUONG_PHAP.md. Kiểm thử mới: tests/test_exam.mjs, tests/test_ui6.py.

## Hoàn thiện sư phạm (v0.27)
Từ vựng: thêm lô 17 (nen-tang-1) và 18 (mo-rong-b) → 3875 từ; hạ cấp 222 từ cơ bản bị xếp cấp quá cao (sửa tại chỗ, ID không đổi). Phân bố: A1 511, A2 719, B1 1059, B2 831, C1 550, C2 205 (tích lũy A1 511, A2 1230, B1 2289, B2 3120, C1 3670). Còn thiếu khoảng 2125 từ so với mục tiêu 6000, chủ yếu B1–C1.
Ngữ pháp: 39 chủ điểm (thêm a0-0 "Tiếng Phần Lan khác tiếng Việt thế nào?" và a0-5 "Bản đồ các cách"). Mỗi chủ điểm có `tip` (mẹo cho người Việt), `mistakes` (lỗi thường gặp), `more` (≥2 câu kiểm tra thêm); đáp án được xáo khi hiển thị.
Câu ví dụ: data/examples.json (125 từ A1–B1, từ→{fi,vi}), gắn lúc tải trong buildCtx; từ đã có ví dụ riêng trong pack thì giữ nguyên.

## Bổ sung từ vựng (v0.27.1)
Thêm lô 19 (bo-sung-b, 41 từ) và 20 (chuyen-de-2, 78 từ) → 3994 từ. Nhận xét: từ phổ biến đã gần hết, các lô mới trùng khoảng 60–80% (script lọc trùng trước khi ghi). Muốn lên 6000 cần nguồn từ vựng bên ngoài hoặc người rà soát, không thể chỉ viết thêm theo trí nhớ. Câu ví dụ: data/examples.json hiện 174 từ.

## 4 khoá luyện & test 3 phút (v0.28)
js/tracks.js + data/tracks.json (9 bài đọc, 9 bài nghe ngắn; gộp thêm bài đọc/nghe của exam.json và 118 câu ngữ pháp từ grammar.json; từ vựng sinh từ bộ từ). Route #/practice (hub), #/practice/:track, #/practice/:track/learn|quick (track = vocab|grammar|reading|listening). Học bài: ~8 câu ngữ pháp hoặc 2–3 bài đọc/nghe, có giải thích/bản dịch; Test 3 phút: đếm ngược 180 giây, tự chuyển câu, lưu 10 kết quả gần nhất. Tiến độ trong meta `tracks` (start/ok/bad/quick), đi theo sao lưu. Đáp án tự xáo khi hiển thị. Kiểm thử: tests/test_tracks.mjs, tests/test_ui7.py. Khoá từ vựng vẫn dùng #/courses và #/review (10 phút).

## Radio từ vựng (v0.29)
js/radio.js, route #/radio. Vòng lặp: giọng fi-FI đọc từ → chờ 2/3/5/8 giây để đoán → giọng vi-VN đọc nghĩa → nghỉ 1 giây → từ ngẫu nhiên kế tiếp (tránh lặp ~nửa tập từ gần nhất). Chọn cấp (từ A1 đến cấp đó hoặc riêng cấp) và thời gian đoán; cài đặt lưu trong meta `radio`. Dùng speakAsync/stopSpeaking trong speech.js, Wake Lock giữ màn hình sáng. Hạn chế: nhiều điện thoại dừng giọng đọc khi khoá màn hình (Web Speech API); chưa thử trên thiết bị thật. Kiểm thử: tests/test_radio.mjs, tests/test_ui8.py (giọng đọc giả lập).

## Sửa giọng đọc & nghĩa mơ hồ (v0.29.1)
speech.js: chọn giọng tốt nhất theo voiceScore (ưu tiên neural/online/Google/Microsoft/Apple, tránh espeak), tốc độ theo ngôn ngữ (setSpeechRates). Radio có chọn tốc độ (mặc định Chậm: fi 0.7, vi 0.65) và đọc nghĩa Việt một từ kèm loại từ (radioGloss, vd "ăn, động từ"). Làm rõ nghĩa 177 dòng từ một chữ dễ nhầm trong tools/wordlists (vd jää → "băng, nước đóng thành đá"); ID không đổi. Giọng vẫn là giọng của thiết bị: muốn tự nhiên hơn cần tải giọng tốt (hướng dẫn trong trang Radio) hoặc dùng file âm thanh thu sẵn.

## Đa ngôn ngữ cho người quốc tế (v0.30)
Chọn 5 ngôn ngữ ngoài tiếng Việt theo số người nói tiếng mẹ đẻ ở Phần Lan (Tilastokeskus, cuối 2024): Nga 102k, Estonia 50k, Ả Rập 44k, Ukraina 39k (cuối 2025 ~46,7k), Anh 37k. Chưa làm: Somali 27k, Ba Tư 22k, Trung 19k, Albania 19k, Kurd 18k.
js/i18n.js + data/i18n/{ru,et,ar,uk,en}.json (khoá `ui`: cụm Việt → bản dịch; khoá `words`: từ Phần Lan viết thường → nghĩa). Giao diện viết bằng tiếng Việt và được dịch lúc chạy bằng từ điển cụm (cụm dài thay trước, MutationObserver) nên phần chưa có trong từ điển vẫn là tiếng Việt. Ngôn ngữ lưu ở localStorage `lang`, đổi ở ô chọn trên thanh đầu trang (tải lại trang). Ả Rập đặt dir=rtl. Từ chưa có bản dịch bị ẩn khi học bằng ngôn ngữ đó (hiện mới có A1: 511 từ); câu ví dụ tiếng Việt bị ẩn. Giọng đọc nghĩa dùng mã ngôn ngữ đích (speech.js currentTts).
Còn tiếng Việt khi chọn ngôn ngữ khác: ngữ pháp, kỹ năng/đề YKI, khoá học, kiểm tra trình độ, bài luyện 3 phút (phần chữ do mã tạo), bản dịch chủ đề (topics), A2 trở lên chưa có nghĩa. Bản dịch do AI soạn, chưa người bản ngữ rà soát. Kiểm thử: tests/test_i18n.mjs, tests/test_ui9.py.

## Bổ sung câu ví dụ A1 (v0.30.1)
Rà soát như giáo viên: cấu trúc dữ liệu sạch (0 từ trùng, 0 thiếu nghĩa), nhưng câu ví dụ rất thiếu (trước đó A1 106/511, A2 28/723, B1 42/1091, B2 6/881, C1 5/582, C2 5/206). Đã thêm 405 câu cho toàn bộ A1 còn thiếu → data/examples.json 579 câu (A1 đủ 511/511). Việc tiếp theo ưu tiên: câu ví dụ cho A2 (còn ~695 từ), rồi B1. Kiểm thử mới: tests/test_examples.mjs (khóa phải khớp một từ trong kho, đủ fi/vi). Câu do AI soạn, cần người bản ngữ rà soát.

## Câu ví dụ A2 (v0.30.2)
Thêm 695 câu cho toàn bộ A2 → data/examples.json 1273 câu (A1 và A2 đủ 100%). Còn thiếu: B1 ~1050 từ, B2 ~875, C1 ~577, C2 ~201. Việc tiếp theo: B1.

## Câu ví dụ B1 (v0.30.3)
Thêm 376 câu cho từ B1 trong lô b1-1 (266) và b1-2 (110) → data/examples.json 1649 câu. Còn thiếu B1 khoảng 673 từ nằm ở các pack khác (co-ban-2 152, c2-2 73, chuyen-de 61, c2-1 52, yki-trung-cap 51, b2-1 48, bo-sung-1 37, dong-tinh-tu 36, co-ban-1 35 và các pack nhỏ), rồi B2, C1, C2. Cách lấy danh sách từ thiếu: duyệt data/packs/*.json, từ có level B1 mà khóa chữ thường chưa có trong examples.json. Việc tiếp theo: nốt B1 còn lại, rồi B2.

## Câu ví dụ B1 đợt 2 (v0.30.4)
Thêm 338 câu cho từ B1 ở co-ban-2, c2-2, chuyen-de, c2-1 → data/examples.json 1987 câu. Còn thiếu: B1 335 từ (yki-trung-cap, b2-1, bo-sung-1, dong-tinh-tu, co-ban-1, mo-rong-b, cum-tu-1, bo-sung-c, lien-tu, c1-1, bo-sung-b, c1-c2-4, nen-tang-1), B2 875, C1 577, C2 201. Việc tiếp theo: nốt B1 335 từ, rồi B2.

## Chuẩn hoá đa ngôn ngữ, phần 1 (v0.30.5)
Thêm 26 cụm giao diện học (thẻ ghi nhớ, trắc nghiệm, tìm kiếm, yêu thích, thông báo) vào 5 tệp data/i18n/*.json → 150 cụm mỗi ngôn ngữ. Định dạng tệp i18n: json.dump(..., indent=0) (mỗi khóa một dòng, không thụt lề) để diff gọn. Kiểm kê còn thiếu (~180 cụm trong mã): js/skills.js ~75, views.js ~33 (hướng dẫn cài đặt, cài đặt, sao lưu), placement.js ~19, app.js ~18, tracks.js ~17, grammar.js ~14, practice.js, courses.js. Chưa dịch: nghĩa từ A2 trở lên (719+), tên chủ đề, ngữ pháp. Việc tiếp theo: dịch cụm trong views.js (cài đặt, sao lưu), rồi placement/courses/tracks; sau đó nghĩa từ A2. Nhãn hướng thẻ "Tiếng Việt" ở flashcard.js chưa theo ngôn ngữ đích.

## QUY TẮC ĐA NGÔN NGỮ (bắt buộc từ v0.30.6)
Người dùng yêu cầu: mọi phát triển về sau phải làm cho TẤT CẢ phiên bản ngôn ngữ (vi, ru, et, ar, uk, en), không chỉ tiếng Việt. Cụ thể: (1) chuỗi giao diện mới viết bằng tiếng Việt → thêm cụm tương ứng vào data/i18n/{ru,et,ar,uk,en}.json (khóa ui, định dạng json.dump indent=0); (2) từ vựng mới → thêm nghĩa vào khóa words của cả 5 tệp (hiện mới phủ A1); (3) nội dung mới (ngữ pháp, bài luyện, đề) phải có bản dịch hoặc ghi rõ phần chưa dịch; (4) `node tests/test_i18n_coverage.mjs` sẽ thất bại nếu có chuỗi Việt mới chưa dịch; tests/i18n_baseline.json là danh sách cũ chưa dịch (chỉ được giảm; sau khi dịch thêm chạy `node tests/test_i18n_coverage.mjs --update`).

## Chuẩn hoá đa ngôn ngữ, phần 2 (v0.30.6)
Thêm 21 cụm (cài đặt, sao lưu, thống kê, radio, trắc nghiệm) → 171 cụm mỗi ngôn ngữ; thêm bài test_i18n_coverage. Việc tiếp theo: dịch các cụm còn trong tests/i18n_baseline.json (skills.js, placement.js, tracks.js, grammar.js, courses.js…), rồi nghĩa từ A2 trở lên, tên chủ đề, ngữ pháp.

## Chuẩn hoá đa ngôn ngữ, phần 3 (v0.30.7)
Dịch toàn bộ cụm trong tests/i18n_baseline.json sang 5 ngôn ngữ (155 cụm mới → 326 cụm ui mỗi ngôn ngữ): kỹ năng nghe/nói/đọc/viết, đề YKI, kiểm tra trình độ, khoá học, thông báo lỗi, hướng dẫn cài lên màn hình chính, tên cấp độ (Mới bắt đầu…Thành thạo), Bật/Tắt, Sáng/Tối. Khóa "Tiếng Việt" được dịch thành TÊN NGÔN NGỮ ĐÍCH (nhãn mặt thẻ nghĩa và nội dung hướng dẫn giọng đọc) vì nghĩa đã chuyển sang ngôn ngữ người học; ô chọn ngôn ngữ có data-no-i18n nên không bị ảnh hưởng. Thêm vài khóa đoạn văn bản (Bạn nên bắt đầu từ đầu, cấp / chủ điểm đã học / Cài đặt ứng dụng / Từ cần ôn lại) vì câu gốc bị thẻ HTML hoặc ${…} cắt ra. Baseline còn 4 mục chỉ là chú thích mã nguồn (logic thuần, thẻ tiến độ, ngôn ngữ của người học, đơn vị) — bỏ qua có chủ đích. Lưu ý: test_i18n_coverage bỏ qua chuỗi có `${` hoặc chứa khóa ngắn đã có ("Học", "Tìm", "còn"…) nên chưa bắt hết chuỗi chưa dịch; nên siết kiểm tra này khi làm mục (2). Mẹo cho người Việt trong ngữ pháp vẫn là tiếng Việt (nhãn đã dịch "Tips for Vietnamese speakers"). Bản dịch do AI soạn, chưa người bản ngữ rà soát (đặc biệt et, ar, uk).

## Học tổng hợp (v0.31.0)
Chế độ mới `#/mixed/<scope>/<dir>` (nút "🎲 Học tổng hợp" ở đầu trang Học, và lựa chọn thứ 4 "Tổng hợp" trong phần tự chọn bài): trộn ngẫu nhiên 4 dạng bài trong một lượt — thẻ ghi nhớ (lật rồi chấm Nhớ/Chưa nhớ), trắc nghiệm, nhập nghĩa/từ, nghe chép (máy đọc từ Phần Lan, gõ lại). Code ở js/practice.js: mode "mixed", mỗi mục có `kind` (flash|quiz|typing|listen); assignKinds chia theo khối xáo trộn nên đủ đều các dạng và không lặp liền nhau; mixKinds bỏ trắc nghiệm nếu <2 từ và bỏ nghe chép nếu thiết bị không có giọng đọc; từ sai được đưa lại cuối phiên bằng DẠNG BÀI KHÁC. Dùng chung SRS, độ dài lượt (cài đặt quizLength), phạm vi và chiều học như trắc nghiệm/nhập từ; tự đọc và tự chuyển câu dùng lại autoHook. Thêm 8 cụm dịch (334 cụm ui mỗi ngôn ngữ). Kiểm thử: tests/test_mixed.mjs (đã vào npm test); test:ui cũ vẫn đạt, chưa có kiểm thử giao diện riêng cho màn hình tổng hợp. Ý tưởng sau: thêm dạng bài điền chỗ trống từ câu ví dụ và xếp từ thành câu; cho chọn dạng bài nào được trộn.

## Nghĩa từ đa ngôn ngữ A2, lô 1 (v0.31.1)
Thêm nghĩa en/ru/et/ar/uk cho 300 từ A2 đầu tiên (811 từ có nghĩa mỗi ngôn ngữ = 511 A1 + 300 A2; khi đổi sang ngôn ngữ khác chỉ hiện từ đã có nghĩa, nên số từ hiển thị tăng dần). Công cụ mới tools/add_word_meanings.py (xem Việc tiếp theo). test_i18n.mjs kiểm thêm: mọi khóa phải có trong kho, 5 tệp cùng số từ, không còn chữ Việt; tests/test_ui9.py so số từ hiển thị với số nghĩa trong ru.json (trước đây cứng 400–700). Nghĩa do AI soạn, chưa người bản ngữ rà soát; từ nhiều nghĩa dùng dấu ; ngăn các nghĩa, cụm câu hỏi giữ dạng lịch sự.

## Ngữ pháp theo Suomen mestari (v0.32.0)
Người dùng thấy phần ngữ pháp A0–C2 quá cơ bản và muốn bám sát giáo trình Suomen mestari (Finn Lectura). Mục lục chi tiết từng bài KHÔNG công bố; chỉ có phạm vi ngữ pháp từng quyển (nguồn: uusikielemme.fi): Mestari 1 (A0–A1.3) = loại động từ, bậc phụ âm, mệnh lệnh, partitiivi, genetiivi, hậu vị; Mestari 2 (A1.3–A2.1) = quá khứ, perfekti, rektio, infinitiivi 3–4, tân ngữ, số nhiều các cách chỉ nơi chốn + partitiivi/genetiivi số nhiều; Mestari 3 (A2.2–B1.1) = konditionaali và passiivi (cả dạng hoàn thành: olisin tehnyt, tehtäisiin, oli tehty), translatiivi/essiivi, so sánh, ngoại động từ, động từ cảm xúc, rektio. Vì vậy chủ điểm được sắp theo phạm vi quyển; nội dung do AI tự soạn, KHÔNG sao chép sách (bản quyền).
Cách làm: tuyến `#/mestari` (3 quyển) và `#/mestari/<1|2|3>`; nút ở đầu trang #/grammar. Dữ liệu data/mestari.json (js/grammar.js: validateMestari, loadMestari, localizeTopic, mestariView). Mỗi chủ điểm: title, explain, sections[{h,text,cap?,table?{head,rows}}] (bảng CHỈ chứa tiếng Phần Lan), examples[{fi,vi}], tip, mistakes[], words[{fi,vi}], quiz + more[≥4] (chỉ tiếng Phần Lan) và tr = {en,ru,et,ar,uk} cùng cấu trúc (title, explain, sections[{h,text,cap?}], examples[chuỗi dịch], tip, mistakes[], words[chuỗi dịch]). validateMestari bắt thiếu bản dịch hoặc lệch số phần tử. Tiến độ "đã học" dùng chung grammarDone (id dạng m1-...).
Thêm lô mới: soạn mảng chủ điểm (JSON) → `python3 tools/add_mestari.py <1|2|3> batch.json` (bỏ qua id trùng; tạo tệp nếu chưa có, kèm mô tả 3 quyển 5 ngôn ngữ). Cụm giao diện mới: `python3 tools/add_ui_phrases.py tệp.txt` (vi|en|ru|et|ar|uk). Kiểm thử: tests/test_mestari.mjs (đã vào npm test), tests/test_ui10.py (đã vào test:ui; 6 ngôn ngữ, RTL, không cuộn ngang).
Đã có (quyển 1): m1-verbityypit (6 loại động từ, bảng chia 6 ngôi, cách tìm gốc), m1-astevaihtelu (quy tắc âm tiết đóng/mở, bảng kpt 12 cặp, động từ), m1-partitiivi (cách tạo, 5 trường hợp dùng, liên hệ bậc phụ âm). Đã thêm ở v0.34.0: m1-paikallissijat (hệ bên trong -ssa/-sta/-Vn và hệ bên ngoài -lla/-lta/-lle, bảng 12 từ), m1-omistus (minulla on, ei ole + partitiivi, cảm giác/trạng thái), m1-imperatiivi (sinä/te, älä/älkää, ole hyvä ja, Mennään!). Việc tiếp theo cho quyển 1: postpositio, số và giờ, đại từ chỉ định/nghi vấn; sau đó quyển 2 (imperfekti đầy đủ, perfekti, objekti, rektio, infinitiivi 3–4, số nhiều), quyển 3 (konditionaali, passiivi, translatiivi/essiivi, vertailu, tunneverbit). Sửa kèm: nhãn "Kiểm tra nhanh:", "Từ vựng liên quan:", "Câu N:" ở phần ngữ pháp cũ trước đây chưa dịch đúng, nay đã có khóa. ĐÃ XOÁ (v0.33.0, theo yêu cầu "chỉ một phương pháp"): ngữ pháp A0–C2 cũ (data/grammar.json, giao diện #/grammar/<cấp>, test_grammar.mjs). Khoá luyện "Ngữ pháp" (tracks.js buildBank) nay lấy câu hỏi từ Mestari: quyển 1→A1, 2→A2, 3→B1 (hiện 30 câu). Bản cũ vẫn xem được trong lịch sử git (trước v0.33.0).

## v0.36.0
Quyển 2: thêm m2-imperfekti, m2-perfekti, m2-objekti (đủ 6 ngôn ngữ; khoá luyện Ngữ pháp 75 câu). Tệp soạn mẫu: cấu trúc giống m1-*; đầu cột bảng cũng phải là tiếng Phần Lan.

## v0.35.0
Hoàn thành quyển 1 (thêm m1-postpositiot, m1-numerot, m1-demonstratiivit); thêm mục "Nguồn gốc nội dung" trong Cài đặt (6 ngôn ngữ) nói rõ nội dung do AI soạn, không sao chép sách, chưa có người bản ngữ rà soát. LƯU Ý khi soạn: bảng và câu hỏi chỉ được chứa tiếng Phần Lan (test_mestari báo lỗi nếu có chữ Việt, kể cả đầu cột). Thiếu: LICENSE cho kho mã.

## v0.34.0
Thêm 3 chủ điểm quyển 1 (paikallissijat, omistus, imperatiivi), đủ 6 ngôn ngữ; test_mestari: 9 chủ điểm; khoá luyện Ngữ pháp nay có 45 câu. Cách soạn: viết tệp Python dựng mảng chủ điểm (cấu trúc như m1-genetiivi trong data/mestari.json; bản dịch tr phải khớp số phần tử, section có cap thì bản dịch cũng cần cap) rồi `python3 tools/add_mestari.py 1 batch.json`.

## v0.33.0
Xoá ngữ pháp A0–C2 cũ, chỉ giữ Suomen mestari; thêm 3 chủ điểm quyển 1 (persoonat-olla, kielto-kysymys, genetiivi). Quy trình soạn chủ điểm mới: viết tệp Python dựng mảng chủ điểm (mỗi chủ điểm: tiêu đề, giải thích, 3 mục, 6 ví dụ, mẹo, 3 lỗi, 6 từ, bảng chỉ có tiếng Phần Lan, 5 câu hỏi, và bản dịch en/ru/et/ar/uk cùng cấu trúc) → `python3 tools/add_mestari.py 1 batch.json`. Tệp soạn tạm nằm ngoài kho nên chat mới cần soạn lại từ mục "Ngữ pháp theo Suomen mestari".

## Lỗi/hạn chế còn tồn tại
- **Chưa thử trên thiết bị thật** (iPhone/Safari, Android Chrome): mới kiểm thử Chromium headless. Cần người dùng thử theo HUONG_DAN_CAI_DAT.md và báo lỗi.
- Phát âm chỉ kiểm thử bằng giả lập; có giọng Phần Lan hay không phụ thuộc thiết bị.
- Chưa triển khai thật lên GitHub Pages (cần tài khoản của người dùng).
- Mới 1135/6000 từ. Nghĩa tiếng Việt do AI soạn, cần người biết tiếng Phần Lan rà soát. Câu ví dụ mới có ~155 từ; thiếu từ B1–C2 (hiện 3875 từ). Giai đoạn 6 (bộ dữ liệu lớn) mới có hạ tầng: nhập 20.000 từ qua CSV đã kiểm thử (<3 giây); chưa kiểm thử hiệu năng giao diện với hàng chục nghìn từ trên điện thoại thật (danh sách đã tải dần 100 từ/lần).
- Nhập/xuất từ vựng và sao lưu dùng tải tệp qua trình duyệt; trên iPhone tệp tải về nằm trong ứng dụng Tệp.
- Từ nhập từ CSV lưu trên máy người dùng (không chung giữa các thiết bị) trừ khi tải lên thành pack trên GitHub hoặc dùng sao lưu.
- Cài đặt giao diện sáng/tối còn dùng localStorage (cố ý, để áp dụng trước khi vẽ trang), phần còn lại dùng IndexedDB.
- Khi trình duyệt chặn IndexedDB, tiến độ chỉ giữ trong phiên; Cài đặt hiện cảnh báo.

## Bước tiếp theo
1. Người dùng triển khai theo HUONG_DAN_CAI_DAT.md và thử trên điện thoại; báo lỗi nếu có.
2. Xây bộ từ vựng thật (từ nguồn có giấy phép phù hợp), nhập qua CSV/pack, rà soát nghĩa tiếng Việt.
3. Cân nhắc: tách danh sách pack theo cấp độ để tải nhanh hơn; chế độ nghe-viết; nhắc ôn tập.
Quy ước: sau mỗi thay đổi mã/dữ liệu chạy `python3 tools/release.py` rồi kiểm thử.

## v0.37.0
Hoàn thành ngữ pháp Suomen mestari: 31 chủ điểm (m1 13, m2 10, m3 8) gồm thêm adjektiivit, tarve-ja-kyky, rektio-lisaa, sivulauseet. 6 ngôn ngữ, kiểm thử đạt.

## v0.38.0
Luyện YKI: đề mô phỏng 3→10 (A2×3, B1×3, B2×3, C1×1; tổng 90 bài, đủ đọc/nghe/nói/viết), danh sách đề nhóm theo cấp, bấm giờ khi làm đề (tuyến #/exam/:id), trang "Hướng dẫn kỳ thi YKI" (#/yki: cấu trúc, mẹo từng phần, câu mẫu, kế hoạch 4 tuần). 58 cụm UI mới đủ 6 ngôn ngữ. test_exam yêu cầu ≥3 đề mỗi cấp A2/B1/B2 và có C1. Còn thiếu: nội dung đề chưa dịch sang ngôn ngữ khác (chỉ tóm tắt tiếng Việt), chưa người bản ngữ duyệt, chưa có đề C2.

## v0.39.0
Ngân hàng bài luyện theo chủ đề (data/exam.json → `bank`: reading/listening/speaking/writing, mỗi bài có `topic` + `level`): 16 bài mỗi kỹ năng (64 bài), 16 chủ đề từ A1 đến C1 (sức khỏe, nhà ở, mua sắm, du lịch, việc làm, học tập, gia đình, thời tiết, cơ quan, ăn uống, lễ hội, công nghệ, chào hỏi, số/giờ, xã hội, khoa học). Các trang #/read #/listen #/speak #/write gộp bài của đề thi và ngân hàng, sắp theo cấp, có nhãn chủ đề. Thêm bài = thêm vào `bank` (ID duy nhất; tên chủ đề cần khóa dịch trong data/i18n bằng tools/add_ui_phrases.py). Việc tiếp: thêm bài C2, dịch nội dung bài sang ngôn ngữ khác, thêm chủ đề.

## v0.40.0
Thêm pack `mo-rong-yki-1` (tools/wordlists/21-mo-rong-yki-1.txt, 630 từ A2–C1): cơ thể, quần áo, nhà ở, hành chính, sức khỏe, việc làm, động từ, tính từ, từ nối, xã hội, truyền thông, môi trường, văn hóa Phần Lan, giáo dục, tài chính, đi lại, sở thích, cảm xúc, gia đình. Tổng 4624 từ (4594 ngoài bộ mẫu). Phát hiện: từ thông dụng đã phủ rất dày (khoảng 75% từ đề xuất bị trùng) nên cách hiệu quả là soạn danh sách tiếng Phần Lan trước, lọc trùng bằng script, rồi mới gán nghĩa cho từ còn lại. Quy tắc kiểm thử: từ A1 phải có nghĩa đủ 5 ngôn ngữ (test_i18n) — từ mới của lô này xếp từ A2 trở lên. Việc tiếp: tiếp tục hướng tới 6000 từ (ưu tiên B1–B2 cho YKI: động từ + cách, cụm từ, danh từ ghép, thành ngữ), nghĩa 5 ngôn ngữ cho A2+.

## v0.41.0
- Thêm tệp tools/wordlists/22-mo-rong-yki-2.txt (pack mo-rong-yki-2, tiền tố mz): 67 từ mới (còn lại 128 từ bị loại vì trùng), gồm cụm động từ + cách, thành ngữ, từ ghép đời sống/việc làm/xã hội. Nghĩa 5 ngôn ngữ (en, ru, et, ar, uk) đã nạp vào data/i18n. Kho: 4691 từ.
- Kiểm thử: npm test đạt; release.py --check khớp.

## v0.42.0
- Nghĩa 5 ngôn ngữ (en, ru, et, ar, uk) cho 120 từ A2 (động từ, tính từ, cảm xúc, thể thao, đồ dùng…). Còn ~424 từ A2 thiếu nghĩa (`python3 tools/add_word_meanings.py --missing A2 120`). npm test đạt.

## v0.43.0
- Nghĩa 5 ngôn ngữ cho thêm 130 từ A2 (thể thao, nghề nghiệp, du lịch, mua sắm, giao thông, thời gian, sức khỏe, học tập, mẫu câu giao tiếp). Còn ~294 từ A2 thiếu nghĩa. npm test đạt.

## v0.44.0
- Nghĩa 5 ngôn ngữ cho thêm 150 từ A2 (cơ thể, quần áo, nhà ở, ăn uống, thể thao, du lịch, trường học, từ chức năng). Còn ~144 từ A2 thiếu nghĩa. npm test đạt.

## v0.45.0
- Nghĩa 5 ngôn ngữ cho 144 từ A2 cuối cùng: toàn bộ từ A2 trong kho đã có nghĩa en/ru/et/ar/uk. Việc tiếp theo trong mục (2): B1 (`python3 tools/add_word_meanings.py --missing B1 150`). Lưu ý: test_i18n coi các chữ có dấu kiểu Việt (é, ô…) là chữ Việt, nên tránh chúng trong bản dịch en/ru/et/ar/uk (vd viết 'coffee shop' thay 'café'). npm test đạt.

## v0.46.0
- Nghĩa 5 ngôn ngữ cho 180 từ B1 (truyền thông, môi trường, kinh tế, pháp luật, xã hội, động từ trừu tượng). Còn 1178 từ B1 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B1 180`. npm test đạt.

## v0.47.0
- Nghĩa 5 ngôn ngữ cho thêm 200 từ B1 (động từ, tính từ, trạng từ, văn hóa Phần Lan, thủ tục, quan hệ, công việc, khoa học). Còn 978 từ B1 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B1 200`. Luôn chạy npm test và chỉ push khi đạt (dùng &&).

## v0.48.0
- Nghĩa 5 ngôn ngữ cho thêm 200 từ B1 (phương pháp, tính cách, mẫu thư/ý kiến, thiên nhiên, động vật, động từ cử động, tôn giáo, địa lý). Còn 778 từ B1 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B1 200`. Chỉ push khi npm test đạt.

## v0.49.0
- Nghĩa 5 ngôn ngữ cho thêm 200 từ B1 (thuật ngữ ngữ pháp, cơ thể và y tế, âm nhạc, nghệ thuật, làm vườn, dụng cụ, nấu ăn, cảm xúc). Còn 578 từ B1 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B1 200`. Chỉ push khi npm test đạt.

## v0.51.0
- Nghĩa 5 ngôn ngữ cho 278 từ B1 cuối cùng: toàn bộ từ B1 đã đủ nghĩa en/ru/et/ar/uk. Sửa 'résumé' (chữ é làm test_i18n lỗi) trong v0.50.0. Việc tiếp theo mục (2): B2 (`python3 tools/add_word_meanings.py --missing B2 200`). QUY TẮC PUSH: dùng `set -e` hoặc chuỗi && liền mạch; chỉ push khi npm test đạt.

## v0.52.0
- Nghĩa 5 ngôn ngữ cho 200 từ B2 đầu (dữ liệu, môi trường, kinh tế, pháp luật, xã hội, việc làm, khoa học, tâm lý). Còn 874 từ B2 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B2 200`. Lưu ý: kiểm tra lẫn chữ Latin trong bản dịch ru/uk. Chỉ push khi npm test đạt (set -e).

## v0.53.0
- Nghĩa 5 ngôn ngữ cho thêm 300 từ B2 (tâm lý, nghiên cứu, động từ trừu tượng, xã hội, pháp luật, kinh tế, chính trị). Còn 574 từ B2 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B2 300`. Chỉ push khi npm test đạt (set -e).

## v0.54.0
- Nghĩa 5 ngôn ngữ cho thêm 300 từ B2 (tôn giáo, lịch sử, địa lý, thiên nhiên, ngữ pháp, y tế, xây dựng, nấu ăn, thành ngữ công việc). Còn 274 từ B2 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing B2 300`. Chỉ push khi npm test đạt (set -e).

## v0.55.0
- Nghĩa 5 ngôn ngữ cho 274 từ B2 cuối cùng: toàn bộ từ B2 đã đủ nghĩa en/ru/et/ar/uk. Việc tiếp theo: kiểm tra C1/C2 còn thiếu nghĩa (`python3 tools/add_word_meanings.py --missing C1 300`), rồi tiếp tục mở rộng kho đến 6000 từ. Quét lỗi lẫn chữ (Cyrillic trong et/en, Latin trong ru/uk) và chữ có dấu kiểu Việt (é, ô…) trước khi phát hành. Chỉ push khi npm test đạt (set -e).

## v0.56.0
- Nghĩa 5 ngôn ngữ cho 300 từ C1 (pháp luật, chính trị, kinh tế, tính cách, từ trừu tượng). Còn 331 từ C1 và 206 từ C2 thiếu nghĩa: `python3 tools/add_word_meanings.py --missing C1 300`. Chỉ push khi npm test đạt (set -e).

## v0.57.0
- Thêm nghĩa 5 ngôn ngữ cho 331 từ C1 cuối cùng (C1 xong 100%). Còn thiếu: ~206 từ C2.

## v0.58.0
- Thêm nghĩa 5 ngôn ngữ cho 206 từ C2 cuối cùng: 4691/4691 từ đã có nghĩa đủ 5 ngôn ngữ. Việc tiếp: mở rộng kho tới 6000 từ (B2-C1 ít gặp, tránh trùng), rồi ngữ pháp Mestari.

## v0.59.0
- Ngữ pháp: thêm quyển 4 (B1.2–B2, tự soạn, không sao chép sách) với 3 chủ điểm: m4-partisiipit, m4-lauseenvastikkeet, m4-relatiivilauseet; đủ 6 ngôn ngữ. Khoá luyện Ngữ pháp: quyển 4 → B2. add_mestari.py tự tạo quyển 4/5 nếu thiếu (quyển 5 chưa khai báo).
- Việc tiếp cho ngữ pháp: quyển 4 còn infinitiivi 3–4 nâng cao, tiểu từ -han/-pa/-kin/-kaan, potentiaali, liên từ nâng cao, thứ tự từ/nhấn mạnh; rồi quyển 5 (C1–C2: văn phong, passiivi hiếm, kết cấu tuyệt đối, khẩu ngữ so với văn viết). Quy trình soạn: tệp lib.py/ b*.py (hàm T) nằm ngoài kho; cấu trúc như m1-genetiivi.

## v0.60.0
- Ngữ pháp quyển 4: thêm m4-partikkelit (-kin/-kaan/-han/-pa/-ko), m4-konjunktiot (koska/vaikka/jotta/sillä/kunnes, cặp liên từ), m4-sanajarjestys (thứ tự từ, thông tin cũ/mới); 37 chủ điểm, đủ 6 ngôn ngữ. LƯU Ý: bảng chỉ được chứa tiếng Phần Lan (kể cả cột nghĩa).
- Còn lại quyển 4: infinitiivi 3–4 nâng cao, potentiaali, passiivi nâng cao; rồi quyển 5 (C1–C2).

## v0.61.0
- Ngữ pháp quyển 4 HOÀN THÀNH (9 chủ điểm B1.2–B2): thêm m4-nominalisaatio, m4-potentiaali, m4-passiivi-lisaa. Tổng 40 chủ điểm, đủ 6 ngôn ngữ. Việc tiếp cho ngữ pháp (nếu muốn): quyển 5 C1–C2 (cần khai báo thêm sách 5 trong tools/add_mestari.py BOOKS và tracks.js: 5 → C1).

## v0.62.0
- LỚP HỌC (#/class, js/classroom.js, tests/test_class.mjs): học theo bài như lớp trực tuyến. Mỗi bài: ôn từ đến hạn → từ mới (cùng chủ đề) → ngữ pháp Mestari (dạy mỗi 4/3/2 bài tuỳ nhịp) → nghe → đọc (từ ngân hàng tracks) → nói/viết (đề tiếng Phần Lan theo cấp) → kiểm tra cuối bài (8 câu). Điểm ≥60% qua bài, <60% lặp lại; 2 bài liền ≥90% thì tăng nhịp (5/8/12 từ mới), 2 bài liền <60% thì giảm nhịp; nút "Kiểm tra vượt bài" cho người học nhanh (≥90% coi từ là đã biết); đủ 85% từ + hết ngữ pháp của cấp thì tự lên cấp. Trạng thái lưu ở setting "class". KHÔNG import flashcard.js/practice.js trong classroom.js (vòng phụ thuộc với views.js). Mới thêm 42 cụm giao diện 6 ngôn ngữ; test_ui10 sửa thành 4 quyển.
- Việc tiếp cho Lớp học: nối kết quả bài kiểm tra trình độ (#/placement) sang chọn cấp lớp học, bài nghe/đọc theo cấp C1–C2 (ngân hàng còn ít), ngữ pháp quyển 5, bài kiểm tra ngữ pháp/đọc trong bài test đầu vào.


## 2026-12-12 — Rà soát như giáo viên và sửa nhãn
- Kết luận rà soát: dùng được cho tự học bổ trợ; CHƯA đủ chuẩn giảng dạy vì chưa người bản ngữ/giáo viên duyệt, câu ví dụ B2–C2 thiếu, đề YKI chỉ tóm tắt tiếng Việt, giọng đọc phụ thuộc thiết bị, thiếu LICENSE.
- Đã đổi nhãn giao diện: bỏ tên "Suomen mestari" (nay "Ngữ pháp theo trình độ", mục theo trình độ), "Đề thi mô phỏng YKI" → "Bài luyện trọn bộ dạng YKI"; viết lại mục "Nguồn gốc nội dung" (tài liệu bổ trợ, không liên kết cơ quan thi/nhà xuất bản). Tuyến #/mestari và ID dữ liệu giữ nguyên. 10 cụm UI mới đủ 5 ngôn ngữ.
- Thêm 300 câu ví dụ B2 (data/examples.json 2287 câu). Việc tiếp: B2 còn ~792 từ, rồi B1 còn lại, C1, C2 (mỗi lô ~300).
- Lô B2 thứ hai: thêm 300 câu (data/examples.json 2587 câu). Việc tiếp: B2 còn ~492 từ, B1 còn lại, C1, C2.

## 2026-12-13 — Kiểm duyệt nội dung (AI đóng vai giáo viên; KHÔNG thay người bản ngữ)
- Đã quét tự động toàn bộ: 2587 câu ví dụ (45 câu "không chứa gốc từ" đều chỉ do biến cách, không lỗi; 0 chữ Việt lọt vào câu fi; 0 thiếu dấu kết câu); đọc mẫu 168 từ (28/cấp) và 4/40 chủ điểm ngữ pháp (m1-astevaihtelu, m4-potentiaali, m2-imperfekti, m3-konditionaali).
- Lỗi thật đã sửa: nghĩa puolukka (là việt quất đỏ, không phải nam việt quất = karpalo), kuha (zander, không phải "cá rô-pike"), lanko, harjanne, kurkku (thêm "cổ họng", đủ 6 ngôn ngữ); quy tắc konditionaali loại 1 (-e bỏ, -a/-ä thành -ai-/-äi-, -u/-o/-y giữ) và câu "jos" (giả định không có thật: cả hai mệnh đề ở konditionaali), đủ 6 ngôn ngữ; dịch Việt sai ý "Olisin tullut, jos olisin tiennyt" (nay "Nếu biết trước thì tôi đã đến"); tiêu đề bảng bậc phụ âm bỏ chữ "đầy đủ" vì chưa đủ (thiếu lk→lj, rk→rj...).
- Phát hiện chưa sửa: câu ví dụ B2 quá ngắn (TB 3.8 từ/câu, tối đa 7), chưa phản ánh độ khó B2; nên viết câu dài hơn, có mệnh đề phụ cho B2–C2. Gán cấp độ từ do AI, có từ lệch (vd. "minun mielestäni" xếp B1). Tỷ lệ lỗi ở ngữ pháp mẫu khá cao (3 lỗi nội dung trong 2/4 chủ điểm) nên 36 chủ điểm còn lại CẦN rà tiếp, theo lô 4–5 chủ điểm/lượt. Chưa rà: đề YKI (data/exam.json), 4 ngôn ngữ ru/et/ar/uk ngoài phần sửa trên, nghĩa của ~4500 từ còn lại.

## KẾ HOẠCH SAU KHI HẠN MỨC ĐẶT LẠI (ghi 2026-12-14; người dùng yêu cầu khắc phục TOÀN BỘ vấn đề đã nêu ở mục kiểm duyệt)
Đã thử chạy 16 người rà song song nhưng bị chặn bởi hạn mức 5 giờ (Claude Free) nên CHƯA có kết quả nào; không có thay đổi nào chưa đẩy. Làm theo từng đợt NHỎ, mỗi đợt tối đa 3–4 tác vụ, không chạy hàng chục tác vụ cùng lúc:
1. Rà ngữ pháp 36 chủ điểm còn lại (đã rà: m1-astevaihtelu, m2-imperfekti, m3-konditionaali, m4-potentiaali): mỗi lượt 4–5 chủ điểm; chỉ báo lỗi chắc chắn; lỗi ở phần giải thích tiếng Việt phải sửa cả en/ru/et/ar/uk; lỗi ở bảng/ví dụ/quiz tiếng Phần Lan sửa một lần. Dùng tools/add_mestari.py dump() để ghi lại tệp (định dạng riêng).
2. Rà nghĩa và cấp độ ~4500 từ: chỉ báo nghĩa sai/gây hiểu nhầm, loại từ sai, cấp lệch từ 2 bậc; sửa trong tools/wordlists/*.txt (chỉ sửa trong dòng, không đổi thứ tự) rồi python3 tools/build_packs.py; nghĩa 5 ngôn ngữ sửa trong data/i18n.
3. Rà data/exam.json (10 đề + ngân hàng): lỗi tiếng Phần Lan, đáp án sai, thông tin tổ chức thật bịa.
4. Viết lại câu ví dụ B2 (602 câu hiện quá ngắn, TB 3,8 từ) và viết câu còn thiếu B1 ~629, B2 ~492, C1 642, C2 206. Độ dài mục tiêu: B1 6–10 từ, B2 8–14, C1 10–16, C2 12–20, có mệnh đề phụ từ B2. Khóa viết thường, chứa từ khóa dạng biến cách đúng.
5. Mỗi đợt: python3 tools/release.py && npm test, cập nhật PROJECT_STATE, commit, push.
Việc KHÔNG thể làm bằng AI: người bản ngữ/giáo viên duyệt, giọng đọc tiếng Phần Lan trên thiết bị, chọn giấy phép LICENSE, tài khoản Google Play.



## 2026-12-14 — Viết lại/viết thêm câu ví dụ
- Lô sent1 (322 từ: 27 B1 + 295 B2, câu dài hơn) đã ghi vào data/examples.json (tổng 2614). Còn sent2–sent8 (~2250 từ: B1, B2, C1, C2). Độ dài mục tiêu: B1 6–10 từ, B2 8–14, C1 10–16, C2 12–20.
- Lô sent2–sent5 (mỗi lô 322 từ) đã ghi (tổng 3655). Còn sent6–sent8.
- Quy trình mỗi lô: viết key|fi|vi → merge.py → release.py → npm test → commit → push.

- 2026-12-17: Trang Khoá học có thêm mục tự chọn cấp bắt đầu A1–C2 (buildManualCourse, action course-create), đủ 6 ngôn ngữ.
- 2026-12-17: Màn Ôn tập (#/review) có chọn cấp A1–C2 (levelPickerHtml); chọn lại cấp đã tạo thì dùng lại khoá tự chọn cũ.
- 2026-12-17: Màn Ôn tập có bộ lọc khoảng cấp (từ–đến, setting levelRange); nút "Theo khoá học" để quay về khoá.
- 2026-12-17: Radio từ vựng chọn khoảng cấp Từ–Đến (radioPoolRange), dữ liệu cũ level/cumulative tự chuyển.
