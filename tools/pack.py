"""Construit les atlas de sprites (WebP) + atlas.json.
Usage : pack.py <dossier Quai-Ouest-V9> <sortie> [dossier Quai-Ouest-Planches (Laurence)]"""
import json, sys, os
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
U = 360  # hauteur de référence (debout) dans l'atlas
anc = json.load(open(f'{SRC}/personnages/ancrages.json'))
poses = json.load(open(f'{SRC}/poses.json'))
eanc = json.load(open(f'{SRC}/ennemis/animations.json'))
SALVA_SUPER = float(os.environ.get('SALVA_SUPER', '0.70'))
ENEMY_FIGHT = float(os.environ.get('ENEMY_FIGHT', '0.92'))

def load(p):
    return Image.open(p).convert('RGBA')

def dehaze(im, ax):
    """Supprime le voile semi-transparent (alpha faible) et recadre ; renvoie (image, ancrage)."""
    a = im.getchannel('A').point(lambda v: 0 if v < 70 else min(255, int((v - 70) * 255 / 150)))
    im.putalpha(a)
    box = im.getbbox()
    out = im.crop(box)
    return out, (ax * im.width - box[0]) / out.width

def hero_frames(name):
    d = f'{SRC}/personnages/{name}'
    fr = {}
    def a(key, default=0.5):
        return anc.get(f'{name}/{key}', {}).get('ancrage_normalise', [default])[0]
    if name == 'Salva':
        k = U / 500
        m = {'garde_r': 'garde', 'pg_r': 'poing-gauche', 'pd_r': 'poing-droit'}
        for out, src in m.items():
            fr[out] = (load(f'{SRC}/poses/{src}.png'), k, poses[src]['ancrage_normalise'][0])
        for i in range(1, 5):
            fr[f'marche{i}'] = (load(f'{SRC}/poses/marche-{i}.png'), k * 1.03, poses[f'marche-{i}']['ancrage_normalise'][0])
        ks = SALVA_SUPER
    else:
        g = [f for f in os.listdir(d) if f.startswith('garde') and 'droite' in f][0]
        gl = [f for f in os.listdir(d) if f.startswith('garde') and 'gauche' in f][0]
        gi = load(f'{d}/{g}')
        k = U / gi.height
        fr['garde_r'] = (gi, k, a(g[:-4]))
        fr['garde_l'] = (load(f'{d}/{gl}'), k, a(gl[:-4]))
        for out, src in {'pg_r': 'poing-gauche-vers-droite', 'pd_r': 'poing-droit-vers-droite',
                         'pg_l': 'poing-gauche-vers-gauche', 'pd_l': 'poing-droit-vers-gauche'}.items():
            fr[out] = (load(f'{d}/{src}.png'), k, a(src))
        for i in range(1, 5):
            im = load(f'{d}/marche-{i}.png')
            fr[f'marche{i}'] = (im, U * 1.03 / im.height, a(f'marche-{i}'))
        ks = k
    if name != 'Salva':
        fr = match_left_to_right(fr)
    for side, s in (('droite', 'r'), ('gauche', 'l')):
        for i in range(1, 4):
            key = f'super-{side}-{i}'
            im, ax = load(f'{d}/{key}.png'), a(key)
            kk = ks
            if name == 'Choco':
                im, ax = dehaze(im, ax)
                kk = ks * 1.22
            if s == 'l':
                rim, rk, _ = fr[f'super_r{i}']
                kk = visible_h(rim) * rk / visible_h(im)
            fr[f'super_{s}{i}'] = (im, kk, ax)
    return fr

def visible_h(im):
    box = im.getchannel('A').point(lambda v: 255 if v > 120 else 0).getbbox()
    return box[3] - box[1] if box else im.height

def match_left_to_right(fr):
    """Les planches « vers la gauche » n'ont pas toujours la même résolution : on aligne leur taille
    visible sur celle de la pose équivalente vers la droite (corrige Alban, poing vers la gauche)."""
    out = dict(fr)
    for key, (im, k, ax) in fr.items():
        if key.endswith('_l'):
            rim, rk, _ = fr[key[:-2] + '_r']
            out[key] = (im, visible_h(rim) * rk / visible_h(im), ax)
    return out

def enemy_frames(name):
    d = f'{SRC}/ennemis/{name}'
    fr = {}
    for i in range(1, 5):
        im = load(f'{d}/marche-{i}.png')
        fr[f'marche{i}'] = (im, U / im.height, eanc[f'ennemis/{name}/marche-{i}.png']['ancrage_normalise'][0])
    ref = load(f'{d}/frappe.png').height
    for out, src in (('prep', 'preparation'), ('frappe', 'frappe')):
        im = load(f'{d}/{src}.png')
        fr[out] = (im, U * ENEMY_FIGHT / ref, eanc[f'ennemis/{name}/{src}.png']['ancrage_normalise'][0])
    return fr

def pack(frames, path):
    items, x, y, rowh, W = {}, 0, 0, 0, 1600
    placed = []
    for key, (im, k, ax) in frames.items():
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        if x + w + 2 > W:
            x, y, rowh = 0, y + rowh + 2, 0
        placed.append((im, x, y))
        items[key] = [x, y, w, h, round(ax * w)]
        x += w + 2; rowh = max(rowh, h)
    atlas = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
    for im, px, py in placed:
        atlas.paste(im, (px, py))
    atlas.save(path, 'WEBP', quality=86, method=6)
    return items

SRC2 = sys.argv[3] if len(sys.argv) > 3 else None

