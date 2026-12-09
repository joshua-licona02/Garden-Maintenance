"""Static sanity checks for Homestead Planner. Run from the project folder:  python tools/check.py

Catches the mistakes that are easy to make in a no-build project and that fail silently in the browser:
  1. JavaScript syntax errors (needs Node.js on the PATH; skipped with a note if missing)
  2. Event handlers wired in the controller (C.something) that are never defined
  3. Elements used as D['some-id'] that are missing from index.html or from the `ids` list in js/01-dom.js
  4. <script> files that don't exist, JS files not loaded by index.html, and files missing from the service-worker cache list
Exit code 0 = all good, 1 = problems found.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
problems = []


def read(p):
    return (root / p).read_text(encoding="utf-8", errors="replace")


html = read("index.html")
controller = read("js/99-controller.js")
dom = read("js/01-dom.js")
sw = read("sw.js")

# 1. syntax
node = shutil.which("node")
if node:
    for f in sorted((root / "js").glob("*.js")) + [root / "sw.js"]:
        r = subprocess.run([node, "--check", str(f)], capture_output=True, text=True)
        if r.returncode:
            problems.append(f"syntax error in {f.name}:\n{r.stderr.strip()[:400]}")
else:
    print("note: Node.js not found, skipped the syntax check")

# 2. handlers referenced but not defined (e.g. APP.dom.on(el, 'click', C.doThing))
defined = set(re.findall(r"\bC\.(\w+)\s*=", controller))
for name in sorted(set(re.findall(r",\s*C\.(\w+)\s*\)", controller))):
    if name not in defined:
        problems.append(f"controller wires C.{name} as a handler but never defines it")

# 3. element ids
html_ids = set(re.findall(r'\bid="([^"]+)"', html))
ids_list = set(re.findall(r"'([\w-]+)'", re.search(r"var ids = \[(.*?)\];", dom, re.S).group(1))) if re.search(r"var ids = \[(.*?)\];", dom, re.S) else set()
used = set(re.findall(r"\bD\['([\w-]+)'\]", controller))
for i in sorted(used):
    if i not in ids_list and i not in ("tabButtons",):
        problems.append(f"D['{i}'] is used but '{i}' is not in the ids list in js/01-dom.js")
for i in sorted(ids_list):
    if i not in html_ids:
        problems.append(f"'{i}' is in the ids list in js/01-dom.js but no element with that id exists in index.html")

# 4. scripts and the service-worker cache
scripts = re.findall(r'<script[^>]*src="(js/[^"]+)"', html)
for s in scripts:
    if not (root / s).exists() and not s.endswith('cloud-config.js'):   # optional, git-ignored
        problems.append(f"index.html loads {s} but the file does not exist")
for f in sorted((root / "js").glob("*.js")):
    if f.name.startswith('cloud-config'):
        continue
    rel = f"js/{f.name}"
    if rel not in scripts:
        problems.append(f"{rel} exists but index.html does not load it")
    if f"./{rel}" not in sw:
        problems.append(f"{rel} is not in the SHELL list in sw.js (it will not work offline)")

if problems:
    print(f"{len(problems)} problem(s):")
    for p in problems:
        print(" -", p)
    sys.exit(1)
print("All checks passed.")
