"""Cập nhật service worker (sw.js) theo các tệp hiện có.
  python3 tools/release.py          # ghi lại VERSION + danh sách tệp cần lưu offline
  python3 tools/release.py --check  # chỉ kiểm tra sw.js còn khớp không (mã thoát 1 nếu lỗi thời)
Chạy lệnh này MỖI LẦN sửa mã nguồn/dữ liệu trước khi triển khai, để điện thoại nhận bản cập nhật."""
import hashlib, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SW = os.path.join(ROOT, "sw.js")
EXT = {".html", ".css", ".js", ".json", ".webmanifest", ".png", ".svg"}
SKIP_DIRS = {"tests", "tools", ".git", "node_modules"}
SKIP_FILES = {"sw.js", "package.json"}

def collect():
    files = []
    for base, dirs, names in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith("."))
        for n in sorted(names):
            rel = os.path.relpath(os.path.join(base, n), ROOT).replace(os.sep, "/")
            if n in SKIP_FILES or os.path.splitext(n)[1] not in EXT:
                continue
            files.append(rel)
    return files

def build_block():
    files = collect()
    h = hashlib.sha256()
    for f in files:
        h.update(f.encode()); h.update(open(os.path.join(ROOT, f), "rb").read())
    version = "fv-" + h.hexdigest()[:10]
    core = ",\n".join(f"  '{f}'" for f in files)
    return f"// BEGIN-GENERATED\nconst VERSION = '{version}';\nconst CORE = [\n{core},\n];\n// END-GENERATED"

def main():
    src = open(SW, encoding="utf-8").read()
    new_block = build_block()
    updated = re.sub(r"// BEGIN-GENERATED.*?// END-GENERATED", lambda m: new_block, src, flags=re.S)
    if "--check" in sys.argv:
        if updated != src:
            print("sw.js đã lỗi thời: chạy `python3 tools/release.py`"); sys.exit(1)
        print("sw.js khớp với các tệp hiện tại"); return
    open(SW, "w", encoding="utf-8").write(updated)
    print(re.search(r"const VERSION = '(.*?)'", updated).group(0), "-", updated.count("\n  '"), "tệp được lưu offline")

main()
