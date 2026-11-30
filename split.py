#!/usr/bin/env python3
"""One-time splitter: cut the artifact-side source (index.html) into src/ pieces.

Pieces are exact line-range slices of the source (bytes preserved), so
build.py can reassemble a byte-identical index.html by pure concatenation.
Split points follow the game's own section banners (/* ==== ... ==== */).

Split table derived for: GAME_VERSION 3.6.6-beta.39
  source: ts-spaces/sen-nomiyuzu-kurituka-b/index.html (16,056 lines)
Re-derive the table from the section banners when the source moves on.

Usage: python3 split.py [source-index.html]
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(
    "/home/hatch/workspace/ts-spaces/sen-nomiyuzu-kurituka-b/index.html")

data = SOURCE.read_bytes()
# Split into lines on b"\n" only, keeping the newline on each line.
raw = data.split(b"\n")
lines = [chunk + b"\n" for chunk in raw[:-1]]
if raw[-1]:
    lines.append(raw[-1])
assert b"".join(lines) == data
assert len(lines) == 16056, f"unexpected line count {len(lines)}"
assert b"3.6.6-beta.39" in data, "source is not beta.39"

# (relpath, first_line, last_line)  1-based, inclusive.
PIECES = [
    ("src/html/head.html",        1,    27),    # doctype..head script..<style>
    ("src/css/game.css",          28,   581),   # stylesheet body
    ("src/html/body.html",        582,  1401),  # </style>..body markup..<script>
    ("src/js/00-prelude.js",      1402, 1435),
    ("src/js/01-core-numbers.js", 1436, 1580),  # cost hooks / BigNumber / fmt
    ("src/js/02-definitions.js",  1581, 2281),  # trees, blessings, achievements defs
    ("src/js/03-state.js",        2282, 3582),  # state + layer states + save guard
    ("src/js/04-derived.js",      3583, 4343),  # derived values + production cache
    ("src/js/05-presentation.js", 4344, 4929),  # portrait / sound / toast / lines
    ("src/js/06-classic-layer.js", 4930, 5176), # vines&flowers / particles / stages
    ("src/js/07-achievements.js", 5177, 5324),
    ("src/js/08-shop-render.js",  5325, 6088),  # shop rendering + render standard
    ("src/js/09-tree-ascension.js", 6089, 7539),# ascension, trees, ceiling
    ("src/js/10-events.js",       7540, 7769),  # random events
    ("src/js/11-bees.js",         7770, 8411),  # bees & pollination
    ("src/js/12-orchard.js",      8412, 10108), # fruit & seeds, replant, garden UI
    ("src/js/13-soil.js",         10109, 10291),
    ("src/js/14-birds.js",        10292, 11280),# birds + bird phase + specialized
    ("src/js/15-vines2.js",       11281, 13069),# vines / vine2 quests & panel
    ("src/js/16-dig.js",          13070, 13572),# excavation & equipment
    ("src/js/17-meta-ui.js",      13573, 14586),# stats / refresh / click / wiki / help / settings
    ("src/js/18-save-offline.js", 14587, 15104),# save UI + offline progress
    ("src/js/19-debug-api.js",    15105, 15857),# debug snapshot + cost API
    ("src/js/20-boot-loop.js",    15858, 16053),# init + main loop
    ("src/html/tail.html",        16054, 16056),# </script></body></html>
]

manifest = []
total = 0
for rel, first, last in PIECES:
    chunk = b"".join(lines[first - 1:last])
    out = HERE / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(chunk)
    manifest.append(rel)
    total += len(chunk)
    print(f"{rel:32s} lines {first:>6}-{last:<6} bytes {len(chunk):>8}")
assert total == len(data), f"total {total} != source {len(data)}"

(HERE / "manifest.json").write_text(
    json.dumps({"source": "ts-spaces/sen-nomiyuzu-kurituka-b/index.html"
                         " (GAME_VERSION 3.6.6-beta.39)",
                "pieces": manifest}, indent=2),
    encoding="utf-8")
print("pieces:", len(manifest), "total bytes:", total)
