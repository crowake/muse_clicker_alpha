#!/usr/bin/env python3
"""HISTORICAL (2026-11-30): the repo was restructured into a runnable
web-project form (root index.html + finer functional splits). The pieces
this script produced no longer exist in that form; kept as the record of
the original split. See README.md and alpha-repo-prod-build-2026-11-30.md.

One-time splitter: cut the artifact-side source (index.html) into src/ pieces.

Pieces are exact line-range slices of the source (bytes preserved), so
build.py can reassemble a byte-identical index.html by pure concatenation.
Split points follow the game's own section banners (/* ==== ... ==== */).

Split table derived for: GAME_VERSION 3.6.6-beta.40
  source: ts-spaces/sen-nomiyuzu-kurituka-b/index.html (16,616 lines)
Re-derive the table from the section banners when the source moves on.
(beta.39 -> beta.40: boundaries re-derived the same way; only the line
numbers moved — css, body markup and 17-meta-ui grew with the help
accordion restructure, everything else kept its anchors.)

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
assert len(lines) == 16616, f"unexpected line count {len(lines)}"
assert b"3.6.6-beta.40" in data, "source is not beta.40"

# (relpath, first_line, last_line)  1-based, inclusive.
PIECES = [
    ("src/html/head.html",        1,    27),    # doctype..head script..<style>
    ("src/css/game.css",          28,   613),   # stylesheet body
    ("src/html/body.html",        614,  1906),  # </style>..body markup..<script>
    ("src/js/00-prelude.js",      1907, 1940),
    ("src/js/01-core-numbers.js", 1941, 2085),  # cost hooks / BigNumber / fmt
    ("src/js/02-definitions.js",  2086, 2786),  # trees, blessings, achievements defs
    ("src/js/03-state.js",        2787, 4087),  # state + layer states + save guard
    ("src/js/04-derived.js",      4088, 4848),  # derived values + production cache
    ("src/js/05-presentation.js", 4849, 5434),  # portrait / sound / toast / lines
    ("src/js/06-classic-layer.js", 5435, 5681), # vines&flowers / particles / stages
    ("src/js/07-achievements.js", 5682, 5829),
    ("src/js/08-shop-render.js",  5830, 6593),  # shop rendering + render standard
    ("src/js/09-tree-ascension.js", 6594, 8044),# ascension, trees, ceiling
    ("src/js/10-events.js",       8045, 8274),  # random events
    ("src/js/11-bees.js",         8275, 8916),  # bees & pollination
    ("src/js/12-orchard.js",      8917, 10613), # fruit & seeds, replant, garden UI
    ("src/js/13-soil.js",         10614, 10796),
    ("src/js/14-birds.js",        10797, 11785),# birds + bird phase + specialized
    ("src/js/15-vines2.js",       11786, 13574),# vines / vine2 quests & panel
    ("src/js/16-dig.js",          13575, 14077),# excavation & equipment
    ("src/js/17-meta-ui.js",      14078, 15146),# stats / refresh / click / wiki / help / settings
    ("src/js/18-save-offline.js", 15147, 15664),# save UI + offline progress
    ("src/js/19-debug-api.js",    15665, 16417),# debug snapshot + cost API
    ("src/js/20-boot-loop.js",    16418, 16613),# init + main loop
    ("src/html/tail.html",        16614, 16616),# </script></body></html>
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
                         " (GAME_VERSION 3.6.6-beta.40)",
                "pieces": manifest}, indent=2),
    encoding="utf-8")
print("pieces:", len(manifest), "total bytes:", total)
