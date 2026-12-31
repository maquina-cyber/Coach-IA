#!/usr/bin/env python3
"""Fabrique les données d'exemple de chaque style. Tout est inventé : aucun chiffre ne vient d'une vraie personne.
La page fait avancer les dates toute seule jusqu'à aujourd'hui."""
import datetime as dt, json, math, pathlib, random
ICI = pathlib.Path(__file__).resolve().parent; AUJ = dt.date(2026, 12, 30); iso = lambda d: d.isoformat(); J = lambda n: iso(AUJ + dt.timedelta(n)); LUNDI = AUJ - dt.timedelta(AUJ.weekday())

def corps(R, forme, matins, facteurs, recup, nuit, hrv, vo2, charge, equilibre, statut='PRODUCTIVE'):
    """forme, sommeil, HRV, VO2max et charge : la même mécanique pour tous les sports"""
    U = R.uniform; D = {'v': 2, 'exemple': True, 'maj': f'{iso(AUJ)}T07:40'}
    D['forme'] = dict(score=forme, releve=f'{iso(AUJ)}T07:25', recup_h=recup, facteurs=facteurs, matins=[[J(i - 13), v] for i, v in enumerate(matins)])
    N = []
    for i in range(14):
        t = round(U(395, 500)); p = round(t * U(.14, .22)); r = round(t * U(.19, .26)); N.append([J(i - 13), round(min(94, max(52, (t - 300) / 2.4 + U(-6, 8)))), p, t - p - r, r, round(U(12, 44)), round(U(nuit['fc'] - 1, nuit['fc'] + 4)), round(U(nuit['hrv'] - 10, nuit['hrv'] + 7))])
    t = 22 * 60 + nuit['couche']; H = []
    for m, k in [(14, 'l'), (38, 'p'), (22, 'l'), (18, 'r'), (3, 'e'), (41, 'l'), (31, 'p'), (26, 'l'), (24, 'r'), (5, 'e'), (52, 'l'), (23, 'p'), (33, 'l'), (29, 'r'), (4, 'e'), (44, 'l'), (37, 'r'), (6, 'e'), (36, 'l')]: H.append([f'{t // 60 % 24:02d}:{t % 60:02d}', m, k]); t += m
    s = {k: sum(m for _, m, q in H if q == k) for k in 'plre'}; N[-1] = [iso(AUJ), nuit['note'], s['p'], s['l'], s['r'], s['e'], nuit['fc'], nuit['hrv']]; D['nuits'] = N; D['hypno'] = dict(d=iso(AUJ), t=H)
    hv = [round(hrv[0] + 7 * math.sin(i / 4.1) + U(-6, 6)) for i in range(29)]; hv[17] = hrv[1] - 12; hv[-1] = nuit['hrv']; D['hrv'] = dict(debut=J(-28), v=hv, m7=round(sum(hv[-7:]) / 7), bas=hrv[1], haut=hrv[2])
    if vo2: v = [round(vo2[0] + (vo2[1] - vo2[0]) * (i / 89) ** 1.3 + .35 * math.sin(i / 6), 1) for i in range(90)]; v[-1] = vo2[1]; D['vo2'] = dict(debut=J(-89), v=v)
    c = charge; L = []
    for i in range(56): a = round(c * (1 + .22 * math.sin(i / 5.2) + U(-.09, .09))); c += (a - c) * .045 + 3.2; L.append([J(i - 55), a, round(c), round(c * .8), round(c * 1.5)])
    for i in range(1, 12): L[-i][1] = round(L[-i][2] * (1.14 - .022 * i + .02 * math.sin(i * 1.7)))
    D['charge'] = dict(v=L, ratio=round(L[-1][1] / L[-1][2], 1), zone='OPTIMAL', statut=statut, equilibre=equilibre); return D

