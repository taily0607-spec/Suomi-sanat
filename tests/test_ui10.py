"""Kiểm thử giao diện ngữ pháp Suomen mestari ở 6 ngôn ngữ. Chạy: python3 -I tests/test_ui10.py"""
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
    page.goto(BASE + "#/grammar"); page.wait_for_selector(".gram-topic, .list")
    check("Trang ngữ pháp có nút Suomen mestari", page.locator("a[href='#/mestari']").count() == 1)
    page.goto(BASE + "#/mestari"); page.wait_for_selector(".list")
    check("Danh sách ba quyển", page.locator(".list .row-card").count() == 3)
    page.goto(BASE + "#/mestari/1"); page.wait_for_selector(".gram-topic")
    check("Quyển 1 có 3 chủ điểm", page.locator(".gram-topic").count() == 3)
    page.locator(".gram-topic summary").first.click()
    check("Bảng chia hiển thị", page.locator(".gram-topic[open] .gram-table").count() >= 1)
    check("Tiếng Việt: giải thích gốc", "Sáu loại động từ" in page.locator("#view").inner_text())
    ok = page.locator(".gram-topic[open] .gram-opt[data-ok]").first
    ok.click()
    check("Chọn đáp án đúng được đánh dấu", "ok" in (ok.get_attribute("class") or "") or "correct" in (ok.get_attribute("class") or ""))
    page.locator(".gram-topic[open] [data-action='gram-done']").first.click()
    check("Đánh dấu đã học", page.locator(".gram-topic.is-done").count() == 1)
    for code, marker in [("ru", "Шесть типов"), ("et", "Kuus verbityypi"), ("uk", "Шість типів"), ("en", "six verb types"), ("ar", "أنواع الأفعال")]:
        page.goto(BASE + "#/mestari/1"); page.wait_for_selector(".gram-topic")
        page.select_option("#lang-select", code); page.wait_for_selector(".gram-topic"); page.wait_for_timeout(300)
        page.goto(BASE + "#/mestari/1"); page.wait_for_selector(".gram-topic"); page.wait_for_timeout(200)
        txt = page.locator("#view").inner_text()
        check(f"[{code}] tiêu đề đã dịch", marker.lower() in txt.lower())
        check(f"[{code}] không còn chữ Việt trong trang", not any(ch in txt for ch in "ăơưđạảấầ"))
        page.locator(".gram-topic summary").nth(1).click(); page.wait_for_timeout(150)
        check(f"[{code}] không cuộn ngang 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))
    check("Tiếng Ả Rập đặt hướng RTL", page.evaluate("document.documentElement.dir") == "rtl")
    page.select_option("#lang-select", "vi"); page.wait_for_selector(".gram-topic")
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
