"""
fetch-qr.py — Codes QR de Soleil / Lune / Ultra-Soleil / Ultra-Lune (Scanner QR)
--------------------------------------------------------------------------------
Sources :
  - Thonky (thonky.com/pokemon-sun-moon/qr-codes, 39 pages) : un code par
    Pokémon du Pokédex d'Alola (Soleil / Lune), plus les chromatiques, les
    formes, les deux sexes quand ils diffèrent, et quelques Méga ;
  - Serebii (serebii.net/sunmoon/qrevents.shtml) : Magearna, codes Europe,
    Amérique et Japon (le code dépend de la région de la console).

Chaque image (capture d'écran 3DS) est LUE (zxing-cpp : octets exacts du code),
puis RÉ-ENCODÉE (segno, même niveau de correction, mode octets) et relue pour
vérifier que les octets sont identiques. On ne garde que la grille de modules
(41 × 41, version 6), en bits : ~280 caractères par code, rien à télécharger
dans l'appli et tout marche hors ligne.

Dépendances (pas dans npm) : python -m venv .venv-qr ; .venv-qr/Scripts/pip
install zxing-cpp segno pillow. Puis : .venv-qr/Scripts/python scripts/fetch-qr.py
Sortie : src/games/usum/qr.gen.json (lue par Soleil / Lune et Ultra-Soleil / Ultra-Lune).
"""
import base64, html, io, json, re, sys, urllib.request
from datetime import date
from pathlib import Path

import segno, zxingcpp
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
UA = {'User-Agent': 'Mozilla/5.0 (living-dex)'}
THONKY = 'https://www.thonky.com/pokemon-sun-moon/qr-codes'
IMG = 'https://www.thonky.com/pokemon-generation-7/pokemon-qr-images/'
SEREBII = 'https://www.serebii.net/sunmoon/magearnaqr{}.png'
# Erreur chez Thonky : même code que Coxy mâle (on ne sait pas lequel est le bon).
SKIP = {'ledian-male.png', 'ledyba-male.png'}