def saison(R, grosses, semaine, autres, repos=(20, 21, 28, 39), rythme=lambda w: .72 + .28 * math.sin((w - 6) / 52 * 2 * math.pi * 1.4)):
    """53 semaines d'activités ; grosses = {semaine: [activités du week-end]}"""
    A = []
    def act(d, h, t, n, km, dp, sec): A.append([f'{iso(d)} {h}', t, n, round(sec), round(km, 2), round(dp)])
    for w in range(53):
        l = LUNDI - dt.timedelta(7 * (52 - w)); f = rythme(w) + R.uniform(-.1, .1)
        if w in grosses: act(l + dt.timedelta(5 if grosses[w][0] == 's' else 6), '08:30', *grosses[w][1:]); f *= .62
        semaine(act, l, .5 if w in repos else f, w in grosses, w)
    for i in range(42): autres(act, AUJ - dt.timedelta(i + 1), R)
    return sorted((a for a in A if a[0][:10] < iso(AUJ)), key=lambda a: a[0], reverse=True)

def sortie(R, i, nom, d, km, dp, sec_km, seuil=None, vit=0, materiel=None, fcs=(132, 168), alt=210, zones=(120, 138, 152, 166)):
    """une sortie, kilomètre par kilomètre ; vit : pour le vélo, effet de la pente sur la vitesse"""
    U = R.uniform; kms = []; flux = []; t = 0; alt0 = alt; ph = R.random() * 6; n = int(km); pas = 1 if n < 60 else 2; q = 8 if n < 30 else 4 if n < 60 else 2
    pente = [math.sin(k / (2.1 if not vit else 7.5) + ph) + .5 * math.sin(k / (.9 if not vit else 3.1)) for k in range(n + 1)]; m = sum(max(0, x) for x in pente[:n]) or 1; md = sum(max(0, -x) for x in pente[:n]) or 1  # autant de descente que de montée : on revient au départ
    for k in range(n):
        up = max(0, pente[k]) / m * dp; dn = max(0, -pente[k]) / md * dp
        if vit: v = sec_km * (1 + up * vit - min(.42, dn * vit * .55)) * U(.96, 1.04)
        elif seuil: v = seuil[1] + U(-3, 3) if k in seuil[0] else sec_km + U(-8, 10)
        else: v = sec_km + up * 2.1 - dn * .35 + U(-3, 3)
        fc = round((fcs[1] if seuil and k in seuil[0] else fcs[0] + up * (.17 if not vit else .42)) + U(-3, 3)); kms.append([round(v), fc, round(up), round(dn)])
        for z in range(q): alt += (up - dn) / q; flux.append([round(k + (z + 1) / q, 2), fc + round(U(-2, 2)), round(1000 / v * U(.97, 1.03), 2), round(alt, 1)])
        t += v
    t += (km - n) * sec_km; z = [0] * 5; bas = min(f[3] for f in flux)
    for f in flux: f[3] = round(f[3] - bas + alt0, 1)
    for k in kms: z[sum(k[1] >= b for b in zones)] += k[0]
    return dict(id=i, nom=nom, d=d, km=km, s=round(t), fc=round(sum(k[1] for k in kms) / len(kms)), fcmax=max(k[1] for k in kms) + 7, dplus=dp, zones=z, kms=kms, flux=flux, chaussure=materiel)

def poser(D, A, S, types):
    """les deux sorties détaillées remplacent celles du même jour"""
    jours = {s['d'][:10] for s in S}; D['sorties'] = S; D['activites'] = sorted([a for a in A if not (a[0][:10] in jours and any(t in a[1] for t in types))] + [[s['d'], k, s['nom'], s['s'], s['km'], s['dplus']] for s, k in zip(S, types)], key=lambda a: a[0], reverse=True)

def autres_sports(**k): return {t: [n, h * 3600] for t, (n, h) in k.items()}  # l'année des autres sports : [séances, heures]

