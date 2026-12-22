"""檢查 data/ 的格式：python3 tools/check.py"""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parent.parent / "data"
bad, n = [], 0
for s in json.loads((R / "index.json").read_text())["subjects"]:
    for c in s["chapters"]:
        if not c.get("ready") or c.get("nat"): continue
        d = R / s["id"]
        if c.get('notes') is not False and not (d / f'{c["id"]}.notes.txt').exists(): bad.append(f'缺少 {c["id"]}.notes.txt')
        ids = set()
        for q in json.loads((d / f'{c["id"]}.questions.json').read_text()):
            n += 1
            if q.get("accept"):
                ids.add(q["id"]); continue
            a = q["answer"] if isinstance(q["answer"], list) else [q["answer"]]
            if q["id"] in ids: bad.append(f'題號重複 {q["id"]}')
            ids.add(q["id"])
            if (not a and not q.get("void")) or any(not 0 <= i < len(q["options"]) for i in a): bad.append(f'答案超出範圍 {q["id"]}')
            if not q.get('void') and len(set(q["options"])) != len(q["options"]): bad.append(f'選項重複 {q["id"]}')
        for f in c.get("figures", []):
            j = json.loads((d / f"{f}.figure.json").read_text())
            if not (d / j["image"]).exists(): bad.append(f'缺少圖檔 {j["image"]}')
            if any(not (0 <= l["x"] <= 100 and 0 <= l["y"] <= 100) for l in j["labels"]): bad.append(f"標籤位置超出範圍 {f}")
print("\n".join(bad) or f"通過，共 {n} 題"); sys.exit(bool(bad))
