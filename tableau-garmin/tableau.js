#!/usr/bin/env node
/* Fabrique le tableau de bord d'une personne, à partir de ses données Garmin lues par Claude avec le connecteur MissingMCP.
   Mode d'emploi complet : MODE-D-EMPLOI.md. Rien n'est envoyé nulle part : ce programme lit et écrit seulement dans le dossier courant.

   STYLE : trail, route ou velo, celui que la personne a demandé.

   node tableau.js STYLE                          → liste les appels à faire, ou fabrique la page quand tout est là
   node tableau.js STYLE --courses courses.json   → avec les prochaines courses
   node tableau.js STYLE --base donnees.json      → mise à jour : beaucoup moins d'appels
   node tableau.js STYLE --leger                  → si les longues réponses ne sont pas rangées dans des fichiers
   node tableau.js STYLE --connectee              → page qui lira Garmin toute seule (abonnement Claude payant)
   node tableau.js STYLE --donnees donnees.json   → page à partir d'un donnees.json déjà prêt */
const fs = require('fs'), path = require('path'), vm = require('vm');
const STYLES = ['trail', 'route', 'velo'], A = process.argv.slice(2), style = A[0], opt = n => { const i = A.indexOf('--' + n); return i < 0 ? null : A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true };
const dire = t => console.log(t), stop = t => { console.error('ARRÊT : ' + t); process.exit(1) };
process.env.TZ = typeof opt('fuseau') === 'string' ? opt('fuseau') : 'Europe/Paris';
if (!STYLES.includes(style)) stop(`il manque le style. Remplace STYLE par celui du message : ${STYLES.join(', ')}.`);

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

