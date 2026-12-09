"""Kiểm thử đa ngôn ngữ giao diện. Chạy: python3 -I tests/test_ui9.py"""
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

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 800})
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE); page.wait_for_selector(".today")
    check("Mặc định là tiếng Việt", "Trang chủ" in page.locator("#nav").inner_text())
    check("Có ô chọn ngôn ngữ", page.locator("#lang-select option").count() == 6)
    page.select_option("#lang-select", "ru"); page.wait_for_selector(".today")
    page.wait_for_timeout(300)
    nav = page.locator("#nav").inner_text()
    check("Điều hướng đã dịch sang tiếng Nga", "Главная" in nav and "Trang chủ" not in nav)
    check("Trang chủ đã dịch", "Повторение на сегодня" in page.locator("#view").inner_text())
    import json
    n_tr = len(json.load(open("data/i18n/ru.json", encoding="utf8"))["words"])  # số từ đã có nghĩa tiếng Nga
    check(f"Từ vựng chỉ hiện từ có bản dịch ({n_tr})", int(page.evaluate("document.querySelector('.hero-stat strong').textContent")) == n_tr)
    page.goto(BASE + "#/level/A1"); page.wait_for_selector(".word")
    page.wait_for_timeout(300)
    check("Nghĩa từ bằng tiếng Nga", "собака" in page.locator("#view").inner_text() or "вода" in page.locator("#view").inner_text())
    check("Chữ Phần Lan giữ nguyên", "koira" in page.locator("#view").inner_text().lower() or "vesi" in page.locator("#view").inner_text().lower())
    page.select_option("#lang-select", "ar"); page.wait_for_selector(".word"); page.wait_for_timeout(300)
    check("Tiếng Ả Rập đặt hướng RTL", page.evaluate("document.documentElement.dir") == "rtl")
    check("Không cuộn ngang 390px (RTL)", page.evaluate("document.documentElement.scrollWidth <= 390"))
    page.select_option("#lang-select", "vi"); page.wait_for_selector(".word"); page.wait_for_timeout(300)
    check("Quay lại tiếng Việt", page.evaluate("document.documentElement.dir") == "ltr" and "Trang chủ" in page.locator("#nav").inner_text())
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
