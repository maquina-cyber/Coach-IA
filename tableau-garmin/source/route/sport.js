/* Réglages du style route : « La Ligne bleue ». */
const SPORT = {
  id: 'route', nom: 'La Ligne bleue', quoi: 'course sur route', filtre: 'running', type: /run/, haut: false, sans: ['get_hill_score'], suffixe: / (Trail|Course à pied|Running)$/i,
  poids: a => a[4], poidsCourse: c => c.km || 0,
  banal: /^(sortie|footing|seuil|c[ôo]tes?\b|fractionn|endurance|ef\b|vma|r[ée]cup|run\b|course$|course à pied|allure|tempo|\d+ ?[x×]|test|activit)/i,
  mots: {
    go: 'Je cours.', doux: 'Je cours tranquille.', peux: 'Tu peux courir, sans forcer.', sport: 'Course', total: 'Course à pied', temps: 'Temps de course', jours: "J'ai couru",
    chaque: 'Chaque tour est une semaine de course', haut: 'La plus haute', vise: 'Choisis ta prochaine course.', or: 'En lignes d’or, les tours qu’il te reste à construire',
    dessine: 'Pas encore de course. Ajoute ton prochain dossard, sa tour sortira de terre.', defi: ['Ce qu’il va falloir courir', 'Ce qu’il va falloir courir'], exemple: 'Marathon de Paris', des: 'de course'
  },
  perf: ['chronos', 'allures', 'vo2', 'moteur'], annee: ['total', 'sports', 'mois', 'journees'], mesures: [['km', 'Km'], ['h', 'Heures']],
  annonce: c => prevu(c) ? `<p class="info">Garmin me voit en <b>${chrono(prevu(c))}</b>, soit ${allure(prevu(c) / c.km)} par km.</p>` : '',
  detail: c => prevu(c) ? ` <small>${chrono(prevu(c))} annoncé</small>` : '',
  cadre: (petit, cale, H) => { const wl = petit ? .487 + cale : .4665; return { hy: (petit ? .388 : .362) + cale, hs: (petit ? .452 : .424) + cale, wl, sb: wl - (petit ? 22 : 24) / H, sa: petit ? .006 : .009, tree: 1 } },
  suivre: (petit, cale, H) => { const wl = petit ? .487 + cale : .4665; return { sa: petit ? .022 : .034, sb: wl - 34 / H, shw: petit ? 7 : 3.6, fol: 1, tree: 1 } },
  plancher: [900, 30], marge: 10, pied: 10, repere: 30, arbres: 1, degage: 1,
  icones: { sortie: '<path d="M8.500 4 4 20M15.500 4 20 20M12 5v2.500M12 11v3M12 17.500V20"/>', annee: '<path d="M3 20h18M5 20V11h4.500v9M9.500 20V5h5v15M14.500 20v-7H19v7M12 5V2.500"/>' },
  flane: 2.1, defile: v => 16 * v,
  perso: (p, k, ang, o) => silhouette(p, k, ang, { dossard: 1, v: o.v, peau: '#e9b98f', short: '#1c2b52', chaussure: '#ff5a3c' }),
  // peloton : 12 images d'une foulée, dessinées une fois, puis réutilisées
  peloton: { n: [18, 9], suivi: 7, cadence: [1.12, 1.34], allures: [2.2, 3.6], couleurs: ['#e5484d', '#2f6bff', '#f3f5fa', '#17a589', '#ff8a34', '#8b5cf6', '#26c6da', '#f2c230', '#ec6aa8', '#7d8597'], image: (p, v) => silhouette(p, 1, 0, { foule: 1, v }) },
  arches: suivi => suivi ? [[0, 'DÉPART'], [1, 'ARRIVÉE']] : [[petit ? .80 : .845, 'ARRIVÉE']],
  // arche vue de trois quarts : [derrière les coureurs, devant]
  arche: (k, t) => { const w = 78, h = 66, d = 15, p = (x, y, c) => `<path d="M${x - 2.6},${y}v${-h}h5.2v${h}z" fill="${c}"/><path d="M${x - 5},${y}h10v-3.500h-10z" fill="#16203a"/>`;
    return [`<g transform="scale(${k})">${p(0, -7, '#1b4fd6')}<path d="M-2.6,${-h - 7}L${w + 2.6},${-h + d - 7}v17L-2.600,${-h + 10}z" fill="#1f5eff"/><path d="M-2.6,${-h + 6.6}L${w + 2.6},${-h + d + 6.6}v3.400L-2.600,${-h + 10}z" fill="#ffd45e"/><g transform="matrix(1 ${(d / w).toFixed(3)} 0 1 ${w / 2} ${-h + d / 2 - 7})"><text x="0" y="12" text-anchor="middle" style="fill:#fff;font-size:12.500px;font-weight:800;letter-spacing:.06em">${t}</text></g></g>`, `<g transform="scale(${k})">${p(w, d - 7, '#2a6bff')}</g>`] },
  borne: (x, y, q, texte) => `<path d="M${x},${y}v-24" stroke="#dfe6f5" stroke-width="1.6"/>` + (texte ? `<rect x="${x - 14}" y="${y - 40}" width="28" height="17" rx="3.500" fill="#1f5eff" stroke="#fff" stroke-width="1.300"/><text x="${x}" y="${y - 27}" text-anchor="middle" style="fill:#fff;font-size:11.500px;font-weight:700">${q}</text>` : ''),
  // la nuit, une péniche amarrée au quai
  nuit: { ou: 'eau', x: [.50, .46], k: [1.15, .82], svg: '<ellipse cx="4" cy="-9" rx="74" ry="18" fill="url(#halo)" opacity=".38"/><path d="M-62-8H58Q66-8 70-13L66-1Q64 4 54 4H-52Q-60 4-62-3Z" fill="#141a30"/><path d="M-62-8H58Q66-8 70-13" fill="none" stroke="#5f79b8" stroke-width="1.200"/><path d="M-46-8V-19H22V-8Z" fill="#232c4d"/><path d="M-49-19H25V-21.500H-49Z" fill="#3a4675"/><path d="M-46-26H-28V-19H-46Z" fill="#2b3560"/><g fill="#ffd58a"><rect x="-43" y="-24.500" width="5.500" height="4"/><rect x="-35.500" y="-24.500" width="5.500" height="4"/><rect x="-24" y="-16.500" width="8" height="5" rx="1"/><rect x="-11" y="-16.500" width="8" height="5" rx="1"/><rect x="2" y="-16.500" width="8" height="5" rx="1"/></g><path d="M40-8V-30" stroke="#5f79b8" stroke-width="1.100"/><path d="M-49-21.500Q-20-27 25-21.500T58-9" fill="none" stroke="#5f79b8" stroke-width=".600"/><g fill="#ffe9a8"><circle cx="-10" cy="-24.200" r="1.100"/><circle cx="4" cy="-24" r="1.100"/><circle cx="18" cy="-22.600" r="1.100"/><circle cx="30" cy="-19.500" r="1.100"/><circle cx="42" cy="-15.500" r="1.100"/></g><circle cx="40" cy="-31" r="1.600" fill="#ff7d6e"/>' },
  dessin: {
    frise: (q, y, l, k, c) => { const b = Math.max(4, l * .52); return `<path class="vif" d="M${q - b},${y}V${y - k * .62}H${q - b * .66}V${y - k * .86}H${q - b * .3}V${y - k}H${q + b * .3}V${y - k * .86}H${q + b * .66}V${y - k * .62}H${q + b}V${y}Z" fill="${c}" stroke="#17203c" stroke-width="1.500" stroke-linejoin="round"/>` },
    cal: (cx, cy, q) => `<g class="vif"><path d="M${cx - q * .62},${cy + q}V${cy - q * .95}" stroke="var(--or)" stroke-width="2" stroke-linecap="round"/><path d="M${cx - q * .62},${cy - q * .9}H${cx + q * .85}L${cx + q * .45},${cy - q * .38}L${cx + q * .85},${cy + q * .14}H${cx - q * .62}Z" fill="var(--or)"/></g>`,
    defi: (cx, y, b, k, c) => { b *= .78; let f = ''; const pas = Math.max(6, k / 9); for (let v = y - 7; v > y - k * .60; v -= pas) f += `M${(cx - b * .72).toFixed(1)},${v.toFixed(1)}H${(cx + b * .72).toFixed(1)}`; return `<path class="vif" d="M${cx - b},${y}V${y - k * .64}H${cx - b * .68}V${y - k * .88}H${cx - b * .32}V${y - k}H${cx + b * .32}V${y - k * .88}H${cx + b * .68}V${y - k * .64}H${cx + b}V${y}Z" fill="${c}"/><path d="${f}" stroke="#17132e" stroke-width="2.200" stroke-dasharray="4 3" opacity=".34"/><path d="M${cx + b * .32},${y - k}V${y - k * .88}H${cx + b * .68}V${y - k * .64}H${cx + b}V${y}H${cx + b * .42}V${y - k * .62}H${cx + b * .12}V${y - k}Z" fill="#17132e" opacity=".20"/>` }
  },
  aplat: (P, W, y) => { const c = W / 54; let s = ''; P.forEach((p, i) => { const q = (p.x + .5) * c, h = p.h / 9 * y * .66, w = c * .40; s += `<rect x="${q - w}" y="${y - h}" width="${w * 2}" height="${h}" fill="${i < 5 ? '#3d5a94' : '#2a3f70'}"/><rect x="${q + w * .4}" y="${y - h}" width="${w * .6}" height="${h}" fill="#f0b48c" opacity=".55"/>` }); return s }
};