def sheet_cells(path):
    """Découpe une planche (poses sur fond transparent ou voilé) : composantes opaques, triées par rangée puis colonne."""
    import numpy as np
    from scipy import ndimage
    im = load(path)
    a = im.getchannel('A').point(lambda v: 255 if v >= 128 else 0)  # retire le voile et les franges colorées
    im.putalpha(a)
    mask = np.array(a) > 0
    lab, n = ndimage.label(mask)
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    cells = []
    for i, size in enumerate(sizes):
        if size < 8000:
            continue
        ys, xs = objs[i]
        cell = im.crop((xs.start, ys.start, xs.stop, ys.stop))
        keep = Image.fromarray(((lab[ys, xs] == i + 1) * 255).astype('uint8'))
        cell.putalpha(keep)  # efface les miettes d'une pose voisine
        cells.append((ys.start, xs.start, cell))
    rows = sorted(cells, key=lambda c: c[0])
    half = len(rows) // 2
    return [c[2] for c in sorted(rows[:half], key=lambda c: c[1])] + [c[2] for c in sorted(rows[half:], key=lambda c: c[1])]

def feet_anchor(im):
    """Ancrage = milieu des appuis (colonnes occupées dans les 7 % du bas)."""
    import numpy as np
    m = np.array(im.getchannel('A')) > 0
    band = m[int(m.shape[0] * 0.93):]
    xs = np.where(band.any(axis=0))[0]
    return ((xs.min() + xs.max()) / 2) / m.shape[1]

def laurence_frames():
    d = f'{SRC2}/Laurence'
    combat, special, walk = sheet_cells(f'{d}/Combat.png'), sheet_cells(f'{d}/Special.png'), sheet_cells(f'{d}/Marche-droite.png')
    k = U / visible_h(combat[0])
    fr = {}
    for key, im in zip(['garde_r', 'pg_r', 'pd_r', 'garde_l', 'pg_l', 'pd_l'], combat):
        fr[key] = (im, k, feet_anchor(im))
    for i, im in enumerate(walk):
        fr[f'marche{i + 1}'] = (im, U * 1.03 / im.height, feet_anchor(im))
    fr = match_left_to_right(fr)
    for key, im in zip(['super_r1', 'super_r2', 'super_r3', 'super_l1', 'super_l2', 'super_l3'], special):
        kk = k if key[6] == 'r' else visible_h(fr['super_r' + key[7]][0]) * k / visible_h(im)
        fr[key] = (im, kk, feet_anchor(im))
    return fr

def recolor(frames, shift):
    """Variante de palette (classique des années 80) : rotation de teinte, luminosité et contours conservés."""
    out = {}
    for key, (im, k, ax) in frames.items():
        import numpy as np
        hsv = np.array(im.convert('RGB').convert('HSV')).astype(int)
        hh, ss, vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        skin = (hh >= 6) & (hh <= 30) & (ss >= 40) & (ss <= 165) & (vv >= 110)  # la peau garde sa teinte
        hsv[..., 0] = np.where(skin, hh, (hh + shift) % 256)
        rgb = Image.fromarray(hsv.astype('uint8'), 'HSV').convert('RGB')
        rgb.putalpha(im.getchannel('A'))
        out[key] = (rgb, k, ax)
    return out

HEROES = ['Salva', 'Alban', 'Pilou', 'Yo', 'Choco', 'Max']
ENEMIES = ['bloc-noir', 'bleu-electrique', 'kickbass']
# recadrage tête (fractions de la boîte alpha) : cx, top, taille (en fraction de la hauteur)
HEAD = {'salva': [0.42, 0.0, 0.62], 'alban': [0.5, 0.02, 0.62], 'pilou': [0.42, 0.0, 0.2], 'yo': [0.48, 0.03, 0.62], 'choco': [0.5, 0.0, 0.115], 'max': [0.5, 0.0, 0.66]}
meta = {}
for h in HEROES:
    meta[h.lower()] = pack(hero_frames(h), f'{OUT}/{h.lower()}.webp')
for e in ENEMIES:
    meta[e] = pack(enemy_frames(e), f'{OUT}/{e}.webp')
# 4e ennemi : variante de palette de Bleu Électrique (lanceur de canettes)
meta['vert-acide'] = pack(recolor(enemy_frames('bleu-electrique'), 96), f'{OUT}/vert-acide.webp')
if SRC2:
    meta['laurence'] = pack(laurence_frames(), f'{OUT}/laurence.webp')
port, faces = {}, {}
for h in HEROES:
    im = load(f'{SRC}/planches/portrait-{h.lower()}.png')
    im = im.crop(im.getbbox())
    k = 520 / im.height
    port[h.lower()] = (im, k, 0.5)
    cx, top, size = HEAD.get(h.lower(), [0.5, 0.0, 0.8])
    s = int(size * im.height); x0 = int(cx * im.width - s / 2); y0 = int(top * im.height)
    faces[h.lower()] = (im.crop((x0, y0, x0 + s, y0 + s)), 128 / s, 0.5)
if SRC2:
    im = load(f'{SRC2}/Laurence/Portrait.png')
    im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
    im = im.crop(im.getbbox())
    port['laurence'] = (im, 520 / im.height, 0.5)
    s = int(0.6 * im.height); x0 = int(0.5 * im.width - s / 2); y0 = int(0.04 * im.height)
    faces['laurence'] = (im.crop((x0, y0, x0 + s, y0 + s)), 128 / s, 0.5)
meta['portraits'] = pack(port, f'{OUT}/portraits.webp')
meta['faces'] = pack(faces, f'{OUT}/faces.webp')
json.dump(meta, open(f'{OUT}/atlas.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in meta.items()})
