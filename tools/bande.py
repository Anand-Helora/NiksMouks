"""Garde-fou « pas un pixel de plus dans la bande y 160-520 en combat » (S2-T2 J2, qa). Empreinte à 1,0 s (carte d’étape) puis en combat.
Horloge pilotée (rAF et performance.now remplacés), graine fixe : la bande est hachée à 3 instants du combat.
Usage : python3 -I bande.py [chemin/index.html] [--ecrire]   → compare à bande-ref.json (v3.1) ; code 1 si la bande change."""
import sys, json, pathlib, hashlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; here = root / 'tests'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
page = pathlib.Path(args[0]).resolve() if args else root / 'dist' / 'index.html'
INIT = '''(()=>{let q=[],now=1000;window.requestAnimationFrame=f=>(q.push(f),q.length);performance.now=()=>now;Date.now=()=>now;
let s=12345;Math.random=()=>((s=(s*1664525+1013904223)>>>0)/4294967296);
window.__step=n=>{for(let i=0;i<n;i++){now+=1000/60;const r=q;q=[];for(const f of r)f(now)}}})()'''
CLIP = {'x': 0, 'y': 160, 'width': 960, 'height': 360}  # file:// « teinte » le canvas : on hache la capture de la bande
def run():
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 540}); pg.add_init_script(INIT)
        pg.goto(page.as_uri() + '?seed=7'); pg.wait_for_function('window.__nix', timeout=15000)
        g = 'window.__nix.game'
        pg.evaluate('window.__step(5)'); pg.evaluate(g + '.debug.newRun(0)')
        for nom, n in (('carte', 60), ('entree', 180), ('combat', 240), ('plus_tard', 300)):
            pg.evaluate(f'window.__step({n})'); out[nom] = [pg.evaluate(g + '.mode'), hashlib.sha1(pg.screenshot(clip=CLIP)).hexdigest()[:12]]
        b.close()
    return out
a = run(); b2 = run(); ref = here / 'bande-ref.json'
print('passe 1', a); print('déterministe :', a == b2)
if '--ecrire' in sys.argv: ref.write_text(json.dumps(a, indent=1)); print('référence écrite')
elif ref.exists():
    same = json.loads(ref.read_text()) == a; print('bande identique à la référence :', same); sys.exit(0 if same and a == b2 else 1)
