#!/usr/bin/env python3
"""Assemble les pages : styles/trail.html, styles/route.html, styles/velo.html (un sportif inventé dans chacune) et index.html, la page d'accueil.
Usage : python3 construire.py [style|accueil|tous] [dossier]"""
import base64, hashlib, json, pathlib, re, sys
ICI = pathlib.Path(__file__).resolve().parent
STYLES = {
    'trail': dict(nom='Le Massif', resume="Tableau de bord Garmin pour le trail : chaque semaine de course devient une montagne.", doree='Chaque course devient un sommet doré dans le décor.'),
    'route': dict(nom='La Ligne bleue', resume="Tableau de bord Garmin pour la course sur route, du 5 km au marathon : chaque semaine de course devient une tour.", doree='Chaque course devient une tour dorée dans la ville.'),
    'velo': dict(nom='Le Col', resume="Tableau de bord Garmin pour le vélo : chaque semaine de vélo devient un col.", doree='Chaque rendez-vous devient un col doré dans le décor.'),
}
def proteger(page):
    """règle de sécurité du navigateur : seuls les scripts de cette page peuvent tourner, et rien ne peut sortir"""
    empreintes = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in re.findall(r'<script>(.*?)</script>', page, re.S))
    return page.replace('{{PROTECTION}}', f'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src {empreintes}; worker-src blob:; style-src \'unsafe-inline\'; font-src data:; img-src \'self\'; base-uri \'none\'; form-action \'none\'">')
def lire(p): return (ICI / p).read_text(encoding='utf-8')
def construire(style, sortie):
    s = STYLES[style]; police = base64.b64encode((ICI / 'commun/geologica.woff2').read_bytes()).decode()
    fichiers = [f'{style}/sport.js', 'commun/message.js', 'commun/garmin.js', f'{style}/decor.js', 'commun/decor-base.js', 'commun/tableau.js'] + ([f'{style}/ecrans.js'] if (ICI / style / 'ecrans.js').exists() else []) + ['commun/page.js']
    codes = [lire(f).strip() for f in fichiers]
    assert not any('</script' in c for c in codes)
    donnees = json.dumps(json.loads(lire(f'{style}/exemple.json')), ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    page = lire('commun/modele.html')
    for cle, val in dict(ID=style, NOM=s['nom'], RESUME=s['resume'], DOREE=s['doree'], STYLE=lire('commun/style.css').strip().replace('{{POLICE}}', 'data:font/woff2;base64,' + police), DONNEES=donnees, SCRIPTS='\n'.join(f'<script>\n{c}\n</script>' for c in codes)).items():
        assert '{{' + cle + '}}' in page, cle; page = page.replace('{{' + cle + '}}', val)
    page = proteger(page); sortie.parent.mkdir(parents=True, exist_ok=True); sortie.write_text(page, encoding='utf-8'); return len(page.encode())
def accueil(sortie, demos=None):
    page = lire('accueil.html'); inter = base64.b64encode((ICI / 'commun/inter.woff2').read_bytes()).decode()
    for cle, val in dict(INTER='data:font/woff2;base64,' + inter, LOGO=lire('commun/logo.svg'), MESSAGE=lire('commun/message.js').strip(), DEMO=json.dumps(demos or {s: f'styles/{s}.html' for s in STYLES})).items():
        assert '{{' + cle + '}}' in page, cle; page = page.replace('{{' + cle + '}}', val)
    page = proteger(page); sortie.write_text(page, encoding='utf-8'); return len(page.encode())
if __name__ == '__main__':
    quoi = sys.argv[1] if len(sys.argv) > 1 else 'tous'; racine = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ICI.parent
    for style in STYLES:
        if quoi in ('tous', style): print(style, construire(style, racine / 'styles' / f'{style}.html'), 'octets')
    if quoi in ('tous', 'accueil'): print('accueil', accueil(racine / 'index.html'), 'octets')
