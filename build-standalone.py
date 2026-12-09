"""Regenerate homestead-planner-standalone.html from index.html.

Inlines styles.css and every local js/*.js file (in index.html order).
CDN scripts (Leaflet, Chart.js) stay as external links.

Usage:  python build-standalone.py
"""
import re
from pathlib import Path

root = Path(__file__).parent
html = (root / "index.html").read_text(encoding="utf-8")

# Inline the stylesheet.
css = (root / "styles.css").read_text(encoding="utf-8")
css2 = (root / "app.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + css + "\n</style>")
html = html.replace('<link rel="stylesheet" href="app.css">', "<style>\n" + css2 + "\n</style>")

# Inline local scripts (keeps order).
def inline(match):
    src = (root / match.group(1)).read_text(encoding="utf-8").replace("</script", "<\\/script")
    return "<script>\n" + src + "\n</script>"

html = re.sub(r'\s*<script src="js/cloud-config.js"></script>(<!--.*?-->)?', '', html)  # never inline project config
html = re.sub(r'<script src="(js/[^"]+)"></script>', inline, html)

# Manifest/icon links don't work from a lone file; remove the manifest link.
html = html.replace('<link rel="manifest" href="manifest.json">', "")
html = re.sub(r'\s*<script>if \("serviceWorker" in navigator.*?</script>', "", html, flags=re.S)

out = root / "homestead-planner-standalone.html"
out.write_text(html, encoding="utf-8")
print(f"Wrote {out.name} ({out.stat().st_size:,} bytes)")
