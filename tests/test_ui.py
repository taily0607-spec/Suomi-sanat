"""Kiểm thử giao diện thật bằng trình duyệt headless (Playwright).
Chạy:  python3 tests/test_ui.py   (từ thư mục gốc dự án)
"""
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
Handler = functools.partial(Quiet, directory=ROOT)
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{port}/index.html"

errors, failures = [], []

def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond:
        failures.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 800}, color_scheme="light")
    page.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE)
    page.wait_for_selector(".level-card")
    check("Trang chủ hiển thị 6 thẻ cấp độ", page.locator(".level-card").count() == 6)
    check("Trang chủ nêu 30 từ", "30" in page.locator(".hero-stat").inner_text())

    page.click("a.level-card[href='#/level/A1']")
    page.wait_for_selector(".words")
    check("Cấp độ A1 có 5 từ", page.locator(".word").count() == 5)
    check("Có từ 'kiitos'", page.locator(".word-fi", has_text="kiitos").count() == 1)
    check("Tiêu đề trang cập nhật", "A1" in page.title())

    page.goto(BASE + "#/topics")
    page.wait_for_selector(".topic-icon")
    check("Trang chủ đề có 11 chủ đề", page.locator(".topic-icon").count() == len(json.load(open(os.path.join(ROOT, "data", "topics.json"), encoding="utf-8"))))

    page.goto(BASE + "#/topic/greetings")
    page.wait_for_selector(".words")
    check("Chủ đề 'Chào hỏi' có 2 từ", page.locator(".word").count() == 2)
    page.click(".word-example summary >> nth=0")
    check("Câu ví dụ mở được", page.locator(".word-example[open]").count() == 1)

    page.goto(BASE + "#/level/Z9")
    page.wait_for_selector(".empty")
    check("Cấp độ sai -> trang không tìm thấy", "Không tìm thấy" in page.locator(".empty").inner_text())
    page.goto(BASE + "#/khong-co")
    page.wait_for_selector(".empty")
    check("Đường dẫn sai -> trang không tìm thấy", page.locator("main .btn").count() == 1)

    page.goto(BASE + "#/settings")
    page.wait_for_selector(".segmented")
    check("Mặc định theme sáng", page.evaluate("document.documentElement.dataset.theme") == "light")
    page.click("button[data-value=dark]")
    check("Bấm Tối -> theme tối", page.evaluate("document.documentElement.dataset.theme") == "dark")
    check("Nút Tối được đánh dấu", page.locator("button[data-value=dark].active").count() == 1)
    page.reload()
    page.wait_for_selector(".segmented")
    check("Theme tối được giữ sau khi tải lại", page.evaluate("document.documentElement.dataset.theme") == "dark")
    page.click("button[data-value=light]")
    check("Quay lại theme sáng", page.evaluate("document.documentElement.dataset.theme") == "light")

    page.click("#nav a[data-nav=home]")
    page.wait_for_selector(".level-card")
    check("Thanh điều hướng đánh dấu mục hiện tại", page.locator("#nav a.active").get_attribute("data-nav") == "home")
    check("Không cuộn ngang trên màn 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))

    page.screenshot(path=os.path.join(ROOT, "tests", "shot-home.png"))
    page.goto(BASE + "#/level/B2")
    page.wait_for_selector(".words")
    page.emulate_media(color_scheme="dark")
    page.evaluate("localStorage.setItem('fv-theme','dark')")
    page.reload()
    page.wait_for_selector(".words")
    page.screenshot(path=os.path.join(ROOT, "tests", "shot-b2-dark.png"))
    browser.close()

check("Không có lỗi/cảnh báo trong console", not errors)
for e in errors:
    print("  console:", e)
server.shutdown()
sys.exit(1 if failures else 0)
