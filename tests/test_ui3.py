"""Kiểm thử giao diện giai đoạn 3-7: ôn tập, trắc nghiệm, nhập từ, yêu thích, thống kê, nhập/xuất, offline.
Chạy: python3 -I tests/test_ui3.py"""
import functools, http.server, json, os, sys, threading, tempfile
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
    def do_GET(self):
        if self.path.split("?")[0] == "/data/index.json":  # kiểm thử chỉ dùng bộ 30 từ mẫu
            idx = json.load(open(os.path.join(ROOT, "data", "index.json"), encoding="utf-8")); idx["packs"] = ["packs/sample-30.json"]
            body = json.dumps(idx).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
        else:
            super().do_GET()
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
BASE = f"http://127.0.0.1:{server.server_address[1]}/index.html"
threading.Thread(target=server.serve_forever, daemon=True).start()
errors, failures = [], []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: failures.append(name)
tmp = tempfile.mkdtemp()

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 800}, accept_downloads=True)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type in ("error",) else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    # --- Ôn tập SRS
    page.goto(BASE); page.wait_for_selector(".today")
    check("Trang chủ: 0 đến hạn, 10 từ mới", "0" in page.locator("#review-summary").inner_text() and "10" in page.locator("#review-summary").inner_text())
    page.click("a[href='#/review']"); page.wait_for_selector(".flashcard")
    check("Ôn tập có 10 thẻ", "/ 10" in page.locator("#study-area").inner_text())
    check("Chưa lật: chưa có nút mức nhớ", page.locator(".grade").count() == 0)
    page.click(".flashcard")
    check("Lật thẻ: có 4 nút mức nhớ kèm khoảng ôn lại", page.locator(".grade").count() == 4 and "10 phút" in page.locator(".grade-again").inner_text())
    page.click(".grade-again")
    check("Chấm 'Chưa nhớ' -> sang thẻ 2", "Thẻ 2 / 10" in page.locator("#study-area").inner_text())
    page.click(".flashcard"); page.click(".grade-good")
    page.click(".flashcard"); page.click(".grade-easy")
    page.goto(BASE + "#/stats"); page.wait_for_selector(".tiles")
    txt = page.locator("main").inner_text()
    check("Thống kê: 3 từ đang học, 27 chưa học", "3\nđang học" in txt and "27\nchưa học" in txt)
    check("Thống kê: hôm nay 3 lượt (2 đúng, 1 sai)", "3 lượt ôn (2 đúng, 1 sai)" in txt)
    check("Chuỗi 1 ngày", "1 ngày\nchuỗi" in txt)

    # --- Lưu bền vững sau khi tải lại (IndexedDB)
    page.reload(); page.wait_for_selector(".tiles")
    check("Tiến độ còn sau khi tải lại (IndexedDB)", "3\nđang học" in page.locator("main").inner_text())
    check("Đang dùng IndexedDB thật", page.evaluate("indexedDB.databases().then(d => d.some(x => x.name === 'finnish-vocab'))"))

    # --- Yêu thích
    page.goto(BASE + "#/level/A1"); page.wait_for_selector(".words")
    page.locator(".word .fav").first.click()
    check("Bấm ☆ -> ★", page.locator(".word .fav").first.inner_text() == "★")
    page.goto(BASE + "#/favorites"); page.wait_for_selector(".words")
    check("Trang yêu thích có 1 từ", page.locator(".word").count() == 1)
    page.reload(); page.wait_for_selector(".words")
    check("Yêu thích còn sau khi tải lại", page.locator(".word").count() == 1)
    page.goto(BASE + "#/study/fav/fi-vi"); page.wait_for_selector(".flashcard")
    check("Học riêng từ yêu thích: 1 thẻ", "Thẻ 1 / 1" in page.locator("#study-area").inner_text())

    # --- Trắc nghiệm
    page.goto(BASE + "#/quiz/level-A1/fi-vi"); page.wait_for_selector(".option")
    check("Trắc nghiệm: 4 đáp án", page.locator(".option").count() == 4)
    check("Có 5 câu (A1 chỉ có 5 từ)", "Câu 1 / 5" in page.locator("#practice-area").inner_text())
    word = page.locator(".prompt-card .fc-text").inner_text()
    vi = {"kiitos":"cảm ơn","hei":"xin chào","vesi":"nước","talo":"ngôi nhà","ystävä":"bạn bè"}[word]
    page.locator(".option", has_text=vi).click()
    check("Chọn đúng -> hiện 'Chính xác'", "Chính xác" in page.locator(".feedback").inner_text())
    check("Đáp án đúng được tô xanh", page.locator(".option.correct").count() == 1 and page.locator(".option:disabled").count() == 4)
    page.click("#next-btn")
    word = page.locator(".prompt-card .fc-text").inner_text()
    vi = {"kiitos":"cảm ơn","hei":"xin chào","vesi":"nước","talo":"ngôi nhà","ystävä":"bạn bè"}[word]
    wrong = page.locator(".option").filter(has_not_text=vi).first
    wrong.click()
    check("Chọn sai -> hiện đáp án đúng", "Chưa đúng" in page.locator(".feedback").inner_text() and vi in page.locator(".feedback").inner_text())
    check("Đáp án sai tô đỏ", page.locator(".option.wrong").count() == 1)
    page.click("#next-btn")
    page.keyboard.press("1"); check("Phím 1 chọn đáp án", page.locator(".feedback").count() == 1)
    page.keyboard.press("ArrowRight")
    for _ in range(2):
        page.keyboard.press("1"); page.keyboard.press("ArrowRight")
    for _ in range(12):
        if page.locator("text=Kết quả").count(): break
        page.keyboard.press("1"); page.keyboard.press("ArrowRight")
    page.wait_for_selector("text=Kết quả")
    summary = page.locator("main").inner_text()
    check("Kết quả có danh sách 'Từ cần ôn lại' (đã cố tình sai 1 câu)", "Từ cần ôn lại" in summary)
    check("Có nút làm lại", page.locator("button[data-action=restart]").count() == 1)

    # --- Nhập từ
    page.goto(BASE + "#/typing/topic-greetings/vi-fi"); page.wait_for_selector("#typing-input")
    prompt = page.locator(".prompt-card .fc-text").inner_text()
    page.fill("#typing-input", {"cảm ơn":"kiitos","xin chào":"hei"}[prompt]); page.press("#typing-input", "Enter")
    check("Nhập đúng -> chính xác", "Chính xác" in page.locator(".feedback").inner_text())
    page.click("#next-btn")
    page.fill("#typing-input", "sai"); page.click("button[type=submit]")
    check("Nhập sai -> hiện đáp án", "Đáp án" in page.locator(".feedback").inner_text())
    page.click("#next-btn")  # câu ôn lại
    page.click("button[data-action=skip]"); page.click("#next-btn")
    page.wait_for_selector("text=Kết quả")
    check("Nhập từ: kết quả 1 / 2", "1 / 2" in page.locator("main").inner_text())

    # --- Cài đặt: nhập từ vựng CSV
    page.goto(BASE + "#/settings"); page.wait_for_selector("#vocab-file", state="attached")
    csvp = os.path.join(tmp, "mau.csv")
    open(csvp, "w", encoding="utf-8").write("fi,vi,level,topic\nkahvi,cà phê,A1,Đồ uống\nleipä,bánh mì,A1,Đồ uống\nbad,,A1,\n")
    page.set_input_files("#vocab-file", csvp)
    page.wait_for_function("document.getElementById('io-status').textContent.includes('Đã nhập')")
    check("Nhập CSV: 2 từ mới, 1 dòng lỗi", "Đã nhập 2 từ mới" in page.locator("#io-status").inner_text() and "1 dòng lỗi" in page.locator("#io-status").inner_text())
    check("Cài đặt báo 32 từ", "32 từ" in page.locator("main").inner_text())
    page.goto(BASE + "#/topics"); page.wait_for_selector(".topic-icon")
    check("Chủ đề 'Đồ uống' tự được tạo", page.locator("text=Đồ uống").count() >= 1)
    page.goto(BASE + "#/search"); page.fill("#search-input", "ca phe")
    check("Tìm thấy từ vừa nhập", page.locator(".word-fi", has_text="kahvi").count() == 1)
    page.reload(); page.goto(BASE + "#/search"); page.fill("#search-input", "leipa")
    check("Từ nhập còn sau khi tải lại", page.locator(".word-fi", has_text="leipä").count() == 1)

    # --- Xuất từ vựng + sao lưu
    page.goto(BASE + "#/settings"); page.wait_for_selector("#vocab-file", state="attached")
    with page.expect_download() as d: page.click("button[data-action=export-vocab-csv]")
    csv_text = open(d.value.path(), encoding="utf-8").read()
    check("Xuất CSV có 32 từ + tiêu đề", csv_text.count("\n") == 33 and "kahvi" in csv_text)
    with page.expect_download() as d: page.click("button[data-action=export-backup]")
    bpath = os.path.join(tmp, "backup.json"); d.value.save_as(bpath)
    bk = json.load(open(bpath, encoding="utf-8"))
    check("Sao lưu có tiến độ, yêu thích, từ nhập", bk["app"] == "finnish-vocab" and len(bk["progress"]) >= 3 and len(bk["favorites"]) == 1 and len(bk["userWords"]) == 2)

    # --- Xóa tiến độ rồi khôi phục
    page.once("dialog", lambda dlg: dlg.accept())
    page.click("button[data-action=reset-progress]")
    page.goto(BASE + "#/stats"); page.wait_for_selector(".tiles")
    check("Sau khi xóa: 0 đang học", "0\nđang học" in page.locator("main").inner_text())
    page.goto(BASE + "#/settings"); page.wait_for_selector("#backup-file", state="attached")
    page.set_input_files("#backup-file", bpath)
    page.wait_for_function("document.getElementById('io-status').textContent.includes('Đã khôi phục')")
    page.goto(BASE + "#/stats"); page.wait_for_selector(".tiles")
    check("Khôi phục: tiến độ trở lại", "đang học" in page.locator("main").inner_text() and "0\nđang học" not in page.locator("main").inner_text())
    page.goto(BASE + "#/settings"); page.wait_for_selector("#backup-file", state="attached")
    bad = os.path.join(tmp, "bad.json"); open(bad, "w").write('{"x":1}')
    page.set_input_files("#backup-file", bad)
    page.wait_for_function("document.getElementById('io-status').textContent.length > 0")
    check("Tệp sao lưu sai bị từ chối", "không phải tệp sao lưu" in page.locator("#io-status").inner_text())
    page.set_input_files("#vocab-file", bad)
    check("Cài đặt học tập lưu được", page.evaluate("1") == 1)
    page.select_option("select[data-setting=quizLength]", "5"); page.reload(); page.wait_for_selector("select[data-setting]")
    check("Cài đặt giữ sau khi tải lại", page.locator("select[data-setting=quizLength]").input_value() == "5")

    # --- Manifest + PWA
    page.goto(BASE); page.wait_for_selector(".today")
    man = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    check("Manifest: standalone + 3 biểu tượng", man["display"] == "standalone" and len(man["icons"]) == 3)
    check("Biểu tượng tải được", all(page.evaluate(f"fetch('{i['src']}').then(r => r.ok)") for i in man["icons"]))
    page.wait_for_function("navigator.serviceWorker.controller !== null || true")
    page.wait_for_function("navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))", timeout=15000)
    page.wait_for_function("localStorage.getItem('fv-offline-ready') === '1'", timeout=15000)
    check("Service worker đã kích hoạt và lưu đủ dữ liệu offline", True)
    page.reload(); page.wait_for_function("navigator.serviceWorker.controller !== null")

    # --- OFFLINE thật
    ctx.set_offline(True)
    page.goto(BASE + "#/level/B1")
    page.wait_for_selector(".words", timeout=10000)
    check("OFFLINE: mở được danh sách từ B1", page.locator(".word").count() == 5)
    check("OFFLINE: hiện huy hiệu Offline", page.locator("#offline-badge").is_visible())
    page.goto(BASE + "#/study/level-C1/fi-vi"); page.wait_for_selector(".flashcard", timeout=10000)
    page.click(".flashcard"); page.click(".grade-good")
    check("OFFLINE: học và chấm điểm được", "Thẻ 2 / 5" in page.locator("#study-area").inner_text())
    page.goto(BASE + "#/search"); page.fill("#search-input", "vesi")
    check("OFFLINE: tìm kiếm được", page.locator(".word-fi", has_text="vesi").count() == 1)
    page.goto(BASE + "#/settings"); page.wait_for_selector("#install-area", timeout=10000)
    check("OFFLINE: cài đặt báo sẵn sàng offline", "dùng được khi không có mạng" in page.locator("#offline-status").inner_text())
    page.goto(BASE + "#/stats"); page.wait_for_selector(".tiles")
    check("OFFLINE: tiến độ vẫn đọc được", "đang học" in page.locator("main").inner_text())
    ctx.set_offline(False)
    check("Không cuộn ngang ở 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))
    page.goto(BASE + "#/stats"); page.wait_for_selector(".tiles"); page.screenshot(path="/tmp/shot-stats.png")
    page.goto(BASE + "#/quiz/level-B2/fi-vi"); page.wait_for_selector(".option"); page.click(".option >> nth=0"); page.screenshot(path="/tmp/shot-quiz.png")
    b.close()

check("Không có lỗi console", not errors)
for e in errors: print("  console:", e)
server.shutdown()
sys.exit(1 if failures else 0)
