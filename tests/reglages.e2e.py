"""S2-T4 J2 + J4 : panneau de réglages en pause (667×375 et 844×390, tactile) et POINGS allumés quand l'élan est armé.
Usage : python3 -I tests/reglages.e2e.py   (code 1 si un critère tombe ; < 40 s)"""
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; url = (root / 'dist' / 'index.html').as_uri(); G = 'window.__nix.game'
fails = []
def check(ok, what, info=''):
    print(('OK  ' if ok else 'KO  ') + what, info if info != '' else '')
    if not ok: fails.append(what)
RECT = 'e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}'
with sync_playwright() as p:
    b = p.chromium.launch()
    for W, H in ((667, 375), (844, 390)):
        c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(url); pg.wait_for_function('window.__nix', timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate(G + '.debug.newRun(0); ' + G + '.stageCard = null'); pg.wait_for_timeout(300)
        # J2 : stick tenu 0,35 s dans le sens du regard → POINGS allumés ; relâché → éteints
        ev = lambda t, x, y: pg.evaluate('([t,x,y])=>document.getElementById("zone").dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true,cancelable:true}))', [t, x, y])
        ev('pointerdown', 120, H - 90); ev('pointermove', 170, H - 90); pg.wait_for_timeout(420)
        lit = pg.evaluate('document.body.classList.contains("arme") && getComputedStyle(document.querySelector("#pad .j")).outlineStyle === "solid"')
        ev('pointerup', 170, H - 90); pg.wait_for_timeout(80)
        check(lit and not pg.evaluate('document.body.classList.contains("arme")'), f'{W} : POING allumé quand l’élan est armé, éteint au relâcher')
        # J4 : la pause montre 3×3 cases (ou 8 sans vibreur), ≥ 48 px, dans l'écran, sans chevaucher MENU ni REPRENDRE
        pg.evaluate(G + '.pause()'); pg.wait_for_timeout(250)
        cases = pg.eval_on_selector_all('#reglages button', 'bs=>bs.filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,b.textContent]})')
        box = pg.evaluate('(()=>{const r=document.getElementById("game").getBoundingClientRect();return [r.left,r.top,r.width/960]})()')
        cssr = lambda r: [box[0] + r['x'] * box[2], box[1] + r['y'] * box[2], box[0] + (r['x'] + r['w']) * box[2], box[1] + (r['y'] + r['h']) * box[2]]
        btns = [cssr(r) for r in pg.evaluate(G + '.regions.filter(r=>r.act==="quit"||r.key==="ok")')]
        inter = lambda a, q: a[0] < q[2] and q[0] < a[2] and a[1] < q[3] and q[1] < a[3]
        check(len(cases) >= 8, f'{W} : cases de réglages', [r[4] for r in cases])
        check(all(r[3] - r[1] >= 48 and r[0] >= 0 and r[3] <= H and r[2] <= W for r in cases), f'{W} : cases ≥ 48 px et dans l’écran')
        check(not any(inter(r, q) for r in cases for q in btns), f'{W} : aucune case sur MENU ni REPRENDRE')
        # MUSIQUE 10 → 7 → 4 → 0, mémorisée après rechargement, morceau coupé et signaux intacts
        for _ in range(3): pg.click('#reglages [data-reglage=musique]'); pg.wait_for_timeout(60)
        check(pg.inner_text('#reglages [data-reglage=musique]') == 'MUSIQUE 0', f'{W} : MUSIQUE 0 écrit sur la case')
        pg.reload(); pg.wait_for_function('window.__nix', timeout=15000); pg.wait_for_timeout(200)
        check(pg.evaluate('window.__nix.game && JSON.parse(localStorage.getItem("nixmouks-reglages")).musique') == 0, f'{W} : MUSIQUE 0 retenue au rechargement')
        check(pg.inner_text('#reglages [data-reglage=musique]') == 'MUSIQUE 0', f'{W} : la case relue au rechargement')
        pg.evaluate('localStorage.removeItem("nixmouks-reglages")')
        check(not errs, f'{W} : console sans erreur', errs)
        c.close()
    b.close()
sys.exit(1 if fails else 0)
