"""Tạo các pack từ vựng từ tệp văn bản trong tools/wordlists/*.txt.  Chạy: python3 tools/build_packs.py
Định dạng tệp: dòng @pack <tên>, @prefix <tiền tố ID>, @desc <mô tả>, @topic id|tên|icon (chủ đề mới),
  #<chủ_đề> (đổi chủ đề hiện tại), và mỗi từ một dòng:  fi|vi|loại|cấp   (loại: n v a d p x m r; cấp: A1–C2)
QUY TẮC AN TOÀN: ID dạng <tiền tố>-001, 002... theo THỨ TỰ DÒNG. Chỉ được THÊM từ vào CUỐI tệp; không xóa/chèn/đổi thứ tự,
nếu không ID đổi và tiến độ học của người dùng bị lệch. Từ (fi) trùng với tệp trước hoặc bộ mẫu sẽ bị bỏ qua và được báo lại."""
import glob, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POS = {"n": "danh từ", "v": "động từ", "a": "tính từ", "d": "trạng từ", "p": "cụm từ", "x": "danh từ riêng", "m": "số từ", "r": "đại từ"}
LEVELS = {"A1", "A2", "B1", "B2", "C1", "C2"}
rd = lambda p: json.load(open(os.path.join(ROOT, p), encoding="utf-8"))
seen = {w["fi"].lower() for w in rd("data/packs/sample-30.json")["words"]}
topics = rd("data/topics.json"); topic_ids = {t["id"] for t in topics}
index = rd("data/index.json"); errors = []
for path in sorted(glob.glob(os.path.join(ROOT, "tools/wordlists/*.txt"))):
    name = os.path.basename(path); meta = {}; words = []; topic = None; skipped = []; n = 0
    for no, line in enumerate(open(path, encoding="utf-8").read().splitlines(), 1):
        line = line.rstrip()
        if not line: continue
        if line.startswith("@topic "):
            tid, vi, icon = line[7:].split("|")
            if tid not in topic_ids: topics.append({"id": tid, "vi": vi, "icon": icon}); topic_ids.add(tid)
        elif line.startswith("@"):
            k, _, v = line[1:].partition(" "); meta[k] = v.strip()
        elif line.startswith("#"):
            topic = line[1:].strip()
            if topic not in topic_ids: errors.append(f"{name}:{no}: chủ đề chưa khai báo '{topic}'")
        else:
            parts = line.split("|")
            if len(parts) != 4: errors.append(f"{name}:{no}: cần 4 cột, có {len(parts)}: {line}"); continue
            fi, vi, pos, level = (x.strip() for x in parts)
            if pos not in POS: errors.append(f"{name}:{no}: loại từ lạ '{pos}'"); continue
            if level not in LEVELS: errors.append(f"{name}:{no}: cấp độ lạ '{level}'"); continue
            if not fi or not vi or not topic: errors.append(f"{name}:{no}: thiếu dữ liệu: {line}"); continue
            if fi.lower() in seen: skipped.append(fi); n += 1; continue   # vẫn tăng số thứ tự để ID ổn định
            seen.add(fi.lower()); n += 1
            words.append({"id": f"{meta['prefix']}-{n:03d}", "fi": fi, "vi": vi, "pos": POS[pos], "level": level, "topic": topic})
    out = {"pack": meta["pack"], "description": meta.get("desc", ""), "words": words}
    json.dump(out, open(os.path.join(ROOT, f"data/packs/{meta['pack']}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    rel = f"packs/{meta['pack']}.json"
    if rel not in index["packs"]: index["packs"].append(rel)
    print(f"{name}: {len(words)} từ" + (f" (bỏ {len(skipped)} từ trùng: {', '.join(skipped)})" if skipped else ""))
if errors: print("\n".join(errors)); sys.exit(1)
json.dump(topics, open(os.path.join(ROOT, "data/topics.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump(index, open(os.path.join(ROOT, "data/index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
