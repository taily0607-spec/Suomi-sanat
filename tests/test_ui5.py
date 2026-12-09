"""Kiểm thử giao diện mục Ngữ pháp A0–C2. Chạy: python3 -I tests/test_ui5.py"""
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
    check("Trang chủ có liên kết Ngữ pháp Mestari", page.locator("a[href='#/mestari']").count() >= 1)
    page.goto(BASE + "#/study"); page.wait_for_selector(".today")
    check("Trang Học có liên kết Ngữ pháp Mestari", page.locator("a[href='#/mestari']").count() == 1)
    page.goto(BASE + "#/grammar"); page.wait_for_selector(".row-card")
    check("Đường dẫn cũ #/grammar mở danh sách Mestari", page.locator(".row-card").count() == 3)
    check("Không cuộn ngang 390px (danh sách)", page.evaluate("document.documentElement.scrollWidth <= 390"))
    page.click("a[href='#/mestari/1']"); page.wait_for_selector(".gram-topic")
    n = page.locator(".gram-topic").count()
    check("Quyển 1 có ít nhất 3 chủ điểm", n >= 3)
    page.click(".gram-topic >> nth=0 >> summary")
    check("Mở chủ điểm hiện bảng chia", page.locator(".gram-topic >> nth=0 >> .gram-table").first.is_visible())
    check("Không cuộn ngang 390px (chủ điểm)", page.evaluate("document.documentElement.scrollWidth <= 390"))
    page.click(".gram-topic >> nth=0 >> .gram-opt >> nth=0")
    check("Bấm đáp án hiện đúng/sai", page.locator(".gram-topic >> nth=0 >> .gram-opt.ok").count() == 1)
    page.click(".gram-topic >> nth=0 >> [data-action='gram-done']")
    check("Đánh dấu đã học cập nhật số đếm", f"1 / {n}" in page.locator(".gram-count").inner_text())
    page.wait_for_timeout(400)
    page.reload(); page.wait_for_selector(".gram-topic")
    check("Tiến độ ngữ pháp còn sau khi tải lại", f"1 / {n}" in page.locator(".gram-count").inner_text())
    page.goto(BASE + "#/mestari/9"); page.wait_for_selector(".empty")
    check("Quyển không tồn tại báo thân thiện", "Không có cấp độ này" in page.locator("#view").inner_text())
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
