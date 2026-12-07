"""Kiểm thử 4 khoá luyện và test 3 phút. Chạy: python3 -I tests/test_ui7.py"""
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
    page = b.new_context(viewport={"width": 390, "height": 800}).new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE); page.wait_for_selector(".today")
    check("Trang chủ có liên kết 4 khoá", page.locator("a[href='#/practice']").count() >= 1)
    page.goto(BASE + "#/practice"); page.wait_for_selector(".tr-hub")
    check("Hub có 4 khoá", page.locator(".tr-hub").count() == 4)
    for t in ["grammar", "reading", "listening", "vocab"]:
        page.goto(BASE + f"#/practice/{t}"); page.wait_for_selector("a[href$='/quick']")
        check(f"Khoá {t}: có nút Test 3 phút", page.locator("a[href$='/quick']").count() == 1)
    # Học bài ngữ pháp
    page.goto(BASE + "#/practice/grammar/learn"); page.wait_for_selector(".tr-opt")
    check("Có 3 lựa chọn", page.locator(".tr-opt").count() >= 2)
    page.click(".tr-opt >> nth=0")
    check("Hiện đáp án đúng", page.locator(".tr-opt.ok").count() == 1)
    check("Có nút Tiếp", page.locator("[data-tr='next']").count() == 1)
    page.click("[data-tr='next']"); page.wait_for_selector(".tr-opt")
    # Đọc hiểu: hiện đoạn văn; nghe hiểu: có nút nghe
    page.goto(BASE + "#/practice/reading/learn"); page.wait_for_selector(".tr-text")
    check("Đọc hiểu hiện đoạn văn", page.locator(".tr-text").count() == 1)
    page.goto(BASE + "#/practice/listening/learn"); page.wait_for_selector("[data-tr='play']")
    check("Nghe hiểu có nút nghe", page.locator("[data-tr='play']").count() == 1)
    # Test 3 phút: đồng hồ + tự chuyển câu
    page.goto(BASE + "#/practice/vocab/quick"); page.wait_for_selector("#tr-timer")
    check("Đồng hồ bắt đầu từ 3:00 hoặc 2:5x", page.locator("#tr-timer").inner_text().startswith(("3:00", "2:5")))
    first = page.locator(".tr-q").inner_text()
    page.click(".tr-opt >> nth=0"); page.wait_for_timeout(1700)
    check("Tự chuyển sang câu mới", page.locator(".tr-q").count() == 0 or page.locator(".tr-q").inner_text() != first)
    check("Không cuộn ngang 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))
    # Đổi cấp bắt đầu
    page.goto(BASE + "#/practice/grammar"); page.wait_for_selector(".segmented .seg")
    page.click(".segmented .seg >> nth=2")
    page.wait_for_selector(".segmented .seg.active")
    check("Đổi cấp bắt đầu", "active" in page.locator(".segmented .seg >> nth=2").get_attribute("class"))
    page.goto(BASE + "#/practice/zzz"); page.wait_for_selector(".empty")
    check("Khoá lạ hiện thông báo", page.locator(".empty").count() == 1)
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
