"""画面で使う文字だけに絞った書体を作る（設計書9.4）。
使い方: python3 tools/make-font.py DotGothic16-Regular.ttf   （要: pip install fonttools brotli）
元の書体: https://github.com/google/fonts/tree/main/ofl/dotgothic16
文字の一覧は fonts/chars.txt に書き出す。抜けの検査は node tools/release.mjs が行う。"""
import json, subprocess, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
chars = json.loads(subprocess.check_output(["node", str(root / "tools/release.mjs"), "--chars"]))
source = sys.argv[1]
cmap = TTFont(source).getBestCmap()
missing = [c for c in chars if ord(c) not in cmap]
if missing:
    sys.exit("元の書体にない文字があります: " + " ".join(f"{c}(U+{ord(c):04X})" for c in missing))
out = root / "fonts/DotGothic16-ikinuki.woff2"
out.parent.mkdir(exist_ok=True)
subset.main([source, "--text=" + "".join(chars), "--flavor=woff2", "--layout-features=", f"--output-file={out}"])
made = TTFont(out).getBestCmap()
assert all(ord(c) in made for c in chars)
(root / "fonts/chars.txt").write_text("".join(chars) + "\n", encoding="utf-8")
print(f"{len(chars)}文字、{out.stat().st_size / 1024:.0f}KB")
