#!/usr/bin/env python3
"""کل بازی را در یک index.html داخل assets برنامه می‌چیند."""
import os
here = os.path.dirname(os.path.abspath(__file__))
read = lambda n: open(os.path.join(here, n), encoding="utf-8").read()
js = "".join(read(n) for n in ("models.js", "game.js", "sound.js", "render.js", "ui.js", "data.js", "host.js"))
html = read("page.html").replace("//__GAME__\n", js, 1)
out = os.path.join(here, "..", "app", "src", "main", "assets")
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(html)
open(os.path.join(here, "..", "tests", "all.js"), "w", encoding="utf-8").write(js)
print("built", len(html))