def route():
    R = random.Random(42); U = R.uniform
    def semaine(act, l, f, gros, w):
        act(l + dt.timedelta(1), '18:35', 'running', R.choice(['10 x 400 m', 'Seuil 3 x 2 km', '6 x 1000 m', 'Allure semi']), 9.5 * f + 2.5, 40, (9.5 * f + 2.5) * 288)
        act(l + dt.timedelta(3), '12:20', 'running', 'Footing', 8 * f + 2.5, 35, (8 * f + 2.5) * 332)
        if R.random() < .8: act(l + dt.timedelta(4), '18:10', 'running', 'Footing', 6 * f + 2, 30, (6 * f + 2) * 336)
        if not gros: k = (14 + R.random() * 8) * f + 4; act(l + dt.timedelta(6), '09:05', 'running', 'Sortie longue', k, k * 5, k * 322)
    def autres(act, d, R):
        if d.weekday() in (0, 2): act(d, '19:00', 'strength_training', 'Renforcement', 0, 0, R.uniform(1800, 2700))
        if d.weekday() == 5 and R.random() < .5: act(d, '10:30', 'cycling', 'Vélo', U(22, 38), U(90, 260), U(3600, 5600))
    A = saison(R, {9: ('d', 'running', '10 km du Printemps', 10.0, 45, 2572), 16: ('d', 'running', 'Semi des Écluses', 21.1, 90, 5690), 20: ('d', 'running', 'Marathon des Lumières', 42.2, 210, 12390), 33: ('s', 'running', '15 km de Nuit', 15.0, 70, 4050), 41: ('d', 'running', 'Semi du Canal', 21.1, 85, 5601), 47: ('d', 'running', 'Marathon des Remparts', 42.2, 260, 12104), 50: ('d', 'running', 'Corrida de Décembre', 10.0, 38, 2521)}, semaine, autres, (21, 22, 29, 48))
    D = corps(R, 81, [63, 58, 70, 74, 49, 60, 68, 72, 77, 55, 64, 73, 76, 81], [86, 90, 88, 83, 85, 78], 3.0, dict(note=86, fc=47, hrv=71, couche=36), (66, 58, 79), (52.4, 55.1), 480, [[1240, 640, 1480], [1390, 880, 1720], [520, 260, 760]])
    S = [sortie(R, 1, '6 x 1000 m', f'{J(-1)} 18:35', 12.3, 46, 327, ({2, 3, 5, 6, 8, 9}, 243), materiel=['Tempo bleue', 312.0, 700], fcs=(130, 170)), sortie(R, 2, 'Sortie longue, bloc marathon', f'{J(-3)} 09:05', 26.2, 128, 318, (set(range(12, 22)), 279), materiel=['Route blanche', 388.0, 800], fcs=(134, 157))]
    poser(D, A, S, ['running', 'running'])
    D['estim'] = [1171, 2434, 5381, 11318]; D['records'] = {'5': [1196, J(-229)], '10': [2521, J(-10)], '21': [5601, J(-73)], '42': [12104, J(-31)]}
    D['endurance'] = dict(score=7480, seuils=[5100, 5800, 6600, 7300, 8100, 8800], v=[[J(-7 * (12 - i)), 6900 + i * 48] for i in range(13)]); D['seuil'] = dict(allure=250, fc=169, watts=351, date=J(-12)); D['capacite'] = dict(max=78.0, charge=58.6, km=52.0); D['age'] = 26
    D['seances'] = [[J(1), 'Footing 45 min', [['e', 2700, None, 118, 138, 'fc']], 2700, 'running'], [J(3), '10 x 400 m', [['w', 1200, None, 118, 138, 'fc']] + sum([[['e', None, 400, 226, 234, 'allure'], ['r', 75, None, 330, 400, 'allure']] for _ in range(10)], []) + [['c', 600, None, 110, 135, 'fc']], 3600, 'running'], [J(4), 'Sortie longue, allure marathon', [['w', 2700, None, 118, 138, 'fc'], ['e', None, 8000, 270, 276, 'allure'], ['r', 600, None, 115, 135, 'fc'], ['e', None, 6000, 270, 276, 'allure'], ['c', 900, None, 115, 135, 'fc']], 8400, 'running']]
    D['groupes'] = autres_sports(strength_training=(92, 58), cycling=(28, 35), walking=(40, 31), lap_swimming=(22, 17), mobility=(64, 16))
    D['materiel'] = [['Route blanche', 'c', 388.0, 800, 41, '2026-06-02'], ['Tempo bleue', 'c', 312.0, 700, 34, '2026-05-18'], ['Compétition jaune', 'c', 214.0, 400, 16, '2026-03-07'], ['Vieille grise', 'c', 742.0, 800, 88, '2025-02-11'], ['Ceinture porte-gourde', 'a', 156.0, None, 9, '2026-08-20'], ['Vélo de ville', 'v', 1240.0, None, 210, '2024-04-01']]
    D['reglages'] = dict(courses=[dict(d=J(32), nom='10 km des Quais', km=10, dplus=40, note=''), dict(d=J(67), nom='Semi des Ponts', km=21.1, dplus=95, note='Répétition générale'), dict(d=J(102), nom='Marathon du Fleuve', km=42.2, dplus=230, note='Objectif : moins de 3 h 10', but=1), dict(d=J(158), nom='20 km de la Vallée', km=20, dplus=150, note='')])
    return D

