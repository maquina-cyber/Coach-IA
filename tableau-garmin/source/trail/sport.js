/* Réglages du style trail : « Le Massif ». */
const SPORT = {
  id: 'trail', nom: 'Le Massif', quoi: 'trail', filtre: 'running', type: /run/, suffixe: / (Trail|Course à pied|Running)$/i,
  poids: a => a[5] + a[4] * 8, poidsCourse: c => (c.dplus || 0) + (c.km || 0) * 10,
  banal: /^(sortie|footing|seuil|c[ôo]tes?\b|fractionn|endurance|ef\b|vma|r[ée]cup|run\b|course|trail$|test|activit)/i,
  mots: {
    go: 'Je cours.', doux: 'Je cours tranquille.', peux: 'Tu peux courir, sans forcer.', sport: 'Course', total: 'Course à pied', temps: 'Temps de course', jours: "J'ai couru",
    chaque: 'Chaque sommet est une semaine de course', haut: 'Le plus haut', vise: 'Choisis ton prochain sommet.', or: 'En lignes d’or, les sommets qu’il te reste à grimper',
    dessine: 'Pas encore de course. Ajoute ton prochain objectif, la montagne le dessinera.', defi: ['Ce qu’il va falloir grimper', 'Ce qu’il va falloir courir'], exemple: 'Marathon du Mont-Blanc', des: 'de course'
  },
  perf: ['vo2', 'chronos', 'endurance', 'seuil'], annee: ['total', 'sports', 'mois', 'journees'], mesures: [['dp', 'Montée'], ['km', 'Km']],
  cadre: (petit, cale) => petit ? { hy: .382 + cale, hs: .447 + cale, wl: .474 + cale, sb: .468 + cale, sa: .020, tree: .9 } : { hy: .365, hs: .428, wl: .455, sb: .449, sa: .033, tree: 1 },
  suivre: (petit, cale) => petit ? { sa: .046, sb: .464 + cale, shw: 7, fol: 1, tree: .5 } : { sa: .080, sb: .443, shw: 3.6, fol: 1, tree: .6 },
  pied: 0,
  flane: 1.75, defile: v => 16 * v, // allure hors rejeu (m/s) ; taille du pas à l'écran
  perso: (p, k, ang, o) => silhouette(p, k, ang, { lampe: 1, sac: 1, v: o.v }),
  borne: (x, y, q, texte) => `<path d="M${x},${y}v-13" stroke="#fff" stroke-width="1.5" opacity=".8"/><circle cx="${x}" cy="${y - 13}" r="2.2" fill="#fff"/>` + (texte ? `<text x="${x}" y="${y - 20}" text-anchor="middle" style="fill:#fff;font-size:12px">${q}</text>` : ''),
  nuit: { ou: 'rive', x: [.515, .50], k: [.95, .72], svg: '<ellipse cx="0" cy="2" rx="46" ry="16" fill="url(#halo)" opacity=".55"/><path d="M-24 1C-20-15-9-23 0-23S20-15 24 1Z" fill="url(#feu)"/><path d="M0-23C-3-13-6-5-8 1H8C6-5 3-13 0-23Z" fill="#fff0b8" opacity=".75"/><path d="M-24 1C-20-15-9-23 0-23S20-15 24 1M0-23V1M-13-16Q-14-6-15 1M13-16Q14-6 15 1" fill="none" stroke="#5c2a14" stroke-width="1" opacity=".55"/>' },
  // la même forme partout : une montagne
  dessin: {
    frise: (q, y, l, k, c) => `<path class="vif" d="M${q - l},${y}L${q - l * .30},${y - k * .72}L${q},${y - k}L${q + l * .38},${y - k * .60}L${q + l},${y}Z" fill="${c}" stroke="#1b1638" stroke-width="1.5" stroke-linejoin="round"/>`,
    cal: (cx, cy, q) => `<path class="vif" d="M${cx - q},${cy + q * .72}L${cx - q * .28},${cy - q * .5}L${cx},${cy - q}L${cx + q * .36},${cy - q * .25}L${cx + q},${cy + q * .72}Z" fill="var(--or)"/>`,
    defi: (cx, y, b, k, c) => `<path class="vif" d="M${cx - b},${y}L${cx - b * .34},${y - k * .62}L${cx - b * .16},${y - k * .58}L${cx},${y - k}L${cx + b * .22},${y - k * .7}L${cx + b * .34},${y - k * .66}L${cx + b},${y}Z" fill="${c}"/><path d="M${cx},${y - k}L${cx + b * .22},${y - k * .7}L${cx + b * .34},${y - k * .66}L${cx + b},${y}H${cx + b * .16}L${cx + b * .1},${y - k * .5}Z" fill="#17132e" opacity=".28"/>`
  },
  aplat: (P, W, y) => { const c = W / 54; let s = ''; P.forEach((p, i) => { const q = (p.x + .5) * c, h = p.h / 9 * y * .66, w = h * .82 + 10; s += `<path d="M${q - w},${y}L${q - w * .32},${y - h * .60}L${q},${y - h}L${q + w * .36},${y - h * .52}L${q + w},${y}Z" fill="${i < 5 ? '#5a2f5e' : '#3d2450'}"/><path d="M${q},${y - h}L${q + w * .36},${y - h * .52}L${q + w},${y}H${q + w * .1}L${q + w * .12},${y - h * .5}Z" fill="#c9785e" opacity=".55"/>` }); return s }
};
