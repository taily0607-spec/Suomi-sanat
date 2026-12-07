"""Kiểm thử Radio từ vựng với giọng đọc giả lập. Chạy: python3 -I tests/test_ui8.py"""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
BASE = f"http://127.0.0.1:{server.server_address[1]}/index.html"
threading.Thread(target=server.serve_forever, daemon=True).start()
errors, failures = [], []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: failures.append(name)

FAKE = """
window.__said = [];
window.SpeechSynthesisUtterance = function(t){ this.text = t; };
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices(){ return []; }, cancel(){}, speak(u){ window.__said.push([u.lang, u.text]); setTimeout(() => u.onend && u.onend(), 50); } } });
"""
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_context(viewport={"width": 390, "height": 800}).new_page()
    page.add_init_script(FAKE)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE); page.wait_for_selector(".today")
    check("Trang chủ có liên kết Radio", page.locator("a[href='#/radio']").count() >= 1)
    page.goto(BASE + "#/radio"); page.wait_for_selector("#radio-toggle")
    page.select_option("#radio-guess", "2")
    page.click("#radio-toggle")
    check("Nút đổi thành Dừng", "Dừng" in page.locator("#radio-toggle").inner_text())
    page.wait_for_timeout(3000)
    said = page.evaluate("window.__said")
    check("Đọc tiếng Phần Lan trước", len(said) >= 1 and said[0][0] == "fi-FI")
    check("Sau đó đọc tiếng Việt", len(said) >= 2 and said[1][0] == "vi-VN")
    check("Hiện nghĩa tiếng Việt", page.locator(".radio-vi.muted").count() == 0)
    page.click("#radio-toggle")
    n = len(page.evaluate("window.__said")); page.wait_for_timeout(3500)
    check("Dừng thì không đọc thêm", len(page.evaluate("window.__said")) == n)
    page.select_option("#radio-level", "B2")
    page.reload(); page.wait_for_selector("#radio-level")
    check("Cài đặt cấp độ được giữ", page.locator("#radio-level").input_value() == "B2")
    check("Không cuộn ngang 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