def get(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()

FORMS = json.loads((ROOT / 'src/home/pokemon.gen.json').read_text(encoding='utf8'))['forms']
BY_EN = {}
for k, f in FORMS.items():
    if k.isdigit():
        BY_EN[f['en'].lower()] = k
# Formes : (motif anglais, libellé français).
FORM_FR = {
    'Rainy Form': 'Forme Pluie', 'Snowy Form': 'Forme Neige', 'Sunny Form': 'Forme Soleil',
    'Midday Form': 'Forme Diurne', 'Midnight Form': 'Forme Nocturne', 'Dusk Form': 'Forme Crépusculaire',
    'Busted Form': 'Forme Démasquée', 'Disguised Form': 'Forme Déguisée',
    'Meteor Form': 'Forme Météore', 'School Form': 'Forme Banc', 'Solo Form': 'Forme Solitaire',
    'Baile Style': 'Style Flamenco', "Pa'u Style": 'Style Hula', 'Pom-Pom Style': 'Style Pom-Pom', 'Sensu Style': 'Style Buyō',
}
MINIOR = {'Red': 'Noyau Rouge', 'Orange': 'Noyau Orange', 'Yellow': 'Noyau Jaune', 'Green': 'Noyau Vert',
          'Blue': 'Noyau Bleu', 'Indigo': 'Noyau Indigo', 'Violet': 'Noyau Violet'}
REGION = {'Europe': 'eu', 'America': 'us', 'Japan': 'jp'}

def parse(alt: str):
    """« Shiny Alola Raichu ♀ » → (clé, forme, chromatique, sexe, région)."""
    s = alt.strip()
    shiny = s.startswith('Shiny ')
    if shiny: s = s[6:]
    g = 'm' if s.endswith('♂') else 'f' if s.endswith('♀') else None
    s = s.rstrip('♂♀ ').strip()
    form = region = None
    alola = mega = False
    m = re.match(r'(.*) \((.*)\)$', s)
    if m:
        s, extra = m.group(1), m.group(2)
        if extra in REGION: region = REGION[extra]
        else: form = FORM_FR.get(extra) or sys.exit(f'forme inconnue : {extra}')
    if s.startswith('Alola '): alola, s = True, s[6:]
    if s.startswith('Mega '): mega, s = True, s[5:]
    if s.startswith('East Sea '): form, s = 'Mer Orient', s[9:]
    first = s.split(' ')[0]
    if first in MINIOR and s.endswith('Minior'): form, s = MINIOR[first], 'Minior'
    n = BY_EN.get(s.lower()) or sys.exit(f'nom inconnu : {alt}')
    k = f'{n}-alola' if alola else n
    if k not in FORMS: sys.exit(f'forme absente des données HOME : {k}')
    if mega: form = 'Méga'
    return k, form, shiny, g, region

def matrix_b64(q) -> str:
    bits = [1 if v else 0 for row in q.matrix for v in row]
    out = bytearray((len(bits) + 7) // 8)
    for i, b in enumerate(bits):
        if b: out[i >> 3] |= 0x80 >> (i & 7)
    return base64.b64encode(bytes(out)).decode()

def code_of(png: bytes, label: str):
    found = zxingcpp.read_barcodes(Image.open(io.BytesIO(png)))
    if len(found) != 1: sys.exit(f'{label} : {len(found)} code(s) lu(s)')
    data, ec = bytes(found[0].bytes), found[0].ec_level.lower()
    q = segno.make(data, error=ec, mode='byte', boost_error=False)
    buf = io.BytesIO(); q.save(buf, kind='png', scale=4, border=4); buf.seek(0)
    again = zxingcpp.read_barcodes(Image.open(buf))
    if len(again) != 1 or bytes(again[0].bytes) != data: sys.exit(f'{label} : ré-encodage différent')
    return q

def main():
    rows = []
    for p in range(1, 40):
        page = get(THONKY + (f'?page={p}' if p > 1 else '')).decode('utf8', 'replace')
        rows += re.findall(r'<img class="img-fluid" src="\.\./pokemon-generation-7/pokemon-qr-images/([^"]+)" alt="([^"]+)"', page)
    seen, codes, size = set(), [], None
    for f, alt in rows:
        if f in seen or f in SKIP or f.startswith('magearna'): continue
        seen.add(f)
        alt = html.unescape(alt).replace(' QR Code for Pokémon Sun and Moon', '')
        try: png = get(IMG + f)
        except Exception as e: print('absent :', f, e); continue
        if not png.startswith(b'\x89PNG'): print('pas une image :', f); continue
        k, form, shiny, g, _ = parse(alt)
        q = code_of(png, f)
        size = size or q.version
        codes.append({k: v for k, v in {'k': k, 'f': form, 'sh': 1 if shiny else None, 'g': g, 'm': matrix_b64(q), 'w': q.symbol_size(border=0)[0]}.items() if v is not None})
    for reg in ('eu', 'us', 'jp'):
        q = code_of(get(SEREBII.format(reg)), 'Magearna ' + reg)
        codes.append({'k': '801', 'r': reg, 'm': matrix_b64(q), 'w': q.symbol_size(border=0)[0]})
    key = lambda c: (int(c['k'].split('-')[0]), c['k'], c.get('f') or '', c.get('g') or '', c.get('sh', 0), c.get('r', ''))
    codes.sort(key=key)
    out = {'source': 'Thonky (Pokédex d’Alola, Soleil / Lune) + Serebii (Magearna)', 'generated': date.today().isoformat(), 'codes': codes}
    dest = ROOT / 'src/games/usum/qr.gen.json'
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print(len(codes), 'codes ->', dest, f'({dest.stat().st_size // 1024} Ko)')

if __name__ == '__main__':
    main()
