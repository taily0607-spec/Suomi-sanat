"""Cập nhật số liệu trong PROJECT_STATE.md/README/package.json sau mỗi lô. Chạy: python3 tools/checkpoint.py <phiên_bản> <tệp_lô_kế_tiếp>"""
import collections, glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ver, nxt = sys.argv[1], sys.argv[2]
w = []
for p in glob.glob(os.path.join(ROOT, "data/packs/*.json")): w += json.load(open(p, encoding="utf-8"))["words"]
lv = dict(sorted(collections.Counter(x["level"] for x in w).items()))
topics = len(json.load(open(os.path.join(ROOT, "data/topics.json"), encoding="utf-8")))
n = len(w); left = max(0, 6000 - n)
lvtxt = ", ".join(f"{k} {v}" for k, v in lv.items())
p = os.path.join(ROOT, "PROJECT_STATE.md"); s = open(p, encoding="utf-8").read()
s = re.sub(r"Phiên bản \*\*[\d.]+\*\*", f"Phiên bản **{ver}**", s, count=1)
s = re.sub(r"## Từ vựng: .*", f"## Từ vựng: {n} từ, {topics} chủ đề (xem các tệp tools/wordlists/*.txt)", s, count=1)
s = re.sub(r"Còn thiếu khoảng \d+ từ[^\n]*", f"Còn thiếu khoảng {left} từ. Tệp lô kế tiếp: {nxt}. Phân bố cấp độ hiện tại: {lvtxt}. Ưu tiên B2, C1, C2 (mỗi cấp cần ~1000+), bổ sung B1 nếu còn thiếu.", s, count=1)
open(p, "w", encoding="utf-8").write(s)
d = json.load(open(os.path.join(ROOT, "package.json"))); d["version"] = ver
json.dump(d, open(os.path.join(ROOT, "package.json"), "w"), indent=2); open(os.path.join(ROOT, "package.json"), "a").write("\n")
p = os.path.join(ROOT, "README.md"); s = open(p, encoding="utf-8").read()
open(p, "w", encoding="utf-8").write(re.sub(r"\*\*v[\d.]+\*\*", f"**v{ver}**", s, count=1))
print(n, "từ;", lvtxt)
