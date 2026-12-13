# آزمون کامل: رله‌ی جاوا + میزبان و دو بازیکن در مرورگر
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
cls, out = sys.argv[1], sys.argv[2]
srv = subprocess.Popen(["java", "-cp", cls, "RunRelay", root + "/app/src/main/assets"], stdout=subprocess.PIPE)
srv.stdout.readline()
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        def new(name, q):
            pg = b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True).new_page()
            pg.on("pageerror", lambda e: errs.append(name + ": " + str(e)))
            pg.on("console", lambda m: m.type in ("error", "warning") and "GL Driver" not in m.text and errs.append(name + ": " + m.text))
            pg.on("dialog", lambda d: d.accept())
            pg.goto("http://127.0.0.1:8100/" + q); pg.fill("#nm", name); pg.click("#f button"); time.sleep(1.5); return pg
        a = new("آرش", "?host=1"); c = new("نیما", "")
        print("host", a.evaluate("lobby&&lobby.host"), c.evaluate("lobby&&lobby.host"))
        a.evaluate("$('#start').click()"); time.sleep(10)
        print(a.evaluate("[snap.phase,me.alive,others.size]"), c.evaluate("[snap.phase,me.alive,others.size]"))
        a.screenshot(path=out + "/live.png")
        a.evaluate("""(()=>{window.P=[...others.values()].find(p=>p.team!==me.team);window.iv=setInterval(()=>{const e=P;
          me.pos=[e.pos[0],0,e.pos[2]+(blocked(e.pos[0],e.pos[2]+2.6,0)?-2.6:2.6)];me.yaw=Math.atan2(-(e.pos[0]-me.pos[0]),-(e.pos[2]-me.pos[2]));me.pitch=-.2},20)})()""")
        time.sleep(1.5); a.screenshot(path=out + "/enemy.png")
        a.evaluate("trigger=true"); time.sleep(.25); a.screenshot(path=out + "/fire.png"); time.sleep(1.5); a.evaluate("trigger=false;clearInterval(iv)")
        print("stats", a.evaluate("snap.names[myId]"))
        c.reload(); time.sleep(3); print("rejoin", c.evaluate("[playing,snap&&snap.phase]"))
        a.evaluate("send({t:'stop'})"); time.sleep(1)
        a.evaluate("send({t:'set',k:'mode',v:'dm'});send({t:'set',k:'botsT',v:4});send({t:'set',k:'botsC',v:5})"); time.sleep(.5); a.evaluate("$('#start').click()"); time.sleep(2)
        for w in ("ak47", "awp", "deagle", "m249", "p90", "knife"):
            if w != "knife": a.evaluate(f"send({{t:'buy',item:'{w}'}})")
            time.sleep(.5)
            if w == "knife": a.evaluate("equip('knife')")
            time.sleep(.8); a.screenshot(path=out + f"/w_{w}.png")
        print("fps(software)", a.evaluate("new Promise(r=>{let n=0;const t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})"))
        # نمای نقشه‌ها از بالا و از نزدیک
        for i, (x, z, yaw) in enumerate(((31, 52, 0), (30, 20, .8), (56, 40, 0))):
            a.evaluate(f"me.pos=[{x},0,{z}];me.yaw={yaw};me.pitch=.05;me.alive=true"); time.sleep(.7); a.screenshot(path=out + f"/map{i}.png")
        a.evaluate("send({t:'stop'})"); time.sleep(.7)
        a.evaluate("send({t:'set',k:'map',v:'anbar'})"); time.sleep(.3); a.evaluate("$('#start').click()"); time.sleep(3); a.screenshot(path=out + "/anbar.png")
        b.close()
finally:
    srv.terminate()
    print("errors", errs[:8])
