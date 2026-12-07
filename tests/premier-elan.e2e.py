# Premier élan au téléphone (S2-T4 J1/J6, d'après qa) : 667×375 tactile, de l'ouverture de la page au premier élan qui TOUCHE.
# Usage : python3 -I tests/premier-elan.e2e.py [rythme] [ralenti CPU]   rythme 0 = robot (bloquant en CI), 1 = inconnu (mesure)
# Code de sortie 1 si l'élan n'a pas touché dans la première minute.
import pathlib, json, sys, time, math
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; out = root / 'tests' / 'captures' / 'premier-elan'; out.mkdir(parents=True, exist_ok=True)
url = (root / 'dist' / 'index.html').as_uri(); G = 'window.__nix.game'; K = float(sys.argv[1]) if len(sys.argv) > 1 else 0.0
R, errors, T = [], [], {}; NAIF = len(sys.argv) > 3 and sys.argv[3] == 'naif'  # argv : rythme, ralenti CPU, naif
def ok(name, cond, info=''): R.append(('OK ' if cond else 'KO ') + name + (' ' + str(info) if info != '' else ''))
HOOK = """(()=>{const T=window.__qa={};const g=()=>window.__nix&&window.__nix.game;const st=document.getElementById('stick');
const mark=(k)=>{if(T[k]==null)T[k]=+(performance.now()/1000).toFixed(2)};
(function f(){const G=g();if(G){mark('pret');if(G.mode==='select')mark('select');if(G.stageCard)mark('carte');
if(G.mode==='play'&&!G.stageCard)mark('jeu');if(G.lesson&&G.lesson.id==='lance')mark('leconElan');
if(G.lesson)mark('lecon_'+G.lesson.id);if(G.lesson&&G.lesson.id==='lance'){const n=performance.now();T.leconElanDuree=+(((T.leconElanDuree||0)+Math.min(0.05,(n-(T._l||n))/1000))).toFixed(2);T._l=n}else T._l=null;if(document.body.dataset.teach==='dash'){mark('bat');
 const a=getComputedStyle(document.querySelector('#pad .j')).animationName;if(a==='pulse')mark('batPulse');}
if(st&&st.classList.contains('armed'))mark('anneau');
if(G.player&&G.player.state==='dash'){mark('dash');if(G.did.lance>0)mark('elanReussi');}
if(G.did&&G.did.lance>0)mark('lance')}requestAnimationFrame(f)})()})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None)
    cdp = c.new_cdp_session(pg); THR = float(sys.argv[2]) if len(sys.argv) > 2 else 1; cdp.send('Emulation.setCPUThrottlingRate', {'rate': THR}); pts = {}
    def touch(kind, i, x=None, y=None):
        if kind != 'end': pts[i] = {'x': x, 'y': y, 'id': i}
        else: pts.pop(i, None)
        cdp.send('Input.dispatchTouchEvent', {'type': {'start': 'touchStart', 'move': 'touchMove', 'end': 'touchEnd'}[kind], 'touchPoints': list(pts.values())})
    w0 = time.time(); pg.goto(url); pg.wait_for_function('window.__nix', timeout=15000); pg.evaluate(HOOK); ev = pg.evaluate
    box = lambda: ev('(()=>{const r=document.getElementById("game").getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()')
    def tap(x, y):  # coordonnées du jeu (960×540)
        bx = box(); X, Y = bx[0] + x / 960 * bx[2], bx[1] + y / 540 * bx[3]; touch('start', 9, X, Y); pg.wait_for_timeout(60); touch('end', 9)
    think = lambda s: pg.wait_for_timeout(int(s * K * 1000) + 50)
    regs = lambda: ev(G + '.regions.map(r=>({act:r.act,key:r.key,i:r.i,x:r.x+r.w/2,y:r.y+r.h/2}))')
    think(2.5)  # l'inconnu lit le titre
    r = [q for q in regs() if q['key'] == 'copains'][0]; tap(r['x'], r['y']); pg.wait_for_timeout(300)
    ok('titre → sélection (COPAINS touché)', ev(G + '.mode') == 'select', ev(G + '.mode'))
    sel = regs(); print('régions sélection', json.dumps(sel)[:600]); pg.screenshot(path=str(out / 'a1-selection.png'))
    think(4)  # il regarde la démo, choisit le héros proposé
    go = [q for q in sel if q['act'] not in ('hero', 'pick', 'card', 'back')] or sel
    tap(go[-1]['x'], go[-1]['y']); pg.wait_for_timeout(300); ok('sélection → carte d’étape', ev(G + '.stageCard') is not None, (ev(G + '.mode'), go[-1]))
    think(1.5); tap(480, 300); pg.wait_for_timeout(200); ok('carte passée → jeu', ev(G + '.mode') == 'play' and ev(G + '.stageCard') is None)
    pad = ev('(()=>{const r=document.querySelector("#pad .j").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]})()')
    ok('POING G ≥ 44 px CSS', pad[2] >= 44, round(pad[2]))
    SX, SY = 110, 290; stick = {'on': False, 'd': (0, 0)}
    def aim(dx, dy):
        n = math.hypot(dx, dy) or 1; dx, dy = dx / n, dy / n
        if not stick['on']: touch('start', 1, SX, SY); stick['on'] = True
        touch('move', 1, SX + 40 * dx, SY + 40 * dy); stick['d'] = (dx, dy)
    def release():
        if stick['on']: touch('end', 1); stick['on'] = False
    def punch(): touch('start', 2, pad[0], pad[1]); pg.wait_for_timeout(50); touch('end', 2)
    deadline = time.time() + 70; phase = 'combat'; essais = 0; shot = False
    while time.time() < deadline:
        s = ev('(()=>{const g=%s,p=g.player;const es=g.enemies.filter(e=>e.hp>0);es.sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x));const e=es[0];'
               'return {m:g.mode,px:p.x,py:p.y,dir:p.dir,st:p.state,ex:e?e.x:null,ey:e?e.y:null,les:g.lesson&&g.lesson.id,lance:g.did.lance,hits:g.did.hits,sc:!!g.stageCard}})()' % G)
        if ev('window.__qa.elanReussi') is not None: break
        if s['m'] != 'play' or s['sc']:
            release(); tap(480, 300) if s['sc'] else None; pg.wait_for_timeout(300); continue
        if s['les'] == 'lance' and phase == 'combat':
            phase = 'elan'; think(1.0)  # il lit le cartouche « ⟶ + POING »
            if not shot: pg.screenshot(path=str(out / 'a2-lecon-elan.png')); shot = True
        if s['ex'] is None: aim(1, 0); pg.wait_for_timeout(150); continue
        dx, dy = s['ex'] - s['px'], s['ey'] - s['py']
        if phase == 'elan' and abs(dx) > 120:
            essais += 1; release(); pg.wait_for_timeout(80); aim(math.copysign(1, dx), 0); pg.wait_for_timeout(340)
            armed = ev('document.getElementById("stick").classList.contains("armed")')
            if essais == 1: pg.screenshot(path=str(out / 'a3-anneau-arme.png'))
            punch(); pg.wait_for_timeout(120); release(); print('essai élan', essais, 'anneau', armed, 'état', ev(G + '.player.state'), 'lance', ev(G + '.did.lance'))
            if essais == 1: pg.screenshot(path=str(out / 'a4-elan.png'))
            pg.wait_for_timeout(500); continue
        if abs(dx) > 90 or abs(dy) > 20: aim(dx if abs(dx) > 90 else 0.01 * dx, dy if abs(dy) > 20 else 0); pg.wait_for_timeout(120)
        elif NAIF: aim(math.copysign(1, dx), 0); punch(); pg.wait_for_timeout(260)  # le pouce gauche ne lâche jamais le stick
        else: release(); punch(); pg.wait_for_timeout(260 if phase == 'combat' else 120)
        if phase == 'elan' and abs(dx) <= 120: release(); aim(-math.copysign(1, dx), 0); pg.wait_for_timeout(350); release()  # recule pour reprendre de l'élan
    release(); q = ev('window.__qa'); q['pageOuverte_mur'] = round(time.time() - w0, 2); q['essais'] = essais; q['rythme'] = K
    print(json.dumps(q, ensure_ascii=False))
    ok('premier élan réussi (dash + did.lance)', q.get('elanReussi') is not None, q.get('elanReussi'))
    ok('… dans la première minute', (q.get('elanReussi') or 999) <= 60)
    ok('leçon élan affichée avant', q.get('leconElan') is not None, q.get('leconElan'))
    ok('POING G bat (data-teach=dash + animation pulse)', q.get('batPulse') is not None, q.get('batPulse'))
    ok('anneau blanc du stick armé vu', q.get('anneau') is not None, q.get('anneau'))
    ok('console propre', not errors, errors[:3])
    b.close()
print('\n'.join(R))
sys.exit(0 if any(l.startswith('OK … dans la première minute') for l in R) else 1)