def trail():
    R = random.Random(27); U = R.uniform
    def semaine(act, l, f, gros, w):
        act(l + dt.timedelta(1), '18:35', 'running', R.choice(['Fractionné 8 x 400 m', 'Seuil 3 x 10 min', 'Footing + lignes droites']), 9.5 * f + 2, 60, (9.5 * f + 2) * 318)
        if not gros: act(l + dt.timedelta(3), '12:20', 'trail_running', R.choice(['Côtes', 'Côtes courtes', 'Footing vallonné']), 8 * f + 2, (260 + R.random() * 260) * f, (8 * f + 2) * 400)
        if R.random() < .6: act(l + dt.timedelta(4), '18:10', 'running', 'Footing', 7 * f + 1.5, 35, (7 * f + 1.5) * 342)
        if not gros: k = (17 + R.random() * 9) * f + 3; act(l + dt.timedelta(6), '09:05', 'trail_running', 'Sortie longue', k, (420 + R.random() * 760) * f, k * 430)
    def autres(act, d, R):
        if d.weekday() in (0, 2): act(d, '19:00', 'strength_training', 'Renforcement', 0, 0, R.uniform(2100, 3300))
        if d.weekday() == 5 and R.random() < .6: act(d, '10:30', 'cycling', 'Vélo', U(24, 40), U(90, 300), U(3600, 6200))
    t = 'trail_running'; A = saison(R, {10: ('s', t, 'Trail des Bruyères', 32, 1150, 15600), 19: ('s', t, 'Ultra des Trois Cols', 74, 4300, 38700), 27: ('s', t, 'Trail des Chamois', 46, 3100, 24700), 38: ('s', t, 'Ronde des Crêtes', 58, 2500, 28900), 46: ('s', t, 'Nocturne du Lac', 35, 900, 16500)}, semaine, autres)
    D = corps(R, 78, [61, 66, 72, 58, 44, 63, 70, 75, 68, 52, 60, 71, 74, 78], [84, 88, 91, 79, 82, 76], 5.0, dict(note=87, fc=48, hrv=66, couche=48), (62, 55, 74), (51.2, 53.8), 520, [[1180, 620, 1450], [1320, 900, 1700], [410, 260, 790]])
    S = [sortie(R, 1, 'Seuil 3 x 10 min', f'{J(-1)} 18:35', 11.4, 58, 345, ({2, 3, 5, 6, 8, 9}, 275), materiel=['Route blanche', 388.0, 800]), sortie(R, 2, 'Sortie longue', f'{J(-3)} 09:05', 24.6, 980, 368, materiel=['Trail bleue', 214.0, 800])]; poser(D, A, S, ['running', t])
    D['estim'] = [1198, 2491, 5538, 11690]; D['records'] = {'5': [1232, J(-256)], '10': [2548, J(-80)], '21': [5702, J(-297)], '42': [12390, J(-423)]}
    D['endurance'] = dict(score=7060, seuils=[5100, 5800, 6600, 7300, 8100, 8800], v=[[J(-7 * (12 - i)), 6600 + i * 38] for i in range(13)]); D['cote'] = dict(score=68, force=71, endurance=64, v=[[J(3 * i - 90), round(54 + 14 * (i / 30) + 2 * math.sin(i / 2))] for i in range(30)] + [[iso(AUJ), 68]])
    D['seuil'] = dict(allure=254, fc=168, watts=342, date=J(-16)); D['capacite'] = dict(max=72.0, charge=54.0, km=49.0); D['age'] = 27
    D['seances'] = [[J(1), 'Côtes 8 x 2 min', [['w', 900, None, 115, 138, 'fc']] + sum([[['e', 120, None, 155, 170, 'fc'], ['r', 120, None, 110, 135, 'fc']] for _ in range(8)], []) + [['c', 600, None, 110, 135, 'fc']], 3420, 'running'], [J(3), 'Footing 50 min', [['e', 3000, None, 118, 138, 'fc']], 3000, 'running'], [J(4), 'Sortie longue, bloc rythmé', [['w', 2700, None, 118, 138, 'fc'], ['e', 3600, None, 145, 156, 'fc'], ['r', 600, None, 115, 135, 'fc'], ['e', 1800, None, 145, 156, 'fc'], ['c', 1500, None, 115, 135, 'fc']], 10200, 'running']]
    D['groupes'] = autres_sports(strength_training=(96, 71), cycling=(44, 52), hiking=(18, 46), indoor_climbing=(31, 43), mobility=(88, 22), lap_swimming=(14, 11))
    D['materiel'] = [['Trail bleue', 'c', 214.0, 800, 19, '2026-09-05'], ['Route blanche', 'c', 388.0, 800, 41, '2026-06-02'], ['Trail noire', 'c', 705.0, 800, 63, '2025-05-14'], ['Compétition jaune', 'c', 462.0, 600, 37, '2025-11-22'], ['Sac 12 litres', 'a', 384.0, None, 14, '2025-06-01'], ['Bâtons carbone', 'a', 296.0, None, 11, '2025-08-16'], ['Vélo de ville', 'v', 860.0, None, 142, '2024-04-01']]
    D['reglages'] = dict(courses=[dict(d=J(25), nom='Trail des Bruyères', km=32, dplus=1150, note=''), dict(d=J(74), nom='Semi du Printemps', km=21.1, dplus=90, note=''), dict(d=J(109), nom='Ronde des Crêtes', km=58, dplus=2500, note='Répétition générale'), dict(d=J(151), nom='Ultra des Trois Cols', km=82, dplus=5100, note='Objectif : finir avant la nuit', but=1)]); return D

