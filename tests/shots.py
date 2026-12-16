# view-model screenshots at larger size: python3 shots.py classes outdir
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
cls, out = sys.argv[1], sys.argv[2]
srv = subprocess.Popen(["java", "-cp", cls, "RunRelay", root + "/app/src/main/assets"], stdout=subprocess.PIPE); srv.stdout.readline()
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = b.new_context(viewport={"width": 1000, "height": 460}, has_touch=True, is_mobile=True).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8100/?host=1"); pg.fill("#nm", "t"); pg.click("#f button"); time.sleep(1.5)
        pg.screenshot(path=out + "/menu.png")
        for t in ("team", "load", "box"):
            pg.evaluate(f"tab='{t}';drawMenu()"); pg.screenshot(path=out + f"/menu_{t}.png")
        pg.evaluate("send({t:'set',k:'botsT',v:2});send({t:'set',k:'botsC',v:2})"); pg.evaluate("$('#start').click()"); time.sleep(9)
        for w in sys.argv[3:]:
            sight = ""
            if ":" in w: w, sight = w.split(":")
            pg.evaluate(f"send({{t:'buy',item:'{w}'}});prof.sight='{sight}';"); time.sleep(.6)
            pg.evaluate(f"equip('{w}')"); time.sleep(1.0); pg.screenshot(path=out + f"/v_{w}_{sight}hip.png")
            pg.evaluate("setScope(true)"); time.sleep(1.2); pg.screenshot(path=out + f"/v_{w}_{sight}ads.png"); pg.evaluate("setScope(false)")
        b.close()
finally:
    srv.terminate(); print("errors", errs[:5])
