"""Kiểm thử giao diện giai đoạn 2: flashcard, tìm kiếm, phát âm.  python3 -I tests/test_ui2.py"""
import functools, http.server, json, os, sys, threading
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

STUB = """
window.__spoken = [];
window.SpeechSynthesisUtterance = function (t) { this.text = t; };
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  getVoices: () => [{ lang: 'fi_FI', name: 'Fake Finnish' }],
  cancel() {}, speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); }
}});
"""
errors, failures = [], []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: failures.append(name)

def card(page): return page.locator(".flashcard")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 800})
    ctx.add_init_script(STUB)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    # --- Điều hướng & chọn phạm vi
    page.goto(BASE)
    page.wait_for_selector(".level-card")
    check("Thanh điều hướng có 6 mục", page.locator("#nav a").count() == 6)
    page.click("#nav a[data-nav=study]")
    page.wait_for_selector("#study-scope")
    check("Có 3 chiều học", page.locator("input[name=study-dir]").count() == 3)
    page.select_option("#study-scope", "level-A1")
    page.click("button[data-action=start-study]")
    page.wait_for_selector(".flashcard")
    check("URL phiên học đúng", page.url.endswith("#/study/level-A1/fi-vi"))
    check("Thẻ 1/5", "Thẻ 1 / 5" in page.locator("#study-area").inner_text())

    # --- Lật, tiến, lùi (chiều FI -> VI)
    front = page.locator(".fc-text").first.inner_text()
    check("Mặt trước là tiếng Phần Lan (lang=fi)", page.locator(".fc-text").first.get_attribute("lang") == "fi")
    check("Chưa lật: chưa thấy đáp án", page.locator(".fc-answer").count() == 0)
    card(page).click()
    check("Lật thẻ: thấy đáp án tiếng Việt", page.locator(".fc-answer").get_attribute("lang") == "vi")
    check("Lật thẻ: có câu ví dụ", page.locator(".fc-example").count() == 1)
    card(page).click()
    check("Lật lại về mặt trước", page.locator(".fc-answer").count() == 0)
    check("Nút Trước bị khóa ở thẻ đầu", page.locator("button[data-action=prev]").is_disabled())
    page.click("button[data-action=next]")
    check("Sang thẻ 2/5", "Thẻ 2 / 5" in page.locator("#study-area").inner_text())
    check("Thẻ mới bắt đầu ở mặt trước", page.locator(".fc-answer").count() == 0)
    page.click("button[data-action=prev]")
    check("Quay lại thẻ 1 với cùng từ", page.locator(".fc-text").first.inner_text() == front)

    # --- Phím tắt
    page.keyboard.press("ArrowRight")
    check("Phím → sang thẻ 2", "Thẻ 2 / 5" in page.locator("#study-area").inner_text())
    page.evaluate("window.__spoken = []")
    page.keyboard.press("ArrowUp")
    check("Phím ↑ lật thẻ", page.locator(".fc-answer").count() == 1)
    check("Lật thẻ: đọc cả từ Phần Lan và nghĩa Việt", page.evaluate("window.__spoken.map(x => x.lang)") == ["fi-FI", "vi-VN"])
    page.keyboard.press("ArrowLeft")
    check("Phím ← về thẻ 1", "Thẻ 1 / 5" in page.locator("#study-area").inner_text())

    # --- Phát âm trong flashcard
    check("Tự đọc từ Phần Lan khi thẻ hiện ra", page.evaluate("window.__spoken.length") >= 1)
    page.evaluate("window.__spoken = []")
    page.click("button[data-action=speak]")
    spoken = page.evaluate("window.__spoken")
    check("Phát âm đúng từ, fi-FI, dùng giọng Phần Lan",
          len(spoken) == 1 and spoken[0]["text"] == front and spoken[0]["lang"] == "fi-FI" and spoken[0]["voice"] == "Fake Finnish")

    # --- Hoàn thành & học lại
    for _ in range(5):
        page.click("button[data-action=next]") if page.locator("button[data-action=next]").count() else None
    check("Hiện màn hình hoàn thành", "Hoàn thành" in page.locator("#study-area").inner_text())
    page.click("button[data-action=restart]")
    check("Học lại về thẻ 1/5", "Thẻ 1 / 5" in page.locator("#study-area").inner_text())

    # --- Chiều ngược và ngẫu nhiên
    page.goto(BASE + "#/study/topic-greetings/vi-fi")
    page.wait_for_selector(".flashcard")
    check("Chiều Việt→Phần Lan: mặt trước tiếng Việt", page.locator(".fc-text").first.get_attribute("lang") == "vi")
    card(page).click()
    check("Chiều ngược: đáp án tiếng Phần Lan", page.locator(".fc-answer").get_attribute("lang") == "fi")
    page.goto(BASE + "#/study/all/mix")
    page.wait_for_selector(".flashcard")
    langs = set()
    for _ in range(29):
        langs.add(page.locator(".fc-text").first.get_attribute("lang"))
        page.click("button[data-action=next]")
    check("Chế độ ngẫu nhiên có cả hai chiều trong 30 thẻ", langs == {"fi", "vi"})

    # --- Đường dẫn sai
    page.goto(BASE + "#/study/level-Z9/fi-vi")
    page.wait_for_selector(".empty")
    check("Phạm vi sai -> không tìm thấy", "Không tìm thấy" in page.locator(".empty").inner_text())
    page.goto(BASE + "#/study/all/xyz")
    page.wait_for_selector(".empty")
    check("Chiều học sai -> không tìm thấy", "Không tìm thấy" in page.locator(".empty").inner_text())

    # --- Tìm kiếm
    page.goto(BASE + "#/search")
    page.wait_for_selector("#search-input")
    page.fill("#search-input", "nuoc")
    check("Tìm 'nuoc' (không dấu) ra 'vesi'", page.locator(".word-fi", has_text="vesi").count() == 1)
    page.fill("#search-input", "PAATTAA")
    check("Tìm 'PAATTAA' ra 'päättää'", page.locator(".word-fi", has_text="päättää").count() == 1)
    page.fill("#search-input", "zzzz")
    check("Không có kết quả -> thông báo", "Không tìm thấy" in page.locator("#search-results").inner_text())
    page.fill("#search-input", "<b>x</b>")
    check("Chuỗi HTML được escape, không chèn thẻ", page.locator("#search-results b").count() == 0)
    page.fill("#search-input", "vesi")
    page.click("#search-results button[data-action=speak]")
    check("Nút 🔊 trong kết quả tìm kiếm phát 'vesi'", page.evaluate("window.__spoken.at(-1).text") == "vesi")

    # --- Danh sách theo cấp độ có nút phát âm; cài đặt báo giọng
    page.goto(BASE + "#/level/A1")
    page.wait_for_selector(".words")
    check("Danh sách từ có 5 nút 🔊", page.locator(".word [data-action=speak]").count() == 5)
    page.goto(BASE + "#/settings")
    page.wait_for_selector(".segmented")
    check("Cài đặt báo có giọng Phần Lan", "Đã tìm thấy giọng" in page.locator("main").inner_text())
    check("Không cuộn ngang ở 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))

    page.goto(BASE + "#/study/level-B1/fi-vi"); page.wait_for_selector(".flashcard"); card(page).click()
    page.screenshot(path="/tmp/shot-card.png")
    ctx.close()

    # --- Thiết bị KHÔNG hỗ trợ phát âm: ẩn nút
    ctx2 = b.new_context(viewport={"width": 390, "height": 800})
    ctx2.add_init_script("delete window.speechSynthesis; delete window.SpeechSynthesisUtterance;")
    pg = ctx2.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(BASE + "#/study/level-A1/fi-vi"); pg.wait_for_selector(".flashcard")
    check("Không hỗ trợ phát âm: ẩn nút Nghe", pg.locator("button[data-action=speak]").count() == 0)
    pg.goto(BASE + "#/level/A1"); pg.wait_for_selector(".words")
    check("Không hỗ trợ phát âm: ẩn 🔊 trong danh sách", pg.locator(".word [data-action=speak]").count() == 0)
    b.close()

check("Không có lỗi/cảnh báo console", not errors)
for e in errors: print("  console:", e)
server.shutdown()
sys.exit(1 if failures else 0)
