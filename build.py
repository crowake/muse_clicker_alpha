#!/usr/bin/env python3
"""Bundle the split sources back into a single index.html.

Pure concatenation of the pieces listed in manifest.json, in order.
No transformation of any kind: if the pieces are unmodified, the output
is byte-identical to the source they were split from.

Usage: python3 build.py [output.html]   (default: dist/index.html)
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
manifest = json.loads((HERE / "manifest.json").read_text(encoding="utf-8"))
out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "dist" / "index.html"

parts = []
for rel in manifest["pieces"]:
    parts.append((HERE / rel).read_bytes())
out_path.parent.mkdir(parents=True, exist_ok=True)
out_path.write_bytes(b"".join(parts))
print(f"wrote {out_path} ({out_path.stat().st_size} bytes) "
      f"from {len(parts)} pieces")
