#!/usr/bin/env node
/* Fabrique le tableau de bord d'une personne, à partir de ses données Garmin lues par Claude avec le connecteur MissingMCP.
   Mode d'emploi complet : MODE-D-EMPLOI.md. Rien n'est envoyé nulle part : ce programme lit et écrit dans le dossier courant, et pose la page dans le dossier des fichiers à donner, s'il existe.

   STYLE : trail, route ou velo, celui que la personne a demandé.

   node tableau.js STYLE                          → liste les appels à faire, ou fabrique la page quand tout est là
   node tableau.js STYLE --courses courses.json   → avec les prochaines courses
   node tableau.js STYLE --base donnees.json      → mise à jour : beaucoup moins d'appels
   node tableau.js STYLE --leger                  → compte gratuit : Claude recopie les réponses. La page sort d'abord avec trois mois ; la personne dit oui, et elle ressort avec toute l'année
   node tableau.js STYLE --leger --payant         → la même chose en une seule fois, pour un compte payant
   node tableau.js STYLE --connectee              → compte payant : un artefact déjà rempli, qui se met ensuite à jour tout seul quand on l'ouvre
   node tableau.js STYLE --fichier                → revient au fichier, sans rien relire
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
// f : la forme à écrire ; n : nombre de valeurs attendu, ou bon : le contrôle d'une ligne ; lignes : une liste de lignes ; vers : remet la forme d'origine (a : les arguments de l'appel)
const cles = (...K) => x => Object.fromEntries(K.map((k, i) => [k, x[i] ?? null])), VELO = style === 'velo', H = v => /\d\d:\d\d/.test(v || '') ? v : `${v} 12:00:00`, FAMILLE = VELO ? 'cycling' : 'running', LONGUE = VELO ? 9000 : 5000;
// les sorties récentes : [date heure, type, nom, …] ; les autres sports : [date, type, secondes] ; les sorties plus anciennes : [date, secondes, mètres, montée, nom si la sortie est longue], avec le type en plus à vélo
const activite = x => typeof x[1] === 'number' ? { ...cles('start_time', 'duration_seconds', 'distance_meters', 'elevation_gain_meters', 'name')(x), start_time: H(x[0]), type: FAMILLE } : typeof x[2] === 'number' && x.length > 3 ? { ...activite([x[0], ...x.slice(2)]), type: x[1] } : x.length < 5 ? { start_time: H(x[0]), type: x[1], name: x[3] == null ? '' : x[2], duration_seconds: x[3] ?? x[2] } : { ...cles('start_time', 'type', 'name', 'duration_seconds', 'distance_meters', 'elevation_gain_meters', 'id', 'avg_hr_bpm', 'max_hr_bpm')(x), start_time: H(x[0]) };
// une valeur notée seulement quand elle change : on remet un jour par ligne
const chaqueJour = (L, k, fin) => L.flatMap((x, i) => { const J = [], z = L[i + 1]?.[0] || Garmin.plus(fin > x[0] ? fin : x[0], 1); for (let d = x[0]; d < z; d = Garmin.plus(d, 1)) J.push({ date: d, [k]: x[1] }); return J });
const etape = x => x[0] === 'repeat' ? { type: 'repeat', repeat_count: x[1], steps: (x[2] || []).map(etape) } : cles('type', 'end_condition', 'end_condition_value', 'target_type', 'target_value_low', 'target_value_high')(x);
const COURT = {
  get_morning_training_readiness: { f: 'un seul nombre : score', n: [1], vers: x => ({ context: 'AFTER_WAKEUP_RESET', score: x[0] }) },
  get_training_readiness: { f: 'la mesure la plus récente : [timestamp, score, recovery_time_hours, sleep_factor_percent, recovery_factor_percent, training_load_factor_percent, hrv_factor_percent, stress_history_factor_percent, sleep_history_factor_percent, score de la mesure AFTER_WAKEUP_RESET]', n: [9, 10], vers: x => [cles('timestamp', 'score', 'recovery_time_hours', 'sleep_factor_percent', 'recovery_factor_percent', 'training_load_factor_percent', 'hrv_factor_percent', 'stress_history_factor_percent', 'sleep_history_factor_percent')(x), ...(x[9] == null ? [] : [{ timestamp: String(x[0]).slice(0, 10), context: 'AFTER_WAKEUP_RESET', score: x[9] }])] },
  get_activities_by_date: {
    f: A => [A.some(a => !a.activity_type) && `Sans activity_type, une ligne par activité. ${VELO ? 'Sortie à vélo' : 'Course à pied (type avec running)'} : ["AAAA-MM-JJ HH:MM", type, nom, duration_seconds, distance_meters, elevation_gain_meters, id, avg_hr_bpm, max_hr_bpm]. Tous les autres sports, juste : ["AAAA-MM-JJ", type, duration_seconds]`, A.some(a => a.activity_type) && `Avec activity_type, une ligne courte par sortie : ["AAAA-MM-JJ", ${VELO ? 'type, ' : ''}duration_seconds, distance_meters, elevation_gain_meters], plus son nom si duration_seconds dépasse ${LONGUE}`].filter(Boolean).join('. '),
    bon: x => typeof x[1] === 'number' ? x.length === 4 || x.length === 5 : typeof x[2] === 'number' ? [3, 5, 6].includes(x.length) : [4, 6, 9].includes(x.length), lignes: 1, vers: (L, a) => ({ activities: L.map(activite), has_more: L.length >= (a?.page_size || 1e9) })
  },
  get_sleep_summary_range: { f: 'une ligne par nuit : [date, sleep_score, deep_sleep_seconds, light_sleep_seconds, rem_sleep_seconds, awake_seconds, resting_heart_rate_bpm, avg_overnight_hrv]', n: [8], lignes: 1, vers: L => ({ nights: L.map(x => ({ ...cles('date', 'sleep_score', 'deep_sleep_seconds', 'light_sleep_seconds', 'rem_sleep_seconds', 'awake_seconds', 'resting_heart_rate_bpm', 'avg_overnight_hrv')(x), sleep_seconds: x[2] + x[3] + x[4] })) }) },
  get_hrv_trend: { f: 'une ligne par jour : [date, last_night_avg_hrv_ms]', n: [2], lignes: 1, vers: L => ({ trend: L.map(cles('date', 'last_night_avg_hrv_ms')) }) },
  get_hrv_data: { f: '[baseline_balanced_low_ms, baseline_balanced_upper_ms, weekly_avg_hrv_ms]', n: [3], vers: cles('baseline_balanced_low_ms', 'baseline_balanced_upper_ms', 'weekly_avg_hrv_ms') },
  get_training_status: { f: '[training_status_feedback, acwr_status, load_ratio, acute_load, chronic_load, optimal_chronic_load_min, optimal_chronic_load_max, vo2_max_precise (à défaut vo2_max)]', n: [8], vers: cles('training_status_feedback', 'acwr_status', 'load_ratio', 'acute_load', 'chronic_load', 'optimal_chronic_load_min', 'optimal_chronic_load_max', 'vo2_max') },
  get_training_load_trend: { f: 'une ligne par jour : [date, atl, optimal_chronic_load_min, optimal_chronic_load_max]', n: [4], lignes: 1, vers: L => ({ trend: L.map(cles('date', 'atl', 'optimal_chronic_load_min', 'optimal_chronic_load_max')) }) },
  get_training_load_balance: { f: 'trois lignes, aerobic_low, aerobic_high puis anaerobic : [load, target_min, target_max]', n: [3], lignes: 3, vers: L => Object.fromEntries(['aerobic_low', 'aerobic_high', 'anaerobic'].map((k, i) => [k, cles('load', 'target_min', 'target_max')(L[i])])) },
  get_vo2max_trend: { f: '[date, vo2_max] pour le premier jour, puis seulement pour les jours où vo2_max change', n: [2], lignes: 1, vers: (L, a) => ({ trend: chaqueJour(L, 'vo2_max', a.end_date) }) },
  get_race_predictions: { f: 'les time_seconds : [5K, 10K, half_marathon, marathon]', n: [4], vers: x => ({ predictions: Object.fromEntries(['5K', '10K', 'half_marathon', 'marathon'].map((k, i) => [k, { time_seconds: x[i] ?? null }])) }) },
  get_personal_record: { f: `une ligne par record : [type_id, raw_value, date], seulement pour les type_id ${VELO ? '8, 9, 10 et 11' : '3, 4, 5 et 6'}`, n: [3], lignes: 1, vers: L => L.map(cles('type_id', 'raw_value', 'date')) },
  get_endurance_score: { f: '[current_score, puis les seuils intermediate, trained, well_trained, expert, superior, elite]', n: [7], vers: x => ({ current_score: x[0], thresholds: cles('intermediate', 'trained', 'well_trained', 'expert', 'superior', 'elite')(x.slice(1)) }) },
  get_hill_score: { f: 'd\'abord [latest_overall_score, latest_strength_score, latest_endurance_score], puis une ligne par jour : [date, overall]', n: [2, 3], lignes: 1, vers: L => ({ ...cles('latest_overall_score', 'latest_strength_score', 'latest_endurance_score')(L[0]), daily_scores: L.slice(1).map(cles('date', 'overall')) }) },
  get_lactate_threshold: { f: '[lactate_threshold_speed_mps, lactate_threshold_heart_rate_bpm, functional_threshold_power_watts, speed_hr_date]', n: [4], vers: cles('lactate_threshold_speed_mps', 'lactate_threshold_heart_rate_bpm', 'functional_threshold_power_watts', 'speed_hr_date') },
  get_running_tolerance: { f: '[tolerance_km, acute_load_km, distance_km]', n: [3], vers: cles('tolerance_km', 'acute_load_km', 'distance_km') },
  get_fitnessage_data: { f: '[fitness_age_years]', n: [1], vers: cles('fitness_age_years') },
  get_progress_summary_between_dates: { f: A => `une ligne par type d'activité : [type, count, sum]${A.some(a => a.metric !== 'duration') ? `. Pour distance et elevationGain, seulement la ligne ${FAMILLE}` : ''}`, n: [3], lignes: 1, vers: L => ({ stats_by_activity_type: Object.fromEntries(L.map(x => [x[0], { count: x[1], sum: x[2] }])) }) },
  get_scheduled_workouts: { f: 'une ligne par séance à venir : [date, workout_id, name, sport, estimated_duration_seconds]', n: [5], lignes: 1, vers: L => ({ scheduled_workouts: L.map(x => ({ ...cles('date', 'workout_id', 'name', 'sport', 'estimated_duration_seconds')(x), completed: false })) }) },
  get_calendar_events: { f: 'une ligne par course (is_race) : [date, name, distance_meters, primary_event]', n: [4], lignes: 1, vers: L => ({ events: L.map(x => ({ ...cles('date', 'name', 'distance_meters', 'primary_event')(x), is_race: true })) }) },
  get_gear: { f: 'une ligne par objet dont status est active, chaussures, sacs, vélos et le reste : [name ou à défaut full_name, type, total_distance_km, max_distance_km, total_activities, date_begin]', n: [6], lignes: 1, vers: L => ({ gear: L.map(x => ({ name: x[0], type: x[1], status: 'active', stats: { total_distance_km: x[2], total_activities: x[4] }, max_distance_km: x[3], date_begin: x[5] })) }) },
  get_activity_gear: { f: 'une ligne par matériel : [gearTypeName, displayName ou à défaut customMakeModel, maximumMeters]', n: [3], lignes: 1, vers: L => L.map(cles('gearTypeName', 'displayName', 'maximumMeters')) },
  get_activity_splits: { f: 'une ligne par tour : [distance_meters, duration_seconds, avg_hr_bpm, elevation_gain_meters, elevation_loss_meters]', n: [5], lignes: 1, vers: L => ({ laps: L.map(cles('distance_meters', 'duration_seconds', 'avg_hr_bpm', 'elevation_gain_meters', 'elevation_loss_meters')) }) },
  get_activity_hr_in_timezones: { f: 'les secsInZone des zones 1 à 5 : [z1, z2, z3, z4, z5]', n: [5], vers: x => x.map((s, i) => ({ zoneNumber: i + 1, secsInZone: s })) },
  get_workout_by_id: { f: 'une ligne par étape : [type, end_condition, end_condition_value, target_type, target_value_low, target_value_high]. Un bloc répété : ["repeat", nombre de fois, [ses lignes]]', n: [3, 6], lignes: 1, vers: L => ({ segments: [{ steps: L.map(etape) }] }) },
  get_cycling_ftp: { f: '[functional_threshold_power_watts, calendar_date, is_stale]', n: [3], vers: cles('functional_threshold_power_watts', 'calendar_date', 'is_stale') }
};
const LONG = ['get_activities_by_date', 'get_sleep_summary_range', 'get_hrv_trend', 'get_training_load_trend', 'get_vo2max_trend', 'get_hill_score'], simple = v => v === null || typeof v !== 'object', forme = (o, A) => typeof COURT[o].f === 'function' ? COURT[o].f(A) : COURT[o].f;
// la forme courte, vérifiée puis remise dans la forme d'origine ; toute autre réponse passe telle quelle
function deplier(n, o, v, a) {
  const c = COURT[o]; if (!c || !Array.isArray(v) || v.some(x => x && typeof x === 'object' && !Array.isArray(x))) return v; if (!v.length) return c.lignes ? o === 'get_hill_score' ? null : c.vers([], a) : null;
  const bon = x => c.bon ? c.bon(x) : c.n.includes(x.length); if (!c.lignes && v.length === 1 && Array.isArray(v[0])) v = v[0]; else if (c.lignes && v.every(simple) && bon(v)) v = [v]; // une paire de crochets en trop, ou en moins
  const faux = x => `${n} (${o}) : attendu ${forme(o, [a])}. Reçu : ${JSON.stringify(x).slice(0, 160)}`;
  if (!c.lignes) { if (!v.every(simple) || !bon(v)) throw faux(v); return c.vers(v, a) }
  const k = v.find(x => !Array.isArray(x) || !bon(x)); if (k !== undefined) throw faux(k); if (c.lignes > 1 && v.length !== c.lignes) throw faux(v); return c.vers(v, a);
}

// ---------- heures de pointe ----------
// En semaine, de 5 h à 11 h en Californie (de 14 h à 20 h en France), la limite du compte gratuit peut descendre plus vite. Renvoie l'heure à laquelle ça se calme, ou null
function pointe() {
  const plein = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(t).map(x => [x.type, x.value])); return !/^S/.test(p.weekday) && +p.hour >= 5 && +p.hour < 11 };
  try { let t = Date.now(); if (!plein(t)) return null; while (plein(t)) t += 3e5; const d = new Date(t), m = Math.floor(d.getMinutes() / 30) * 30; return `${d.getHours()} h${m ? ' ' + m : ''}` } catch { return null } // fuseaux inconnus de cet ordinateur
}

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

const FICHIER = 'Tableau de bord.html', DONNER = process.env.DOSSIER_A_DONNER ?? '/mnt/user-data/outputs'; // là où Claude range les fichiers qu'il donne à la personne
function fabriquer(d, connectee, encore) {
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
  // « Tableau de bord.html » : le fichier donné à la personne, complet ; c'est le nom qu'elle voit. artefact.html : la même page, plus courte à relire, si elle veut un artefact
  if (fs.existsSync('artefact.html') && !encore) fs.copyFileSync('artefact.html', 'artefact.precedent.html');
  ecrire('artefact.html', courte(haut) + donnees + courte(bas)); if (connectee) return { ou: path.join(process.cwd(), 'artefact.html'), taille: fs.statSync('artefact.html').size };
  ecrire(FICHIER, haut + donnees + bas);
  let ou = path.join(process.cwd(), FICHIER); try { if (DONNER && fs.statSync(DONNER).isDirectory()) { fs.copyFileSync(FICHIER, path.join(DONNER, FICHIER)); ou = path.join(DONNER, FICHIER) } } catch { } return { ou, pose: !ou.startsWith(process.cwd()), taille: fs.statSync(FICHIER).size };
}

(async () => {
  const courses = opt('courses') ? lireCourses(opt('courses')) : null, dossier = process.cwd(), avant = fs.existsSync('appels.json') ? lireJson('appels.json') : null;
  const connectee = !opt('fichier') && (opt('connectee') || avant?.connectee) ? 1 : 0; // un artefact qui lira Garmin tout seul. Retenu pour les mises à jour, même si l'option est oubliée
  let encore = false, pose = false; // encore : la page a déjà été donnée pendant ce relevé ; pose : elle est déjà dans le dossier des fichiers à donner
  const finir = d => { // contrôle, puis fabrique la page
    if (courses) d.reglages = { ...(d.reglages || {}), courses }; const { E, M } = verifier(d); if (E.length) stop(`${E.length} erreur(s) dans les données :\n- ${E.slice(0, 12).join('\n- ')}`);
    ecrire('donnees.json', JSON.stringify(d)); const t = fabriquer(d, connectee, encore); pose = t.pose; const n = (d.activites || []).filter(a => SPORT.type.test(a[1])).length, absent = M.filter(k => !d.attend?.includes(k));
    dire(`PAGE PRÊTE : "${t.ou}" (${Math.round(t.taille / 1024)} Ko)\n${[[n, 'sortie'], [(d.nuits || []).length, 'nuit'], [(d.reglages?.courses || []).length, 'course']].map(([k, m]) => `${k} ${m}${k > 1 ? 's' : ''}`).join(', ')} à venir.${absent.length ? `\nAbsent chez cette personne, la page l'explique toute seule : ${absent.map(k => NOMS[k] || k).join(', ')}.` : ''}\nStyle : ${style}, « ${SPORT.nom} ». Ce n'est pas celui du message ? Relance la même commande avec le bon : les réponses déjà notées resservent.\n`) };
  const ENVOI = () => `donne ce fichier à la personne, dans la discussion${pose ? '. Il est déjà au bon endroit, avec le bon nom : rien à copier' : ', sans changer son nom'}`, FIN = `C'est fini : ne relis pas la page, ne crée rien d'autre.${opt('base') && fs.existsSync('artefact.html') ? ' Elle a déjà un artefact ? Remplace aussi sa page, avec artefact.html : « diff artefact.precedent.html artefact.html » montre tout ce qui a changé.' : ''}`;
  const droits = JSON.stringify({ ui: { claims: 'all' }, db: { rules: ['garmin', 'reglages'].map(p => ({ path: p, read: 'owner', write: 'owner' })) }, mcp: { servers: [{ server: 'MissingMCP', tools: [...Garmin.OUTILS] }] } });
  const artefact = () => dire(opt('base') || opt('donnees') ? `Suite : remplace la page de l'artefact de la personne par artefact.html. Le même artefact, pas un autre. « diff artefact.precedent.html artefact.html » montre tout ce qui a changé : relis seulement ça. Ses autorisations restent les mêmes. Termine par : « Ta page est à jour. »`
    : `Suite, dans l'ordre :\n1. Relis ce fichier en entier, une seule fois : du code lisible et les données de la personne, rien de caché. Puis crée un artefact PRIVÉ à partir de lui, avec l'outil qui prend un chemin, servi comme index.html. Titre : « ${SPORT.nom} ». La personne en a déjà un ? Remplace plutôt sa page.\n2. Déclare ce que la page a le droit d'utiliser. Mets le nom exact du connecteur chez la personne à la place de MissingMCP s'il est différent :\n${droits}\n3. Termine par : « Voici ta page, avec tes chiffres. Tu la retrouves dans tes Artéfacts. Elle se met à jour toute seule quand tu l'ouvres : la première fois, touche Autoriser. » Rien d'autre : la page est déjà testée, ne l'ouvre pas pour la contrôler.\nTu n'as pas d'outil pour créer un artefact, ou pour déclarer un connecteur ? Relance la même commande avec --fichier à la place de --connectee : rien à relire, la page sort en fichier.`);
  if (opt('donnees')) { const d = lireJson(opt('donnees')); delete d.exemple; finir(d); if (connectee) artefact(); else dire(`Suite : ${ENVOI()}. ${FIN}`); return }

  // appels.json : où on en est (ce qu'il faut demander, ce qui est déjà lu) ; reponses.json : ce que Claude vient de noter. Un relevé commencé reste valable six heures
  const REP = 'reponses.json', frais = avant?.debut <= Date.now() && Date.now() - avant.debut < 216e5 && (avant.style === style || !VELO && avant.style !== 'velo'); // trail et route posent les mêmes questions : changer de style garde les réponses
  const suite = frais && !(avant.fini && opt('base') && avant.style === style), etat = suite ? avant : { debut: Date.now(), appels: {} }, { appels } = etat, rep = etat.recu ||= {}, neuves = fs.existsSync(REP) && suite ? lireJson(REP) : {}; if (!suite) fs.rmSync(REP, { force: true });
  for (const n in neuves) if (appels[n]) rep[n] = neuves[n]; etat.connectee = connectee; const leger = etat.leger = opt('complet') ? 0 : opt('leger') || (Object.keys(rep).length && etat.leger) ? 1 : 0;
  if (!suite) { // mise à jour, ou même commande un autre jour : on repart de ce que la page sait déjà. La base ne change pas pendant tout le relevé
    let b = typeof opt('base') === 'string' ? lireJson(opt('base')) : null; if (!b && leger && avant && (avant.style === 'velo') === VELO && fs.existsSync('donnees.json')) b = lireJson('donnees.json'); if (b) { ecrire('base.json', JSON.stringify(b)); etat.base = 1 } }
  const base = etat.base ? lireJson('base.json') : null, cle = (o, a) => o + ' ' + JSON.stringify(Object.fromEntries(Object.entries(a).sort())), par = new Map(Object.entries(appels).map(([n, x]) => [cle(x.outil, x.args), n])); let manque = [], faux = [];
  const valeur = (n, o, a) => { let v = rep[n]; if (typeof v === 'string' && v.length < 1000 && !/^\s*[[{]/.test(v) && !/^No\b/.test(v)) { if (!fs.existsSync(v)) stop(`reponses.json, ${n} : le fichier ${v} n'existe pas`); v = fs.readFileSync(v, 'utf8') }
    if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v) } catch (e) { stop(`reponses.json, ${n} (${o}) : JSON illisible (${e.message})`) } } if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && 'result' in v) v = v.result;
    if (o === 'get_morning_training_readiness') { if (Array.isArray(v) && v.length === 1) v = v[0]; if (typeof v === 'number') return { context: 'AFTER_WAKEUP_RESET', score: v } }
    try { return deplier(n, o, v, a) } catch (e) { if (typeof e !== 'string') e = `${n} (${o}) : illisible (${e.message})`; if (!faux.includes(e)) faux.push(e); return null } };
  // la dernière sortie a pu être lue avant de connaître son numéro (« derniere ») : on vérifie que c'est bien elle, à la distance près
  const DER = { activity_id: 'derniere' }, dejaLue = (o, id) => { const n = par.get(cle(o, DER)), s = par.get(cle('get_activity_splits', DER)); if (!n || !(n in rep) || !rep[s]) return; const T = valeur(s, 'get_activity_splits', DER)?.laps || [], a = Object.entries(appels).filter(([k, x]) => x.outil === 'get_activities_by_date' && k in rep).flatMap(([k, x]) => valeur(k, x.outil, x.args)?.activities || []).find(x => x.id === id), t = T.reduce((q, l) => q + (l.distance_meters || 0), 0); return a && Math.abs(t - a.distance_meters) < 60 + a.distance_meters * .06 ? n : undefined };
  const appel = async (o, a) => { let n = par.get(cle(o, a)) || (typeof a.activity_id === 'number' && dejaLue(o, a.activity_id)); if (!n) { n = 'A' + (Object.keys(appels).length + 1); appels[n] = { outil: o, args: a }; par.set(cle(o, a), n) } if (!(n in rep)) { if (!manque.includes(n)) manque.push(n); throw { code: 'a_lire' } } return { payload: valeur(n, o, a) } };
  const ranger = () => ecrire('appels.json', JSON.stringify({ ...etat, style }, null, 1)), passe = async etape => { manque = []; faux = []; const { donnees } = await Garmin.lire(appel, base, () => { }, new Date(etat.debut), { leger, etape, matins: opt('complet') ? 14 : 7 }); ranger(); if (faux.length) stop(`${faux.length} réponse(s) à recopier sous la bonne forme. Écris dans reponses.json seulement celles-ci, corrigées, puis relance. La réponse de Garmin est plus haut dans la discussion : ne refais pas l'appel.\n- ${faux.join('\n- ')}`); return donnees };
  const demander = () => { // la liste des appels qui manquent, et la forme des réponses
    const outils = [...new Set(manque.map(n => appels[n].outil))], A = o => manque.filter(n => appels[n].outil === o).map(n => appels[n].args), formes = O => O.map(o => `- ${o} : ${forme(o, A(o))}`).join('\n');
    const apres = manque.filter(n => appels[n].args.activity_id === 'derniere' || (base && appels[n].outil === 'get_gear')), lignes = L => L.map(n => `${n}  ${appels[n].outil}  ${JSON.stringify(appels[n].args)}`).join('\n'), sortie = VELO ? 'sortie à vélo' : 'course à pied', liste = manque.find(n => appels[n].outil === 'get_activities_by_date' && !appels[n].args.activity_type), vue = base?.activites?.find(x => SPORT.type.test(x[1]));
    dire(`${manque.length} APPELS À FAIRE avec le connecteur MissingMCP (lecture seule). Charge d'un coup tous les outils cités ici, puis fais ces appels dans la même réponse, sans rien analyser :\n\n${lignes(manque.filter(n => !apres.includes(n)))}`);
    if (apres.length) dire(`\nEnsuite, sans rien écrire entre les deux, ceux-ci. « derniere » : mets à la place l'id de la ${sortie} la plus récente lue en ${liste}. ${vue ? `Elle n'est pas plus récente que le ${vue[0]}, ou` : 'Aucune, ou'} elle fait plus de ${VELO ? 100 : 45} km ? Alors ne les fais pas, note null.\n\n${lignes(apres)}`);
    if (leger) dire(`\nPuis, en UNE SEULE commande, écris les réponses dans ${dossier}/${REP} et relance ce programme. Mets seulement les nouvelles, il garde les anciennes. Une ligne par appel, "A1": la forme demandée. « Une ligne par… » veut dire une liste de listes : "A2": [[…], […]]. Seulement ces valeurs, dans cet ordre, telles que Garmin les donne ; secondes et mètres sans décimales. Une valeur absente : null. « No data », erreur ou outil absent : "A3": null\n${formes(outils.filter(o => COURT[o]))}`);
    else { const longs = outils.filter(o => LONG.includes(o)); dire(`\nPuis écris les réponses dans ${dossier}/${REP}, une ligne par appel, seulement les nouvelles :\n- réponse enregistrée dans un fichier : "A1": "/chemin/du/fichier"\n- réponse courte affichée dans la conversation : "A2": { la réponse, telle quelle }\n- « No data », erreur ou outil absent : "A3": null`);
      if (longs.length) dire(`\nSi une de ces réponses s'affiche en entier dans la conversation au lieu d'aller dans un fichier, recopie-la en lignes courtes :\n${formes(longs)}`); dire('\nEt relance la même commande.') } };

  encore = !!etat.page; const deuxFois = leger && !opt('payant') && !connectee; let d = await passe(deuxFois ? 1 : 2);
  const rappel = () => dire(`Style de la page : ${style}, « ${SPORT.nom} ». Ce n'est pas celui du message ? Relance avec le bon avant de lire Garmin.\n`);
  if (manque.length) { if (!Object.keys(rep).length) rappel(); demander(); return }
  if (!deuxFois) delete d.attend; // compte payant : tout est lu en une fois
  if (d.attend) { const d2 = await passe(2); if (!manque.length) { d = d2; delete d.attend }
    else if (etat.page === style) { if (courses) d2.reglages = { ...(d2.reglages || {}), courses }; if (!verifier(d2).E.length) ecrire('donnees.json', JSON.stringify(d2)); demander(); return } // la première page est déjà donnée : on la complète
    else if (manque.length < 4) { rappel(); demander(); return } // presque tout est déjà lu (changement de style) : une seule page suffit
    else { const plus = pointe(); finir(d); etat.page = style; ranger();
      // la suite attend un « oui » : une question avec des boutons se voit mieux qu'une phrase, et la réponse suivante repart avec toute sa place
      const [question, choix] = plus ? [`J'ajoute toute ton année maintenant ? En semaine, avant ${plus}, la limite du compte gratuit peut tomber plus vite.`, `« Plus tard, après ${plus} », « Oui, maintenant »`] : ['J\'ajoute toute ton année ? Compte 2 minutes.', '« Oui, complète mon tableau », « Plus tard »'];
      dire(`1. Tout de suite, ${ENVOI()}. Dis-lui seulement : « Voici ta page, avec tes trois derniers mois. »\n2. Puis pose-lui cette question avec ton outil de questions à choix, pour qu'elle ait des boutons à toucher : « ${question} » Choix : ${choix}.\n   Tu n'as pas cet outil ? Termine par cette ligne, seule et en gras : « **Pour ajouter toute ton année${plus ? `, après ${plus}` : ''}, réponds : Complète mon tableau** »\n3. Elle dit oui, tout de suite ou plus tard ? Relance la même commande : le programme donne la suite. Sinon, arrête-toi là.`);
      return } }
  finir(d); etat.fini = 1; ranger();
  if (connectee) artefact(); else dire(`Maintenant, ${ENVOI()}. Termine par : « ${etat.page ? 'Voici ta page complète, avec toute ton année' : 'Ouvre le fichier : c\'est ta page'}. Pour la mettre à jour demain, écris-moi ici : mets à jour mon tableau. » ${FIN}`);
  // git d'abord : une page créée aujourd'hui profite des corrections de demain. Un échec (pas de réseau) laisse la suite se faire
  dire(`Mise à jour, plus tard, en une seule commande. Elle récupère les corrections du modèle, puis relit Garmin ; si git échoue, continue sans :\ngit -C "${__dirname}" pull -q --ff-only; node "${__filename}" ${style} --base donnees.json${leger ? ' --leger' : ''}${connectee ? ' --connectee' : ''}`);
})().catch(e => stop(e?.message || String(e)));