def velo():
    R = random.Random(77); U = R.uniform
    def semaine(act, l, f, gros, w):
        act(l + dt.timedelta(1), '18:40', 'virtual_ride', R.choice(['Home trainer, 4 x 8 min', 'Home trainer, sweet spot', 'Home trainer, cadence']), 30 * f + 6, 0, (30 * f + 6) * 118)
        if R.random() < .75: k = 32 * f + 12; act(l + dt.timedelta(3), '18:05', 'road_biking', 'Sortie du jeudi', k, k * U(7, 11), k * U(126, 140))
        if R.random() < .35: k = 24 * f + 10; act(l + dt.timedelta(5), '10:00', 'gravel_cycling', 'Gravel en forêt', k, k * U(8, 13), k * U(165, 190))
        if not gros: k = (52 + R.random() * 48) * f + 16; act(l + dt.timedelta(6), '08:45', 'road_biking', 'Sortie longue', k, k * U(11, 19), k * U(128, 146))
    def autres(act, d, R):
        if d.weekday() in (0, 4): act(d, '19:00', 'strength_training', 'Renforcement', 0, 0, R.uniform(1800, 2700))
        if d.weekday() == 2 and R.random() < .6: act(d, '12:20', 'running', 'Footing', U(6, 9), U(20, 60), U(2100, 3000))
    b = 'road_biking'; A = saison(R, {11: ('d', b, 'Cyclo des Vignes', 96, 1180, 12600), 18: ('s', b, 'Ascension du Grand Col', 74, 2350, 14300), 24: ('d', b, 'Les Trois Vallées', 132, 3150, 22400), 31: ('s', b, 'Tour du Lac', 148, 1420, 19000), 37: ('d', b, 'La Grimpée des Bergers', 88, 2720, 17100), 44: ('d', b, 'Boucle des Gorges', 110, 1890, 15900)}, semaine, autres, (15, 28, 40), lambda w: .68 + .32 * math.sin((w - 11) / 52 * 2 * math.pi))
    D = corps(R, 74, [58, 63, 70, 66, 47, 59, 68, 73, 71, 54, 62, 69, 76, 74], [82, 79, 86, 77, 81, 80], 7.0, dict(note=84, fc=49, hrv=63, couche=52), (60, 52, 72), (50.8, 53.2), 560, [[1420, 760, 1690], [1180, 780, 1540], [340, 190, 640]])
    S = [sortie(R, 1, 'Sortie des coteaux', f'{J(-1)} 14:10', 48.6, 560, 128, vit=.017, materiel=['Vélo de route', 6240.0, None], fcs=(128, 160)), sortie(R, 2, 'Boucle des Trois Cols', f'{J(-3)} 08:45', 96.4, 1840, 126, vit=.019, materiel=['Vélo de route', 6240.0, None], fcs=(126, 160), alt=430)]; poser(D, A, S, [b, b])
    D['puissance'] = dict(ftp=248, date=J(-19), vieux=0); D['courbe'] = [['5s', 842, J(-44)], ['30s', 561, J(-31)], ['1min', 438, J(-31)], ['5min', 312, J(-17)], ['10min', 281, J(-3)], ['20min', 262, J(-3)], ['60min', 239, J(-3)]]
    D['recordsV'] = {'long': [148200, J(-150)], 'dplus': [3150, J(-198)], 'q40': [4020, J(-94)], 'w20': [262, J(-3)]}
    D['endurance'] = dict(score=7010, seuils=[5100, 5800, 6600, 7300, 8100, 8800], v=[[J(-7 * (12 - i)), 6500 + i * 42] for i in range(13)]); D['age'] = 28
    D['seances'] = [[J(1), 'Home trainer, 4 x 8 min', [['w', 900, None, 130, 170, 'watts']] + sum([[['e', 480, None, 245, 260, 'watts'], ['r', 240, None, 110, 140, 'watts']] for _ in range(4)], []) + [['c', 600, None, 100, 130, 'watts']], 4380, 'cycling'], [J(3), 'Endurance 2 h', [['e', 7200, None, 120, 140, 'fc']], 7200, 'cycling'], [J(4), 'Sortie longue, 3 bosses au seuil', [['w', 2700, None, 118, 138, 'fc'], ['e', 1200, None, 235, 250, 'watts'], ['r', 900, None, 110, 140, 'watts'], ['e', 1200, None, 235, 250, 'watts'], ['r', 900, None, 110, 140, 'watts'], ['e', 1200, None, 235, 250, 'watts'], ['c', 2400, None, 115, 135, 'fc']], 10500, 'cycling']]
    D['groupes'] = autres_sports(strength_training=(84, 52), hiking=(15, 38), running=(38, 27), mobility=(52, 13), lap_swimming=(12, 9))
    D['materiel'] = [['Vélo de route', 'v', 6240.0, None, 118, '2024-03-10'], ['Gravel vert', 'v', 1870.0, None, 46, '2025-04-19'], ['Vélo de tous les jours', 'v', 940.0, None, 204, '2023-09-01'], ['Chaussures de course', 'c', 236.0, 800, 31, '2026-01-12']]
    D['reglages'] = dict(courses=[dict(d=J(74), nom='Cyclo des Vignes', km=96, dplus=1180, note=''), dict(d=J(123), nom='Ascension du Grand Col', km=74, dplus=2350, note='Test avant le grand jour'), dict(d=J(172), nom='La Ronde des Cols', km=138, dplus=3650, note='Objectif : finir en moins de 7 h', but=1), dict(d=J(228), nom='Tour du Lac', km=148, dplus=1420, note='')]); return D

if __name__ == '__main__':
    for nom, f in dict(trail=trail, route=route, velo=velo).items():
        if (ICI / nom).exists(): d = f(); (ICI / nom / 'exemple.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8'); print(nom, len(d['activites']), 'activités')
