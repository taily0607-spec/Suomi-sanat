"""Kiểm thử giao diện bài kiểm tra trình độ (dùng bộ dữ liệu thật). Chạy: python3 -I tests/test_ui4.py"""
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
    page.on("dialog", lambda d: d.accept())
    page.goto(BASE); page.wait_for_selector(".today")
    page.click("a[href='#/placement']"); page.wait_for_selector("#placement-area .option")
    check("Câu 1/36", "Câu 1 / 36" in page.locator("#placement-area").inner_text())
    for i in range(36):
        page.wait_for_selector("#placement-area .option")
        if i % 3 == 0: page.click("[data-action='pl-unknown']")
        else: page.click(".option >> nth=0")
        page.click("#pl-next")
    page.wait_for_selector("text=Lộ trình gợi ý")
    txt = page.locator("#placement-area").inner_text()
    check("Có bảng kết quả 6 cấp", page.locator("#placement-area tbody tr").count() == 6)
    check("Có lộ trình và nút học", page.locator("#placement-area a.btn[href^='#/study/level-']").count() == 1)
    check("Không cuộn ngang 390px", page.evaluate("document.documentElement.scrollWidth <= 390"))
    page.click("[data-action='pl-mark-correct']")
    check("Báo đã loại từ", "Đã loại" in page.locator("#placement-area").inner_text())
    page.goto(BASE + "#/settings"); page.wait_for_selector("[data-action='reset-progress']")
    check("Cài đặt hiện nút hoàn tác", page.locator("[data-action='unmark-known']").count() == 1)
    page.click("[data-action='unmark-known']")
    page.wait_for_selector("text=Từ đã loại bằng bài kiểm tra trình độ: 0")
    check("Hoàn tác xong còn 0 từ", True)
    # --- Tự đọc và tự chuyển câu (trắc nghiệm)
    page.add_init_script("window.__spoken=[];window.SpeechSynthesisUtterance=function(t){this.text=t};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},speak(u){window.__spoken.push(u.text);(window.__langs=window.__langs||[]).push(u.lang)}}});")
    page.goto(BASE + "#/quiz/level-A1/fi-vi"); page.wait_for_selector(".option")
    page.reload(); page.wait_for_selector(".option")
    prompt = page.locator(".fc-text").inner_text()
    check("Tự đọc từ Phần Lan khi câu hỏi hiện ra", page.evaluate("window.__spoken.at(-1)") == prompt)
    page.evaluate("window.__spoken=[];window.__langs=[]")
    page.click(".option >> nth=0")
    langs = page.evaluate("window.__langs")
    check("Sau khi trả lời đọc cả giọng Phần Lan và Việt", langs[:2] == ["fi-FI", "vi-VN"])
    check("Báo đúng/sai ngay", page.locator(".feedback").count() == 1)
    page.wait_for_function("document.body.innerText.includes('Câu 2 /')", timeout=6000)
    check("Tự chuyển sang câu 2 không cần bấm Tiếp", True)
    page.goto(BASE + "#/settings"); page.wait_for_selector("[data-setting=autoNext]")
    page.select_option("[data-setting=autoNext]", "0")
    page.goto(BASE + "#/quiz/level-A1/fi-vi"); page.wait_for_selector(".option")
    page.click(".option >> nth=0"); page.wait_for_timeout(4000)
    check("Tắt tự chuyển: vẫn ở câu 1", "Câu 1 /" in page.locator("#practice-area").inner_text())
    check("Không có lỗi console", not errors)
    if errors: print(errors)
    b.close()
print("FAILED" if failures else "ALL OK")
raise SystemExit(1 if failures else 0)
