// Le calcul du plan, dans le navigateur de la personne : rien n'est envoyé ailleurs.
import {loadPyodide} from './moteur/pyodide.mjs';
const octets = async u => { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error(u + ' : ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
const etape = t => postMessage({etape: t});
const PREP = `
import sys, types, os
os.makedirs('/mnt/data', exist_ok=True)
m = types.ModuleType('matplotlib'); m.get_data_path = lambda: '/polices'; sys.modules['matplotlib'] = m
for n in ('PIL', 'PIL.Image'): sys.modules[n] = types.ModuleType(n)
sys.modules['PIL'].Image = sys.modules['PIL.Image']; sys.modules['PIL.Image'].Image = type('Image', (), {})
class _P:
    def get_pixmap(s, dpi=0): return s
    def save(s, f): open(f, 'wb').write(b'')      # la carte est transformée en image par la page
q = types.ModuleType('pymupdf'); q.open = lambda p: [_P()]; sys.modules['pymupdf'] = q
`;
const PLAN = `
import json
def _lance(rep, auj):
    R = json.loads(rep); g = OUT
    n = lambda k, d=0: (lambda v: d if v in (None, '') else float(str(v).replace(',', '.')))(R.get(k))
    l = lambda k: [x.strip() for x in str(R.get(k) or '').replace(';', ',').split(',') if x.strip()]
    nums = lambda k: [float(x) for x in l(k)]
    vide = lambda v: str(v or '').strip().lower() in ('', '0', 'non', 'none', 'aucune', 'aucun')
    a = dict(objectif=R.get('objectif'), course=None if vide(R.get('course')) else R.get('course'), jours=l('jours'), jour_long=R.get('jour_long'),
             terrain=R.get('terrain') or 'plat', finir=str(R.get('finir', '')).lower() in ('1', 'oui', 'true'), auj=auj)
    for k in ('km', 'dplus', 'boucles', 'but', 'duree', 'max_sem', 'max_long', 'longue', 'longue12', 'semaine', 'kmsem', 'dplus_sem', 'affilee'): a[k] = n(k)
    a['nb'] = int(n('nb'))
    if n('sorties') >= 10: a['regulieres'] = int(n('regulieres'))      # sans historique, pas de réglage « coureur confirmé »
    if len(nums('ref')) == 2 and all(nums('ref')): a['ref'] = tuple(nums('ref'))
    if nums('plus_longue'): a['plus_longue'] = tuple((nums('plus_longue') + [0])[:2]) if nums('plus_longue')[0] else 0
    if isinstance(R.get('refs_l'), list): a['refs'] = [tuple(x) for x in R['refs_l'][:5]]
    if not vide(R.get('debut')): a['debut'] = R.get('debut')
    a['vma'] = n('vma'); a['test'] = R.get('test') or None
    if R.get('seuil'): mi, _, se = str(R['seuil']).partition('-'); a['seuil'] = int(mi) + int(se or 0) / 60
    if not vide(R.get('prep')):
        a['prep'] = []
        for u in str(R.get('prep')).split(';')[:5]:
            z, _, nz = u.partition('~'); d, *x = [v.strip() for v in z.split(',')]; x = [float(v) for v in x] + [0, 0]
            a['prep'].append((d, f"{nz.strip()[:28] or 'préparation'}, {x[0]:g} km".replace('.', ',') if x[0] else nz.strip()[:28] or 'Course de préparation', x[1], x[0]))
    g['plan'] = None
    t = g['etape3'](**a)
    if '🔴' in t: etat = 'rouge'
    elif t.startswith('À AFFICHER') and g.get('plan'): etat = 'plan'
    else: etat = 'message'
    texte = t.split('POUR TOI')[0].replace('À AFFICHER, mot pour mot :', '').strip()
    out = dict(etat=etat, texte=texte, fichiers=[], semaines=[], chronos=g.get('chronos') if etat == 'rouge' else None)
    if etat == 'plan':
        nom = str(R.get('nom') or '').strip()[:30]; I = g['infos']; P = g['plan']
        if R.get('refs_txt'): I['refs_txt'] = str(R['refs_txt'])[:300]
        if nom and not I.get('etape2') and I.get('course'):      # le nom de ma course devient le titre
            o = I['objectif']; I['nom'] = nom; suite = P['titre'].split(' en ', 1)
            P['titre'] = (f"{nom} en {suite[1]}" if len(suite) == 2 and o not in ('trail', 'ultra') else nom + (f" · {I['km']:g} km".replace('.', ',') if o in ('trail', 'ultra') else ''))[:44]; I['titre'] = P['titre']
            w = P['semaines'][-1]['s']; w[:] = [(*q[:2], f'Course : {nom}'[:50], *q[3:]) if q[3] == 'Course' else q for q in w]
        P = g['plan']; out['consigne'] = g['CONSIGNE']; out['p'] = dict(titre=P['titre'], sous=P['sous'], feu=P['feu'], raison=P['raison'], debut=P['debut'].isoformat(), reperes=P.get('reperes') or [], chiffres=bool(P.get('allures')), test=[x[0] for x in P.get('test') or []], semaines=[dict(bloc=w['bloc'], s=[list(q) for q in w['s']]) for w in P['semaines']])
        os.chdir('/mnt/data')
        for f in os.listdir('.'): os.remove(f)
        km = [round(x, 1) for x in nums('km_semaines')]
        s = int(n('sorties')); kw = dict(sorties=s)
        if s >= 10:
            kw['regulieres'] = int(n('regulieres'))
            if len(km) == 12: kw['km_semaines'] = km
            if R.get('allure'): kw['allure'] = str(R['allure']).replace('-', ':').replace('/km', '') + '/km'
        r = g['fichiers'](**kw)
        out['ok'] = r.startswith('FAIT :'); out['retour'] = r
        out['fichiers'] = sorted(os.listdir('.')); out['plan'] = g['texte_plan']()
    return json.dumps(out)
`;
let py;
async function charge() {
  etape('Je prépare le calcul…');
  const [p, outils, rl, cn, f1, f2] = await Promise.all([loadPyodide({indexURL: new URL('./moteur/', import.meta.url).href}),
    octets('../outils_coach_ia.txt' + new URL(import.meta.url).search), octets('./moteur/reportlab.zip'), octets('./moteur/charset_normalizer.zip'), octets('./polices/DejaVuSans.ttf'), octets('./polices/DejaVuSans-Bold.ttf')]);
  py = p; py.FS.mkdirTree('/polices/fonts/ttf'); py.FS.writeFile('/polices/fonts/ttf/DejaVuSans.ttf', f1); py.FS.writeFile('/polices/fonts/ttf/DejaVuSans-Bold.ttf', f2);
  py.unpackArchive(rl, 'zip'); py.unpackArchive(cn, 'zip'); py.runPython(PREP);
  py.globals.set('SRC', new TextDecoder().decode(outils));
  py.runPython("OUT = {'__name__': 'outils'}\nexec(SRC[SRC.index('\\n#DEBUT_OUTILS'):SRC.index('\\n#FIN_OUTILS')], OUT)\n"); py.runPython(PLAN);
}
onmessage = async e => {
  try {
    if (!py) await charge();
    etape('Je calcule ton plan…');
    const r = JSON.parse(py.globals.get('_lance')(JSON.stringify(e.data.reponses), e.data.auj)); const f = {};
    for (const n of r.fichiers) if (n !== '1_Ma_Carte.png') f[n] = py.FS.readFile('/mnt/data/' + n);
    if (r.etat === 'plan') try { f['carte.pdf'] = py.FS.readFile('/tmp/carte.pdf'); } catch (x) {}
    postMessage({resultat: r, fichiers: f});
  } catch (x) { postMessage({erreur: String(x.message || x).trim().split('\n').slice(-1)[0].slice(0, 300)}); }
};
