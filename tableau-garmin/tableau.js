#!/usr/bin/env node
/* Fabrique le tableau de bord d'une personne, à partir de ses données Garmin lues par Claude avec le connecteur MissingMCP.
   Mode d'emploi complet : MODE-D-EMPLOI.md. Rien n'est envoyé nulle part : ce programme lit et écrit seulement dans le dossier courant.

   node tableau.js route                          → liste les appels à faire, ou écrit tableau.html quand tout est là
   node tableau.js route --courses courses.json   → avec les prochaines courses
   node tableau.js route --base donnees.json      → mise à jour : beaucoup moins d'appels
   node tableau.js route --leger                  → si les longues réponses ne sont pas rangées dans des fichiers
   node tableau.js route --connectee              → page qui lira Garmin toute seule (abonnement Claude payant)
   node tableau.js route --donnees donnees.json   → page à partir d'un donnees.json déjà prêt */
const fs = require('fs'), path = require('path'), vm = require('vm');
const STYLES = ['trail', 'route', 'velo'], A = process.argv.slice(2), style = A[0], opt = n => { const i = A.indexOf('--' + n); return i < 0 ? null : A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true };
const dire = t => console.log(t), stop = t => { console.error('ARRÊT : ' + t); process.exit(1) };
process.env.TZ = typeof opt('fuseau') === 'string' ? opt('fuseau') : 'Europe/Paris';
if (!STYLES.includes(style)) stop(`choisis un style : ${STYLES.join(', ')}. Exemple : node tableau.js route`);

const lireFichier = f => { try { return fs.readFileSync(f, 'utf8') } catch { stop(`fichier introuvable : ${f}`) } };
const lireJson = f => { const t = lireFichier(f); try { return JSON.parse(t) } catch (e) { stop(`${f} n'est pas du JSON valide (${e.message}). Corrige-le puis relance.`) } };
const ecrire = (f, t) => fs.writeFileSync(f, t);

// le même lecteur que la page : une seule règle de calcul pour tout le monde
const bac = vm.createContext({ setTimeout, petit: false });
vm.runInContext(['source/' + style + '/sport.js', 'source/commun/garmin.js'].map(f => lireFichier(path.join(__dirname, f))).join('\n') + '\n;globalThis.Garmin = Garmin; globalThis.SPORT = SPORT', bac);
const { Garmin, SPORT } = bac;

// ---------- les prochaines courses ----------
function lireCourses(f) {
  let L = lireJson(f); if (!Array.isArray(L)) L = L.courses; if (!Array.isArray(L)) stop(`${f} doit contenir une liste de courses`);
  return L.map((c, i) => {
    const nom = String(c.nom || '').trim().slice(0, 60), b = String(c.d || c.date || ''), m = b.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/), d = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : b;
    if (!nom || !/^\d{4}-\d\d-\d\d$/.test(d) || isNaN(Date.parse(d))) stop(`course n° ${i + 1} : il faut un nom et une date AAAA-MM-JJ (reçu : ${JSON.stringify(c)})`);
    const n = v => v == null || v === '' ? null : isFinite(+String(v).replace(',', '.')) ? +String(v).replace(',', '.') : null;
    return { d, nom, km: n(c.km), dplus: n(c.dplus ?? c.montee), note: String(c.note || '').slice(0, 90), but: c.but ? 1 : 0 }
  }).sort((a, b) => a.d < b.d ? -1 : 1);
}