// ---------- formes courtes : quand une réponse s'affiche dans la discussion, Claude n'en recopie que l'utile ----------
// f : la forme à écrire ; n : nombre de valeurs attendu ; lignes : une liste de lignes ; vers : remet la forme d'origine
const cles = (...K) => x => Object.fromEntries(K.map((k, i) => [k, x[i] ?? null])), VELO = style === 'velo', H = v => /\d\d:\d\d/.test(v || '') ? v : `${v} 12:00:00`;
const activite = x => ({ ...cles('start_time', 'type', 'name', 'duration_seconds', 'distance_meters', 'elevation_gain_meters', 'id', 'avg_hr_bpm', 'max_hr_bpm')(x), start_time: H(x[0]) });
const etape = x => x[0] === 'repeat' ? { type: 'repeat', repeat_count: x[1], steps: (x[2] || []).map(etape) } : cles('type', 'end_condition', 'end_condition_value', 'target_type', 'target_value_low', 'target_value_high')(x);
const COURT = {
  get_morning_training_readiness: { f: 'un seul nombre : score', n: [1], vers: x => ({ context: 'AFTER_WAKEUP_RESET', score: x[0] }) },
  get_training_readiness: { f: 'la mesure la plus récente : [timestamp, score, recovery_time_hours, sleep_factor_percent, recovery_factor_percent, training_load_factor_percent, hrv_factor_percent, stress_history_factor_percent, sleep_history_factor_percent]', n: [9], vers: x => [cles('timestamp', 'score', 'recovery_time_hours', 'sleep_factor_percent', 'recovery_factor_percent', 'training_load_factor_percent', 'hrv_factor_percent', 'stress_history_factor_percent', 'sleep_history_factor_percent')(x)] },
  get_activities_by_date: { f: `une ligne par activité : ["AAAA-MM-JJ HH:MM", type, nom, duration_seconds, distance_meters, elevation_gain_meters]. Ajoute id, avg_hr_bpm, max_hr_bpm à la première ligne de chaque appel, et à toutes les ${VELO ? 'sorties à vélo' : 'courses à pied'} de l'appel sans activity_type`, n: [6, 9], lignes: 1, vers: L => ({ activities: L.map(activite), has_more: false }) },
  get_sleep_summary_range: { f: 'une ligne par nuit : [date, sleep_score, deep_sleep_seconds, light_sleep_seconds, rem_sleep_seconds, awake_seconds, resting_heart_rate_bpm, avg_overnight_hrv]', n: [8], lignes: 1, vers: L => ({ nights: L.map(x => ({ ...cles('date', 'sleep_score', 'deep_sleep_seconds', 'light_sleep_seconds', 'rem_sleep_seconds', 'awake_seconds', 'resting_heart_rate_bpm', 'avg_overnight_hrv')(x), sleep_seconds: x[2] + x[3] + x[4] })) }) },
  get_hrv_trend: { f: 'une ligne par jour : [date, last_night_avg_hrv_ms, weekly_avg_hrv_ms]', n: [3], lignes: 1, vers: L => ({ trend: L.map(cles('date', 'last_night_avg_hrv_ms', 'weekly_avg_hrv_ms')) }) },
  get_hrv_data: { f: '[baseline_balanced_low_ms, baseline_balanced_upper_ms]', n: [2], vers: cles('baseline_balanced_low_ms', 'baseline_balanced_upper_ms') },
  get_training_status: { f: '[training_status_feedback, acwr_status, load_ratio]', n: [3], vers: cles('training_status_feedback', 'acwr_status', 'load_ratio') },
  get_training_load_trend: { f: 'une ligne par jour : [date, atl, ctl, optimal_chronic_load_min, optimal_chronic_load_max]', n: [5], lignes: 1, vers: L => ({ trend: L.map(cles('date', 'atl', 'ctl', 'optimal_chronic_load_min', 'optimal_chronic_load_max')) }) },
  get_training_load_balance: { f: 'trois lignes, aerobic_low, aerobic_high puis anaerobic : [load, target_min, target_max]', n: [3], lignes: 3, vers: L => Object.fromEntries(['aerobic_low', 'aerobic_high', 'anaerobic'].map((k, i) => [k, cles('load', 'target_min', 'target_max')(L[i])])) },
  get_vo2max_trend: { f: 'une ligne par jour : [date, vo2_max]', n: [2], lignes: 1, vers: L => ({ trend: L.map(cles('date', 'vo2_max')) }) },
  get_race_predictions: { f: 'les time_seconds : [5K, 10K, half_marathon, marathon]', n: [4], vers: x => ({ predictions: Object.fromEntries(['5K', '10K', 'half_marathon', 'marathon'].map((k, i) => [k, { time_seconds: x[i] ?? null }])) }) },
  get_personal_record: { f: `une ligne par record : [type_id, raw_value, date], seulement pour les type_id ${VELO ? '8, 9, 10 et 11' : '3, 4, 5 et 6'}`, n: [3], lignes: 1, vers: L => L.map(cles('type_id', 'raw_value', 'date')) },
  get_endurance_score: { f: '[current_score, puis les seuils intermediate, trained, well_trained, expert, superior, elite]', n: [7], vers: x => ({ current_score: x[0], thresholds: cles('intermediate', 'trained', 'well_trained', 'expert', 'superior', 'elite')(x.slice(1)) }) },
  get_hill_score: { f: 'd\'abord [latest_overall_score, latest_strength_score, latest_endurance_score], puis une ligne par jour : [date, overall]', n: [2, 3], lignes: 1, vers: L => ({ ...cles('latest_overall_score', 'latest_strength_score', 'latest_endurance_score')(L[0]), daily_scores: L.slice(1).map(cles('date', 'overall')) }) },
  get_lactate_threshold: { f: '[lactate_threshold_speed_mps, lactate_threshold_heart_rate_bpm, functional_threshold_power_watts, speed_hr_date]', n: [4], vers: cles('lactate_threshold_speed_mps', 'lactate_threshold_heart_rate_bpm', 'functional_threshold_power_watts', 'speed_hr_date') },
  get_running_tolerance: { f: '[tolerance_km, acute_load_km, distance_km]', n: [3], vers: cles('tolerance_km', 'acute_load_km', 'distance_km') },
  get_fitnessage_data: { f: '[fitness_age_years]', n: [1], vers: cles('fitness_age_years') },
  get_progress_summary_between_dates: { f: 'une ligne par type d\'activité : [type, count, sum]', n: [3], lignes: 1, vers: L => ({ stats_by_activity_type: Object.fromEntries(L.map(x => [x[0], { count: x[1], sum: x[2] }])) }) },
  get_scheduled_workouts: { f: 'une ligne par séance à venir : [date, workout_id, name, sport, estimated_duration_seconds]', n: [5], lignes: 1, vers: L => ({ scheduled_workouts: L.map(x => ({ ...cles('date', 'workout_id', 'name', 'sport', 'estimated_duration_seconds')(x), completed: false })) }) },
  get_calendar_events: { f: 'une ligne par course (is_race) : [date, name, distance_meters, primary_event]', n: [4], lignes: 1, vers: L => ({ events: L.map(x => ({ ...cles('date', 'name', 'distance_meters', 'primary_event')(x), is_race: true })) }) },
  get_gear: { f: 'une ligne par objet dont status est active, chaussures, sacs, vélos et le reste : [name ou à défaut full_name, type, total_distance_km, max_distance_km, total_activities, date_begin]', n: [6], lignes: 1, vers: L => ({ gear: L.map(x => ({ name: x[0], type: x[1], status: 'active', stats: { total_distance_km: x[2], total_activities: x[4] }, max_distance_km: x[3], date_begin: x[5] })) }) },
  get_activity_gear: { f: 'une ligne par matériel : [gearTypeName, displayName ou à défaut customMakeModel, maximumMeters]', n: [3], lignes: 1, vers: L => L.map(cles('gearTypeName', 'displayName', 'maximumMeters')) },
  get_activity_splits: { f: 'une ligne par tour : [distance_meters, duration_seconds, avg_hr_bpm, elevation_gain_meters, elevation_loss_meters]', n: [5], lignes: 1, vers: L => ({ laps: L.map(cles('distance_meters', 'duration_seconds', 'avg_hr_bpm', 'elevation_gain_meters', 'elevation_loss_meters')) }) },
  get_activity_hr_in_timezones: { f: 'les secsInZone des zones 1 à 5 : [z1, z2, z3, z4, z5]', n: [5], vers: x => x.map((s, i) => ({ zoneNumber: i + 1, secsInZone: s })) },
  get_workout_by_id: { f: 'une ligne par étape : [type, end_condition, end_condition_value, target_type, target_value_low, target_value_high]. Un bloc répété : ["repeat", nombre de fois, [ses lignes]]', n: [3, 6], lignes: 1, vers: L => ({ segments: [{ steps: L.map(etape) }] }) },
  get_cycling_ftp: { f: '[functional_threshold_power_watts, calendar_date, is_stale]', n: [3], vers: cles('functional_threshold_power_watts', 'calendar_date', 'is_stale') }
};
const LONG = ['get_activities_by_date', 'get_sleep_summary_range', 'get_hrv_trend', 'get_training_load_trend', 'get_vo2max_trend', 'get_hill_score'], simple = v => v === null || typeof v !== 'object';
// la forme courte, vérifiée puis remise dans la forme d'origine ; toute autre réponse passe telle quelle
function deplier(n, o, v) {
  const c = COURT[o]; if (!c || !Array.isArray(v) || v.some(x => x && typeof x === 'object' && !Array.isArray(x))) return v; if (!v.length) return c.lignes ? o === 'get_hill_score' ? null : c.vers([]) : null;
  if (!c.lignes && v.length === 1 && Array.isArray(v[0])) v = v[0]; else if (c.lignes && v.every(simple) && c.n.includes(v.length)) v = [v]; // une paire de crochets en trop, ou en moins
  const faux = x => `reponses.json, ${n} (${o}) : attendu ${c.f}. Reçu : ${JSON.stringify(x).slice(0, 160)}`;
  if (!c.lignes) { if (!v.every(simple) || !c.n.includes(v.length)) throw faux(v); return c.vers(v) }
  const k = v.find(x => !Array.isArray(x) || !c.n.includes(x.length)); if (k !== undefined) throw faux(k); if (c.lignes > 1 && v.length !== c.lignes) throw faux(v); return c.vers(v);
}
const LEGER = ['annee', 'get_sleep_data', 'get_activity_resampled_stream', 'get_power_duration_curve'];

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

