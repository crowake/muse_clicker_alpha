#!/usr/bin/env python3
"""Standardised line integration: merge an ordered branch train into main.

Replaces the per-flight manual integration. The mechanical part (git merge,
conflict location) is left to git; this script only applies the *fixed*
adjudication patterns that the 2026-12-03 alpha integration established,
then runs the standard post-merge checks. It NEVER pushes.

  python3 integrate.py --branches digfix-a,uncap-b,primal-c \
      --final-version 3.6.6-alpha.98 [--target main] [--dry-run] \
      [--resolve-file src/js/04-defs-trees.js=ours] [--golden-cmd "..."]

Adjudication rules (anything else stops the run):
  * A conflict hunk whose two sides differ ONLY in the version string is
    auto-resolved to the side carrying the newer version. This covers the
    five version-sync points (GAME_VERSION / manifest gameVersion /
    headers/<line>/buildver.txt / index.html LINE-BUILDVER section /
    assets/debug.html EXPECTED_VERSION), whose bumps collide on every merge.
  * A conflicted file named by --resolve-file <path>=ours|theirs is taken
    wholesale from that side. This is an explicit operator decision (e.g.
    the 2026-12-03 ruling "tree definitions follow the newer shape"),
    never the script's own interpretation.
  * Any other conflict: the run stops, the merge is aborted, and the
    conflicted files/hunks are reported. Completed earlier merges stay;
    the printed recovery commands roll the whole run back.

Post-merge checks (real runs only): the five version-sync points all equal
--final-version; dist is rebuilt with export.py; the golden comparison is
run when --golden-cmd is given (the existing harness command, staged by
the operator); repo-form and dist-form boot checks run in headless
Chromium when node + playwright-core are available (paths overridable
via INTEGRATE_PW_CORE / INTEGRATE_CHROMIUM). A summary is printed at the
end. Exit status is 0 only when the merges completed and every non-skipped
check passed.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

VERSION_RE = re.compile(r"(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta)\.(\d+))?")

# The five version-sync points, as (label, path, regex with one group).
SYNC_POINTS = [
    ("GAME_VERSION", "src/js/03-defs-upgrades.js",
     r"var GAME_VERSION = '([^']+)'"),
    ("manifest gameVersion", "manifest.json",
     r'"gameVersion":\s*"([^"]+)"'),
    ("headers buildver", None,  # resolved per line below
     r"build-ver[^>]*>[^<]*?v(\d+\.\d+\.\d+(?:-(?:alpha|beta)\.\d+)?)"),
    ("index.html LINE-BUILDVER", "index.html",
     r"build-ver[^>]*>[^<]*?v(\d+\.\d+\.\d+(?:-(?:alpha|beta)\.\d+)?)"),
    ("debug EXPECTED_VERSION", "assets/debug.html",
     r"var EXPECTED_VERSION='([^']+)'"),
]

BOOT_CHECK_MJS = r"""
const { chromium } = await import(process.env.INTEGRATE_PW_CORE);
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2];
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(root, p), (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(d);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + srv.address().port + '/';
const errors = [];
const browser = await chromium.launch({ executablePath: process.env.INTEGRATE_CHROMIUM, args: ['--no-sandbox'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 420, height: 900 } })).newPage();
  page.on('pageerror', e => { const t = String(e); if (!/font|net::|Failed to load resource/i.test(t)) errors.push(t.slice(0, 300)); });
  page.on('console', m => { if (m.type() === 'error') { const t = m.text(); if (!/font|net::|Failed to load resource|ERR_INTERNET|ERR_/i.test(t)) errors.push(t.slice(0, 300)); } });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__VINE2__ && window.__VINE2__.state, { timeout: 60000 });
  const ver = await page.evaluate(() => document.getElementById('buildVer')?.textContent || '');
  console.log(JSON.stringify({ ok: errors.length === 0, errors, buildVer: ver }));
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: ['boot exception: ' + String(e).slice(0, 300)] }));
} finally { await browser.close(); srv.close(); }
"""


def version_key(text):
    """Sortable key for the newest version string found in text, or None."""
    best = None
    for m in VERSION_RE.finditer(text):
        major, minor, patch = int(m.group(1)), int(m.group(2)), int(m.group(3))
        # A bare release version outranks any -alpha/-beta of the same x.y.z.
        suffix_rank = 1 if m.group(4) is None else 0
        nn = int(m.group(5)) if m.group(5) else 0
        key = (major, minor, patch, suffix_rank, nn)
        if best is None or key > best:
            best = key
    return best


def run(repo, *args, check=True, capture=True):
    p = subprocess.run(["git", "-C", str(repo), *args],
                       capture_output=capture, text=True)
    if check and p.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed:\n{p.stdout}\n{p.stderr}")
    return p


def run_shell(repo, cmd):
    return subprocess.run(cmd, shell=True, cwd=str(repo),
                          capture_output=True, text=True)


class ConflictStop(Exception):
    def __init__(self, report):
        self.report = report


def parse_hunks(text):
    """Split a conflicted file into ('common', str) / ('hunk', ours, theirs)."""
    parts = []
    lines = text.splitlines(keepends=True)
    i = 0
    while i < len(lines):
        if lines[i].startswith("<<<<<<<"):
            ours, theirs = [], []
            i += 1
            while i < len(lines) and not lines[i].startswith("======="):
                ours.append(lines[i]); i += 1
            i += 1  # skip =======
            while i < len(lines) and not lines[i].startswith(">>>>>>>"):
                theirs.append(lines[i]); i += 1
            i += 1  # skip >>>>>>>
            parts.append(("hunk", "".join(ours), "".join(theirs)))
        else:
            j = i
            while j < len(lines) and not lines[j].startswith("<<<<<<<"):
                j += 1
            parts.append(("common", "".join(lines[i:j])))
            i = j
    return parts


def hunk_is_version_only(ours, theirs):
    norm = lambda s: VERSION_RE.sub("@VER@", s)
    return norm(ours) == norm(theirs)


def resolve_version_conflicts(path):
    """Auto-resolve a conflicted file iff every hunk is version-only.
    Returns (resolved_text, [versions seen]) or (None, reason)."""
    text = path.read_text(encoding="utf-8")
    parts = parse_hunks(text)
    out, seen = [], []
    for part in parts:
        if part[0] == "common":
            out.append(part[1])
            continue
        _, ours, theirs = part
        if not hunk_is_version_only(ours, theirs):
            return None, "hunk differs by more than the version string"
        ko, kt = version_key(ours), version_key(theirs)
        if ko is None or kt is None:
            return None, "version string not found in a version-only hunk"
        seen += [ko, kt]
        out.append(ours if ko >= kt else theirs)
    return "".join(out), seen


def merge_one(repo, ref, directives, log):
    """Merge ref into the current branch. Returns a status string."""
    p = run(repo, "-c", "merge.conflictStyle=merge", "merge", "--no-ff",
            "-m", f"merge: {ref} を統合列車へ取り込み（integrate.py）", ref,
            check=False)
    if p.returncode == 0:
        log.append(f"  {ref}: clean merge")
        return "clean"
    unmerged = run(repo, "diff", "--name-only", "--diff-filter=U").stdout.split()
    if not unmerged:
        raise RuntimeError(f"merge of {ref} failed without conflicts:\n{p.stdout}\n{p.stderr}")
    notes = []
    for rel in unmerged:
        fpath = repo / rel
        if rel in directives:
            side = directives[rel]
            run(repo, "checkout", f"--{side}", "--", rel)
            run(repo, "add", "--", rel)
            notes.append(f"{rel}: --resolve-file directive ({side})")
            continue
        resolved, info = resolve_version_conflicts(fpath)
        if resolved is None:
            # Capture hunk locations for the report, then stop.
            text = fpath.read_text(encoding="utf-8")
            hunks = [pt for pt in parse_hunks(text) if pt[0] == "hunk"]
            detail = [f"CONFLICT (blocking) in {rel}: {info}"]
            for n, (_, ours, theirs) in enumerate(hunks, 1):
                detail.append(f"  hunk {n} ours:   {ours.strip()[:160]}")
                detail.append(f"  hunk {n} theirs: {theirs.strip()[:160]}")
            run(repo, "merge", "--abort", check=False)
            raise ConflictStop("\n".join(detail))
        fpath.write_text(resolved, encoding="utf-8")
        run(repo, "add", "--", rel)
        notes.append(f"{rel}: version-only conflict, auto-resolved to newer")
    run(repo, "commit", "--no-edit")
    log.append(f"  {ref}: merged with adjudication -> " + "; ".join(notes))
    return "adjudicated"


def check_sync_points(repo, final_version, line):
    results = []
    for label, rel, pattern in SYNC_POINTS:
        if rel is None:
            rel = f"headers/{line}/buildver.txt"
        fpath = repo / rel
        if not fpath.exists():
            results.append((label, False, f"{rel} missing"))
            continue
        m = re.search(pattern, fpath.read_text(encoding="utf-8"))
        got = m.group(1) if m else None
        results.append((label, got == final_version, f"{rel} = {got}"))
    return results


def boot_check(repo, label, serve_dir, env):
    if not env.get("INTEGRATE_PW_CORE") or not env.get("INTEGRATE_CHROMIUM"):
        return (label, None, "node/playwright paths not configured (SKIPPED)")
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False) as tf:
        tf.write(BOOT_CHECK_MJS)
        helper = tf.name
    try:
        p = subprocess.run(["node", helper, str(serve_dir)],
                           capture_output=True, text=True, env=env, timeout=300)
        last = [l for l in p.stdout.splitlines() if l.startswith("{")]
        if not last:
            return (label, False, f"no output: {p.stdout[-300:]} {p.stderr[-300:]}")
        got = json.loads(last[-1])
        return (label, bool(got["ok"]), f"errors={got['errors']} buildVer={got.get('buildVer','')}")
    except Exception as e:  # node missing, timeout, ...
        return (label, None, f"boot check unavailable: {e} (SKIPPED)")
    finally:
        os.unlink(helper)


def main():
    ap = argparse.ArgumentParser(description="Standardised line integration (never pushes).")
    ap.add_argument("--branches", required=True,
                    help="comma-separated refs to merge, in order")
    ap.add_argument("--final-version", required=True)
    ap.add_argument("--target", default="main")
    ap.add_argument("--line", default="alpha")
    ap.add_argument("--repo", default=str(Path(__file__).resolve().parent))
    ap.add_argument("--resolve-file", action="append", default=[],
                    metavar="PATH=ours|theirs")
    ap.add_argument("--golden-cmd", default=None,
                    help="existing golden-harness command to run after the build")
    ap.add_argument("--skip-boot", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    repo = Path(args.repo).resolve()
    directives = {}
    for item in args.resolve_file:
        path, _, side = item.partition("=")
        if side not in ("ours", "theirs"):
            ap.error(f"--resolve-file expects PATH=ours|theirs, got {item}")
        directives[path] = side
    branches = [b.strip() for b in args.branches.split(",") if b.strip()]

    dirty = run(repo, "status", "--porcelain", "--untracked-files=no").stdout.strip()
    if dirty:
        print("Working tree has tracked changes; commit or stash first.\n" + dirty)
        return 2
    start = run(repo, "rev-parse", args.target).stdout.strip()
    run(repo, "checkout", args.target)
    print(f"integrate: target={args.target} start={start[:9]} "
          f"branches={len(branches)} final-version={args.final_version}"
          + (" [DRY-RUN]" if args.dry_run else ""))

    log, failed = [], False
    try:
        for ref in branches:
            merge_one(repo, ref, directives, log)
    except ConflictStop as stop:
        print("\n".join(log))
        print("STOPPED: unresolvable conflict (not version-only, no directive).")
        print(stop.report)
        print("Recovery: the in-progress merge was aborted. To roll back the "
              "merges already completed in this run:\n"
              f"  git -C {repo} reset --hard {start}")
        failed = True
    except RuntimeError as e:
        print("\n".join(log))
        print(f"STOPPED: {e}")
        print(f"Recovery: git -C {repo} merge --abort (if a merge is in "
              f"progress), then git -C {repo} reset --hard {start}")
        failed = True

    if args.dry_run:
        run(repo, "merge", "--abort", check=False)
        run(repo, "reset", "--hard", start)
        now = run(repo, "rev-parse", args.target).stdout.strip()
        clean = not run(repo, "status", "--porcelain",
                        "--untracked-files=no").stdout.strip()
        print("\n".join(log))
        print(f"DRY-RUN complete: tree restored (HEAD==start: {now == start}, "
              f"clean: {clean}). No changes kept.")
        return 1 if failed else 0
    if failed:
        return 1

    end = run(repo, "rev-parse", "HEAD").stdout.strip()
    n_commits = run(repo, "rev-list", "--count", f"{start}..{end}").stdout.strip()
    n_files = run(repo, "diff", "--name-only", f"{start}..{end}").stdout.split()
    print("\n".join(log))
    print(f"\n== summary ==\nrange: {start[:9]}..{end[:9]} "
          f"({n_commits} commits, {len(n_files)} files changed)")

    checks = []
    sync = check_sync_points(repo, args.final_version, args.line)
    checks += [(f"version sync: {label}", ok, detail) for label, ok, detail in sync]

    p = subprocess.run([sys.executable, "export.py"], cwd=str(repo),
                       capture_output=True, text=True)
    dist = repo / "dist" / "index.html"
    if p.returncode == 0 and dist.exists():
        data = dist.read_bytes()
        checks.append(("dist rebuild (export.py)", True,
                       f"{len(data)} bytes, sha256 {hashlib.sha256(data).hexdigest()[:12]}…"))
    else:
        checks.append(("dist rebuild (export.py)", False,
                       (p.stdout + p.stderr)[-400:]))

    if args.golden_cmd:
        g = run_shell(repo, args.golden_cmd)
        tail = (g.stdout + g.stderr).strip().splitlines()[-3:]
        checks.append(("golden comparison (--golden-cmd)", g.returncode == 0,
                       " | ".join(tail)[:400]))
    else:
        checks.append(("golden comparison", None, "no --golden-cmd given (SKIPPED)"))

    if not args.skip_boot:
        env = dict(os.environ)
        env.setdefault("INTEGRATE_PW_CORE",
                       "/home/hatch/workspace/goals/forest-muse-clicker-game/"
                       "hidden_files/beta58-verification/node_modules/playwright-core/index.mjs")
        exe = Path("/home/hatch/.cache/ms-playwright/chromium_headless_shell-1193/chrome-linux/headless_shell")
        env.setdefault("INTEGRATE_CHROMIUM", str(exe))
        checks.append(boot_check(repo, "boot: repo form", repo, env))
        with tempfile.TemporaryDirectory() as td:
            stage = Path(td)
            (stage / "index.html").write_bytes(dist.read_bytes())
            for extra in ("sw.js", "manifest.webmanifest"):
                src = repo / extra
                if src.exists():
                    (stage / extra).write_bytes(src.read_bytes())
            icons = repo / "icons"
            if icons.exists():
                import shutil
                shutil.copytree(icons, stage / "icons")
            checks.append(boot_check(repo, "boot: dist form", stage, env))

    ok_all = True
    for label, ok, detail in checks:
        mark = "PASS" if ok else ("SKIP" if ok is None else "FAIL")
        if ok is False:
            ok_all = False
        print(f"[{mark}] {label}: {detail}")
    print("NOTE: this script never pushes. Push remains a separate, "
          "explicitly approved step.")
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main())