// ---------- formes courtes : quand une longue réponse s'affiche dans la conversation, Claude la recopie en lignes ----------
const COURT = {
  get_activities_by_date: ['["AAAA-MM-JJ HH:MM:SS", type, nom, duration_seconds, distance_meters, elevation_gain_meters, id, avg_hr_bpm, max_hr_bpm]', L => ({ activities: L.map(x => ({ start_time: x[0], type: x[1], name: x[2], duration_seconds: x[3], distance_meters: x[4], elevation_gain_meters: x[5], id: x[6], avg_hr_bpm: x[7], max_hr_bpm: x[8] })), has_more: false })],
  get_sleep_summary_range: ['[date, sleep_score, deep_sleep_seconds, light_sleep_seconds, rem_sleep_seconds, awake_seconds, resting_heart_rate_bpm, avg_overnight_hrv]', L => ({ nights: L.map(x => ({ date: x[0], sleep_score: x[1], deep_sleep_seconds: x[2], light_sleep_seconds: x[3], rem_sleep_seconds: x[4], awake_seconds: x[5], sleep_seconds: x[2] + x[3] + x[4], resting_heart_rate_bpm: x[6], avg_overnight_hrv: x[7] })) })],
  get_hrv_trend: ['[date, last_night_avg_hrv_ms, weekly_avg_hrv_ms]', L => ({ trend: L.map(x => ({ date: x[0], last_night_avg_hrv_ms: x[1], weekly_avg_hrv_ms: x[2] })) })],
  get_training_load_trend: ['[date, atl, ctl, optimal_chronic_load_min, optimal_chronic_load_max]', L => ({ trend: L.map(x => ({ date: x[0], atl: x[1], ctl: x[2], optimal_chronic_load_min: x[3], optimal_chronic_load_max: x[4] })) })],
  get_vo2max_trend: ['[date, vo2_max]', L => ({ trend: L.map(x => ({ date: x[0], vo2_max: x[1] })) })],
  get_hill_score: ['[date, overall], la première ligne étant [latest_overall_score, latest_strength_score, latest_endurance_score]', L => ({ latest_overall_score: L[0][0], latest_strength_score: L[0][1], latest_endurance_score: L[0][2], daily_scores: L.slice(1).map(x => ({ date: x[0], overall: x[1] })) })]
};
const LEGER = ['annee', 'get_morning_training_readiness', 'get_sleep_data', 'get_activity_resampled_stream', 'get_gear', 'get_activity_gear', 'get_hill_score', 'get_calendar_events', 'get_power_duration_curve'];

// ---------- contrôle des données avant de fabriquer la page ----------
function verifier(d) {
  const E = [], M = [], date = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d/.test(s), nb = v => typeof v === 'number' && isFinite(v), liste = (k, n, test, texte) => { const L = d[k]; if (L == null) return M.push(k); if (!Array.isArray(L)) return E.push(`${k} doit être une liste`); L.forEach((x, i) => { if (!Array.isArray(x) || x.length < n || !test(x)) E.push(`${k}, ligne ${i + 1} : attendu ${texte}, reçu ${JSON.stringify(x).slice(0, 120)}`) }) };
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(d.maj || '')) E.push('maj : attendu AAAA-MM-JJTHH:MM');
  liste('activites', 6, x => date(x[0]) && typeof x[1] === 'string' && nb(x[3]) && nb(x[4]) && nb(x[5]), '[date heure, type, nom, secondes, km, montée en m]'); if (Array.isArray(d.activites)) { const k = d.activites.find(x => x[4] > 1000 && x[3] / x[4] < 60); if (k) E.push(`activites : ${k[4]} km en ${k[3]} s, la distance semble être en mètres au lieu de km`) }
  liste('nuits', 8, x => date(x[0]) && nb(x[1]) && nb(x[2]) && x[2] < 600, '[date, note, profond, léger, paradoxal, éveillé en minutes, cœur au repos, HRV]');
  if (d.forme) { if (!nb(d.forme.score) || d.forme.score > 100) E.push('forme.score : attendu un nombre de 0 à 100'); if (!date(d.forme.releve)) E.push('forme.releve : date manquante') } else M.push('forme');
  liste('sorties', 0, () => true, ''); E.splice(0, E.length, ...E.filter(t => !/^sorties, ligne/.test(t))); (Array.isArray(d.sorties) ? d.sorties : []).forEach((s, i) => { if (!date(s.d) || !nb(s.km) || !nb(s.s) || !Array.isArray(s.kms) || !s.kms.length) E.push(`sorties, n° ${i + 1} : il manque d, km, s ou kms`) });
  for (const k of ['hrv', 'vo2']) if (d[k] && (!date(d[k].debut) || !Array.isArray(d[k].v))) E.push(`${k} : attendu {debut, v:[…]}`); else if (!d[k]) M.push(k);
  if (d.charge && !Array.isArray(d.charge.v)) E.push('charge.v : attendu une liste'); else if (!d.charge) M.push('charge');
  return { E, M };
}
const NOMS = { forme: 'score de forme', nuits: 'sommeil', hrv: 'HRV', vo2: 'VO2max', charge: 'charge', sorties: 'détail des sorties', activites: 'activités' };