const FICHIER = 'Tableau de bord.html';
function fabriquer(d, connectee) {
  const f = path.join(__dirname, 'styles', style + '.html'), page = lireFichier(f).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, ''), a = page.indexOf('<script type="application/json" id="donnees">'), b = page.indexOf('</script>', a); if (a < 0) stop('page du style abîmée : clone de nouveau le dépôt');
  // une page remplie n'a pas besoin du lecteur Garmin, seulement de ses dates
  const net = t => connectee ? t : t.replace(/<script>\n\/\* Lecture de Garmin par le connecteur[\s\S]*?<\/script>/, '<script>\n// Page remplie : elle ne lit pas Garmin elle-même, il lui faut seulement ses dates.\nconst Garmin = { iso: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}` };\n</script>');
  // pour un artefact, Claude relit la page avant de la créer : la police vient alors de Google Fonts, au lieu d'être rangée dans la page
  const courte = t => t.replace(/@font-face\{[^}]*data:font[^}]*\}\n?/, '').replace('<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geologica:wght@100..900&display=swap">\n<style>');
  // une ligne par activité, par nuit, par sujet : à la mise à jour, on voit d'un coup d'œil ce qui a changé
  const lignes = o => '{\n' + Object.entries(JSON.parse(JSON.stringify(o))).map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) && v[0] && typeof v[0] === 'object' ? `[\n${v.map(x => JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n') + '\n}';
  // « < » est neutralisé : un nom d'activité ne peut pas ajouter de code à la page
  const json = lignes(d).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const haut = net(page.slice(0, a)), bas = net(page.slice(b)), donnees = '<script type="application/json" id="donnees">\n' + json + '\n';
  if (connectee) return ecrire('tableau.html', courte(haut) + donnees + courte(bas));
  // « Tableau de bord.html » : le fichier donné à la personne, complet ; c'est le nom qu'elle voit. artefact.html : la même page, plus courte à relire, si elle veut un artefact
  if (fs.existsSync('artefact.html')) fs.copyFileSync('artefact.html', 'artefact.precedent.html');
  ecrire(FICHIER, haut + donnees + bas); ecrire('artefact.html', courte(haut) + donnees + courte(bas)); return fs.statSync(FICHIER).size;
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
    const vieux = fs.existsSync('appels.json') ? lireJson('appels.json') : null, suite = vieux?.debut <= Date.now() && Date.now() - vieux.debut < 216e5 && (vieux.style === style || !VELO && vieux.style !== 'velo'), /* trail et route posent les mêmes questions : changer de style garde les réponses */ debut = suite ? vieux.debut : Date.now(), appels = suite ? vieux.appels : {}, rep = fs.existsSync('reponses.json') && Object.keys(appels).length ? lireJson('reponses.json') : {}, base = typeof opt('base') === 'string' ? lireJson(opt('base')) : null;
    const cle = (o, a) => o + ' ' + JSON.stringify(Object.fromEntries(Object.entries(a).sort())), par = new Map(Object.entries(appels).map(([n, x]) => [cle(x.outil, x.args), n])), manque = [], faux = [];
    const valeur = (n, o) => { let v = rep[n]; if (typeof v === 'string' && v.length < 1000 && !/^\s*[[{]/.test(v) && !/^No\b/.test(v)) { if (!fs.existsSync(v)) stop(`reponses.json, ${n} : le fichier ${v} n'existe pas`); v = fs.readFileSync(v, 'utf8') }
      if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v) } catch (e) { stop(`reponses.json, ${n} (${o}) : JSON illisible (${e.message})`) } } if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && 'result' in v) v = v.result;
      if (o === 'get_morning_training_readiness') { if (Array.isArray(v) && v.length === 1) v = v[0]; if (typeof v === 'number') return { context: 'AFTER_WAKEUP_RESET', score: v } }
      try { return deplier(n, o, v) } catch (e) { if (typeof e !== 'string') e = `reponses.json, ${n} (${o}) : illisible (${e.message})`; faux.push(e); return null } };
    const appel = async (o, a) => { let n = par.get(cle(o, a)); if (!n) { n = 'A' + (Object.keys(appels).length + 1); appels[n] = { outil: o, args: a }; par.set(cle(o, a), n) } if (!(n in rep)) { manque.push(n); throw { code: 'a_lire' } } return { payload: valeur(n, o) } };
    const r = await Garmin.lire(appel, base, () => { }, new Date(debut), opt('leger') && !opt('complet') ? LEGER : [], opt('complet') ? 14 : 7);
    ecrire('appels.json', JSON.stringify({ debut, style, appels }, null, 1));
    if (faux.length) stop(`${faux.length} réponse(s) à recopier de nouveau, sous la bonne forme. La réponse de Garmin est plus haut dans la discussion : ne refais pas l'appel.\n- ${faux.join('\n- ')}`);
    if (manque.length) {
      dire(`Style de la page : ${style}, « ${SPORT.nom} ». Ce n'est pas celui du message ? Relance avec le bon avant de lire Garmin.\n`);
      dire(`${manque.length} APPELS À FAIRE avec le connecteur MissingMCP (lecture seule). Fais-les par groupes, sans rien analyser :\n`); for (const n of manque) dire(`${n}  ${appels[n].outil}  ${JSON.stringify(appels[n].args)}`);
      const outils = [...new Set(manque.map(n => appels[n].outil))];
      if (opt('leger')) dire(`\nNote chaque réponse dans ${dossier}/reponses.json (garde ce qui y est déjà), une ligne par appel : "A1": la forme demandée. « Une ligne par… » veut dire une liste de listes : "A2": [[…], […]]. Seulement ces valeurs, dans cet ordre, telles que Garmin les donne ; secondes et mètres sans décimales. Une valeur absente : null. « No data », erreur ou outil absent : "A3": null\n${outils.filter(o => COURT[o]).map(o => `- ${o} : ${COURT[o].f}`).join('\n')}`);
      else { const longs = outils.filter(o => LONG.includes(o)); dire(`\nPuis complète ${dossier}/reponses.json (garde ce qui y est déjà), une ligne par appel :\n- réponse enregistrée dans un fichier : "A1": "/chemin/du/fichier"\n- réponse courte affichée dans la conversation : "A2": { la réponse, telle quelle }\n- « No data », erreur ou outil absent : "A3": null`);
        if (longs.length) dire(`\nSi une de ces réponses s'affiche en entier dans la conversation au lieu d'aller dans un fichier, recopie-la en lignes courtes :\n${longs.map(o => `- ${o} : ${COURT[o].f}`).join('\n')}`) }
      dire('\nEt relance la même commande.'); return;
    }
    donnees = r.donnees;
  }
  if (courses) donnees.reglages = { ...(donnees.reglages || {}), courses };
  const { E, M } = verifier(donnees); if (E.length) stop(`${E.length} erreur(s) dans les données :\n- ${E.slice(0, 12).join('\n- ')}`);
  ecrire('donnees.json', JSON.stringify(donnees)); const t = fabriquer(donnees), n = (donnees.activites || []).filter(a => SPORT.type.test(a[1])).length;
  dire(`PAGE PRÊTE : "${dossier}/${FICHIER}" (${Math.round(t / 1024)} Ko)\n${[[n, 'sortie'], [(donnees.nuits || []).length, 'nuit'], [(donnees.reglages?.courses || []).length, 'course']].map(([k, m]) => `${k} ${m}${k > 1 ? 's' : ''}`).join(', ')} à venir.${M.length ? `\nAbsent chez cette personne, la page l'explique toute seule : ${M.map(k => NOMS[k] || k).join(', ')}.` : ''}\n\nStyle : ${style}, « ${SPORT.nom} ». Ce n'est pas celui du message ? Relance la même commande avec le bon : les réponses déjà notées resservent.\nSuite : envoie ce fichier à la personne, dans la discussion, sans changer son nom. C'est sa page complète, et c'est fini : ne la relis pas, ne crée rien d'autre.${opt('base') && fs.existsSync('artefact.precedent.html') ? '\nElle a déjà un artefact ? Remplace aussi sa page, avec artefact.html. Si tu as relu l\'ancienne dans cette discussion, « diff artefact.precedent.html artefact.html » montre tout ce qui a changé : relis seulement ça.' : ''}\nPour une mise à jour plus tard : node tableau.js ${style} --base donnees.json${opt('leger') ? ' --leger' : ''}`);
})().catch(e => stop(e?.message || String(e)));