function fabriquer(d, connectee) {
  const f = path.join(__dirname, 'styles', style + '.html'), page = lireFichier(f).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, ''), a = page.indexOf('<script type="application/json" id="donnees">'), b = page.indexOf('</script>', a); if (a < 0) stop('page du style abîmée : clone de nouveau le dépôt');
  // plus légère à relire avant d'être créée : la police vient de Google Fonts, et une page remplie n'a pas besoin du lecteur Garmin
  const alleger = t => { t = t.replace(/@font-face\{[^}]*data:font[^}]*\}\n?/, '').replace('<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geologica:wght@100..900&display=swap">\n<style>');
    return connectee ? t : t.replace(/<script>\n\/\* Lecture de Garmin par le connecteur[\s\S]*?<\/script>/, '<script>\n// Page remplie : elle ne lit pas Garmin elle-même, il lui faut seulement ses dates.\nconst Garmin = { iso: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}` };\n</script>') };
  // « < » est neutralisé : un nom d'activité ne peut pas ajouter de code à la page
  // une ligne par activité, par nuit, par sujet : à la mise à jour, on voit d'un coup d'œil ce qui a changé
  const lignes = o => '{\n' + Object.entries(JSON.parse(JSON.stringify(o))).map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) && v[0] && typeof v[0] === 'object' ? `[\n${v.map(x => JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n') + '\n}';
  if (fs.existsSync('tableau.html')) fs.copyFileSync('tableau.html', 'tableau.precedent.html');
  const json = lignes(d).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  ecrire('tableau.html', alleger(page.slice(0, a)) + '<script type="application/json" id="donnees">\n' + json + '\n' + alleger(page.slice(b))); return fs.statSync('tableau.html').size;
}

(async () => {
  const courses = opt('courses') ? lireCourses(opt('courses')) : null, dossier = process.cwd();
  if (opt('connectee')) {
    const d = lireJson(path.join(__dirname, 'source', style, 'exemple.json')); if (courses) d.reglages = { courses, perso: 1 }; fabriquer(d, true);
    dire(`PAGE PRÊTE : ${dossier}/tableau.html\n\nSuite :\n1. Crée l'artefact privé à partir de ce fichier, titre « ${SPORT.nom} ».\n2. Déclare ce que la page a le droit d'utiliser. Mets le nom exact du connecteur chez la personne à la place de MissingMCP s'il est différent :\n${JSON.stringify({ ui: { claims: 'all' }, db: { rules: ['garmin', 'reglages'].map(p => ({ path: p, read: 'owner', write: 'owner' })) }, mcp: { servers: [{ server: 'MissingMCP', tools: [...Garmin.OUTILS] }] } })}\nSi tu n'as pas d'outil pour déclarer un connecteur, fais plutôt la page remplie : même commande sans --connectee.\n3. Dis à la personne d'ouvrir la page sur ordinateur, de cliquer sur « Mettre mes données » et d'autoriser MissingMCP.`); return;
  }
  let donnees;
  if (opt('donnees')) { donnees = lireJson(opt('donnees')); delete donnees.exemple }
  else {
    // appels.json : ce qu'il faut demander ; reponses.json : ce que Claude a reçu
    const vieux = fs.existsSync('appels.json') ? lireJson('appels.json') : null, suite = vieux?.debut <= Date.now() && Date.now() - vieux.debut < 216e5 && vieux.style === style, debut = suite ? vieux.debut : Date.now(), appels = suite ? vieux.appels : {}, rep = fs.existsSync('reponses.json') && Object.keys(appels).length ? lireJson('reponses.json') : {}, base = typeof opt('base') === 'string' ? lireJson(opt('base')) : null;
    const cle = (o, a) => o + ' ' + JSON.stringify(Object.fromEntries(Object.entries(a).sort())), par = new Map(Object.entries(appels).map(([n, x]) => [cle(x.outil, x.args), n])), manque = [];
    const valeur = (n, o) => { let v = rep[n]; if (typeof v === 'string' && v.length < 1000 && !/^\s*[[{]/.test(v) && !/^No\b/.test(v)) { if (!fs.existsSync(v)) stop(`reponses.json, ${n} : le fichier ${v} n'existe pas`); v = fs.readFileSync(v, 'utf8') }
      if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v) } catch (e) { stop(`reponses.json, ${n} (${o}) : JSON illisible (${e.message})`) } } if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && 'result' in v) v = v.result;
      if (typeof v === 'number' && o === 'get_morning_training_readiness') v = { context: 'AFTER_WAKEUP_RESET', score: v };
      if (COURT[o] && Array.isArray(v)) { if (!v.every(Array.isArray)) stop(`reponses.json, ${n} (${o}) : la forme courte est une liste de lignes ${COURT[o][0]}`); v = COURT[o][1](v) } return v };
    const appel = async (o, a) => { let n = par.get(cle(o, a)); if (!n) { n = 'A' + (Object.keys(appels).length + 1); appels[n] = { outil: o, args: a }; par.set(cle(o, a), n) } if (!(n in rep)) { manque.push(n); throw { code: 'a_lire' } } return { payload: valeur(n, o) } };
    const r = await Garmin.lire(appel, base, () => { }, new Date(debut), opt('complet') ? [] : opt('leger') ? LEGER : ['get_morning_training_readiness']);
    ecrire('appels.json', JSON.stringify({ debut, style, appels }, null, 1));
    if (manque.length) {
      dire(`${manque.length} APPELS À FAIRE avec le connecteur MissingMCP (lecture seule). Fais-les par groupes, sans rien analyser :\n`); for (const n of manque) dire(`${n}  ${appels[n].outil}  ${JSON.stringify(appels[n].args)}`);
      dire(`\nPuis complète ${dossier}/reponses.json (garde ce qui y est déjà), une ligne par appel :\n- réponse enregistrée dans un fichier : "A1": "/chemin/du/fichier"\n- réponse courte affichée dans la conversation : "A2": { la réponse, telle quelle }\n- « No data », erreur ou outil absent : "A3": null`); const longs = [...new Set(manque.map(n => appels[n].outil))].filter(o => COURT[o]);
      if (longs.length) dire(`\nSi une de ces réponses s'affiche en entier dans la conversation au lieu d'aller dans un fichier, recopie-la en lignes courtes :\n${longs.map(o => `- ${o} : [${COURT[o][0]}, …]`).join('\n')}`); dire('\nEt relance la même commande.'); return;
    }
    donnees = r.donnees;
  }
  if (courses) donnees.reglages = { ...(donnees.reglages || {}), courses };
  const { E, M } = verifier(donnees); if (E.length) stop(`${E.length} erreur(s) dans les données :\n- ${E.slice(0, 12).join('\n- ')}`);
  ecrire('donnees.json', JSON.stringify(donnees)); const t = fabriquer(donnees), n = (donnees.activites || []).filter(a => SPORT.type.test(a[1])).length;
  dire(`PAGE PRÊTE : ${dossier}/tableau.html (${Math.round(t / 1024)} Ko)\n${[[n, 'sortie'], [(donnees.nuits || []).length, 'nuit'], [(donnees.reglages?.courses || []).length, 'course']].map(([k, m]) => `${k} ${m}${k > 1 ? 's' : ''}`).join(', ')} à venir.${M.length ? `\nAbsent chez cette personne, la page l'explique toute seule : ${M.map(k => NOMS[k] || k).join(', ')}.` : ''}\n\nSuite :\n1. Envoie ce fichier à la personne, dans la discussion : elle peut l'ouvrir tout de suite.\n2. ${opt('base') && fs.existsSync('tableau.precedent.html') ? `Remplace la page dans le même artefact. Tu as déjà relu l'ancienne dans cette discussion ? « diff tableau.precedent.html tableau.html » montre tout ce qui a changé : relis seulement ça.` : `Crée l'artefact privé à partir du même fichier, titre « ${SPORT.nom} ». Relis le fichier avant, une seule fois et d'une traite.`}\nPour une mise à jour plus tard : node tableau.js ${style} --base donnees.json${opt('leger') ? ' --leger' : ''}`);
})().catch(e => stop(e?.message || String(e)));
