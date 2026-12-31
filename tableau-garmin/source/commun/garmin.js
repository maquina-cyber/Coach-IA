/* Lecture de Garmin par le connecteur MissingMCP, commune à tous les styles. Utilisée par la page et par tableau.js.
   Entrée : une fonction appel(outil, arguments) qui renvoie la réponse du connecteur.
   Sortie : l'objet « donnees » que lit tableau.js (même forme que donnees.json).
   Lecture seule : aucun outil de cette liste ne modifie Garmin. */
const Garmin = (() => {
  const VELO = typeof SPORT !== 'undefined' && SPORT.rythme === 'vitesse', SANS = new Set(typeof SPORT !== 'undefined' && SPORT.sans || []), type = typeof SPORT !== 'undefined' ? SPORT.type : /run/, COURSE = { test: t => type.test(t) && !/motor/.test(t) };
  const OUTILS = ['get_training_readiness', 'get_morning_training_readiness', 'get_sleep_summary_range', 'get_sleep_data', 'get_hrv_trend', 'get_hrv_data',
    'get_activities_by_date', 'get_activity_splits', 'get_activity_hr_in_timezones', 'get_activity_resampled_stream', 'get_activity_gear', 'get_gear',
    'get_training_status', 'get_training_load_trend', 'get_training_load_balance', 'get_vo2max_trend', 'get_personal_record', 'get_endurance_score', 'get_fitnessage_data',
    'get_race_predictions', 'get_hill_score', 'get_lactate_threshold', 'get_running_tolerance', ...(VELO ? ['get_cycling_ftp', 'get_power_duration_curve'] : []),
    'get_scheduled_workouts', 'get_workout_by_id', 'get_calendar_events'].filter(o => !SANS.has(o));
  const deux = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
  const plus = (s, n) => { const [a, m, j] = s.slice(0, 10).split('-').map(Number); return iso(new Date(a, m - 1, j + n)) };
  const ar = (x, d = 0) => x == null || isNaN(x) ? null : Math.round(x * 10 ** d) / 10 ** d;

  // réponse d'un connecteur → objet JavaScript (ou null si c'est une phrase du genre « No data found »)
  const decoder = r => {
    let p = r && typeof r === 'object' && ('payload' in r || 'content' in r) ? r.structuredContent ?? r.payload ?? r.content?.find(b => b.type === 'text')?.text : r;
    if (p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length === 1 && 'result' in p) p = p.result;
    if (typeof p === 'string') { if (/^No\b/.test(p)) return { vide: true }; try { p = JSON.parse(p) } catch { p = null } }
    return p && typeof p === 'object' && !p.error ? p : null;
  };

  // ---------- une fonction par sujet : réponse brute → données de la page ----------
  const M = {
    forme: L => { const z = [...L].sort((a, b) => a.timestamp < b.timestamp ? -1 : 1).at(-1); return z?.score == null ? null : { score: z.score, releve: z.timestamp.slice(0, 16), recup_h: z.recovery_time_hours ?? 0, facteurs: ['sleep', 'recovery', 'training_load', 'hrv', 'stress_history', 'sleep_history'].map(k => z[k + '_factor_percent'] ?? null) } },
    matin: L => (Array.isArray(L) ? L : [L]).find(z => z?.context === 'AFTER_WAKEUP_RESET')?.score ?? null,
    nuits: R => R.nights.filter(n => n.sleep_seconds > 3600 && n.sleep_score != null).map(n => [n.date, n.sleep_score, ...['deep_sleep', 'light_sleep', 'rem_sleep', 'awake'].map(k => ar((n[k + '_seconds'] || 0) / 60)), ar(n.resting_heart_rate_bpm), ar(n.avg_overnight_hrv)]),
    hypno: S => { const d = S.dailySleepDTO, dec = d.sleepStartTimestampLocal - d.sleepStartTimestampGMT, h = s => { const t = new Date(Date.parse(s.slice(0, 19) + 'Z') + dec); return `${deux(t.getUTCHours())}:${deux(t.getUTCMinutes())}` }; const t = (S.sleepLevels || []).map(x => [h(x.startGMT), ar((Date.parse(x.endGMT.slice(0, 19) + 'Z') - Date.parse(x.startGMT.slice(0, 19) + 'Z')) / 6e4), { 0: 'p', 1: 'l', 2: 'r', 3: 'e' }[x.activityLevel] || 'n']).filter(x => x[1] > 0); return t.length ? { d: d.calendarDate, t } : null },
    hrv: (T, B) => { const L = T.trend; if (!L?.length) return null; const m = new Map(L.map(x => [x.date, ar(x.last_night_avg_hrv_ms)])), v = []; for (let d = L[0].date; d <= L.at(-1).date; d = plus(d, 1)) v.push(m.get(d) ?? null); return { debut: L[0].date, v, m7: L.at(-1).weekly_avg_hrv_ms ?? null, bas: B?.baseline_balanced_low_ms ?? null, haut: B?.baseline_balanced_upper_ms ?? null } },
    activite: a => [a.start_time.slice(0, 16), a.type, (a.name || '').replace(/^[^-–]{2,32} [-–] (?=\S)/, '').trim(), ar(a.duration_seconds || 0), ar((a.distance_meters || 0) / 1000, 2), ar(a.elevation_gain_meters || 0)],
    vo2: R => R.trend?.length ? { debut: R.trend[0].date, v: R.trend.map(x => ar(x.vo2_max, 1)) } : null,
    estim: R => { const p = R.predictions || {}; const t = ['5K', '10K', 'half_marathon', 'marathon'].map(k => p[k]?.time_seconds ?? null); return t.some(Boolean) ? t : null },
    records: L => { const o = {}; for (const [id, k] of [[3, 5], [4, 10], [5, 21], [6, 42]]) { const x = L.find(q => q.type_id === id); if (x?.raw_value) o[k] = [Math.floor(x.raw_value), x.date] } return o },
    endurance: R => R.current_score ? { score: R.current_score, seuils: ['intermediate', 'trained', 'well_trained', 'expert', 'superior', 'elite'].map(k => R.thresholds?.[k] ?? null), v: (R.weekly_breakdown || []).map(w => [w.week_start, w.avg_score]) } : null,
    cote: R => R.latest_overall_score ? { score: R.latest_overall_score, force: R.latest_strength_score, endurance: R.latest_endurance_score, v: (R.daily_scores || []).map(x => [x.date, x.overall]).sort((a, b) => a[0] < b[0] ? -1 : 1) } : null,
    seuil: R => R.lactate_threshold_speed_mps || R.lactate_threshold_heart_rate_bpm ? { allure: R.lactate_threshold_speed_mps ? ar(1000 / R.lactate_threshold_speed_mps) : null, fc: ar(R.lactate_threshold_heart_rate_bpm), watts: ar(R.functional_threshold_power_watts), date: (R.speed_hr_date || '').slice(0, 10) } : null,
    // compte léger : un total par famille de sport sur 12 mois, { famille: [séances, secondes] }
    groupes: P => { const o = {}; for (const [k, x] of Object.entries(P?.stats_by_activity_type || {})) if (+x?.count > 0) o[k] = [+x.count, Math.round((+x.sum || 0) / 1000)]; return Object.keys(o).length ? o : null },
    capacite: R => R.tolerance_km ? { max: ar(R.tolerance_km, 1), charge: ar(R.acute_load_km, 1), km: ar(R.distance_km, 1) } : null,
    charge: (T, S, E) => { const v = (T?.trend || []).map(x => [x.date, ar(x.atl), ar(x.ctl), ar(x.optimal_chronic_load_min), ar(x.optimal_chronic_load_max)]); const eq = ['aerobic_low', 'aerobic_high', 'anaerobic'].map(k => E?.[k] ? [ar(E[k].load), E[k].target_min, E[k].target_max] : null); return v.length ? { v, ratio: S?.load_ratio ?? T.trend.at(-1).acwr ?? null, zone: S?.acwr_status ?? T.trend.at(-1).acwr_status ?? '', statut: (S?.training_status_feedback || T.trend.at(-1).training_status || '').replace(/_\d+$/, ''), equilibre: eq.every(Boolean) ? eq : null } : null },
    // une séance : [date, nom, étapes] ; une étape : [genre, secondes, mètres, bas, haut, unité]
    seance: (q, W) => { const out = [], genre = t => /warm/.test(t) ? 'w' : /cool/.test(t) ? 'c' : /recover|rest/.test(t) ? 'r' : 'e'; const un = s => { if (s.steps?.length) { for (let i = 0; i < Math.min(60, s.repeat_count || 1); i++) s.steps.forEach(un); return } const c = s.end_condition || '', v = s.end_condition_value ?? null, k = s.target_type || '', u = /heart/.test(k) ? 'fc' : /pace|speed/.test(k) ? 'allure' : /power/.test(k) ? 'watts' : ''; let a = s.target_value_low ?? null, b = s.target_value_high ?? null; if (u === 'allure') { a = a ? ar(1000 / a) : null; b = b ? ar(1000 / b) : null } if (a != null && b != null && a > b) [a, b] = [b, a]; out.push([genre(s.type || ''), /time/.test(c) ? v : null, /distance/.test(c) ? v : null, a, b, a == null && s.target_zone ? 'z' + s.target_zone : u]) }; (W?.segments || []).forEach(g => (g.steps || []).forEach(un)); return [q.date, q.name || 'Séance', out, ar(q.estimated_duration_seconds ?? W?.computed_duration_s ?? null), q.sport || ''] },
    // tout le matériel en service : [nom, sorte, km, fin de vie, sorties, depuis]. sorte : c chaussures, v vélo, a autre
    materiel: R => (R.gear || []).filter(g => g.status === 'active' && (g.name || g.full_name)).map(g => [g.name || g.full_name, /shoe/i.test(g.type) ? 'c' : /bike|bicy|v[ée]lo/i.test(g.type) ? 'v' : 'a', ar(g.stats?.total_distance_km, 1), ar(g.max_distance_km) || null, g.stats?.total_activities ?? null, String(g.date_begin || '').slice(0, 10) || null]),
    ftp: R => R.functional_threshold_power_watts ? { ftp: ar(R.functional_threshold_power_watts), date: (R.calendar_date || '').slice(0, 10), vieux: R.is_stale ? 1 : 0 } : null,
    courbe: R => { const L = Object.entries(R.season_bests || {}).filter(([, x]) => x?.watts).map(([k, x]) => [k, ar(x.watts), x.date || '']); return L.length ? L : null },
    // records à vélo ; le n° 10 est la meilleure puissance sur 20 minutes, en watts, même si le connecteur l'appelle « 100K »
    recordsV: L => { const o = {}; for (const [id, k, a, b] of [[8, 'long', 1000, 2e6], [9, 'dplus', 10, 2e4], [10, 'w20', 40, 700], [11, 'q40', 2000, 3e4]]) { const x = L.find(q => q.type_id === id); if (x?.raw_value >= a && x.raw_value <= b) o[k] = [ar(x.raw_value), x.date] } return o },
    courses: R => (R.events || []).filter(e => e.is_race).map(e => ({ d: e.date, nom: e.name || e.title || 'Course', km: ar((e.distance_meters || e.distance_m || 0) / 1000, 1) || null, dplus: null, note: '', but: e.primary_event ? 1 : 0, garmin: 1 })),
    // une sortie : temps de chaque km (tours de la montre + points toutes les 30 s), zones, profil
    sortie: (a, S, F, Z, G, paires) => {
      const km = a.distance_meters / 1000, P = (F || []).filter(p => p.distance != null), noeuds = [[0, 0]]; let d = 0, t = 0;
      const tours = (S?.laps || []).map(l => { d += l.distance_meters || 0; t += l.duration_seconds || 0; return [d, t] });
      const tous = [...tours, ...P.map(p => [p.distance, p.offset_s + (p.duration_s || 30)])].sort((x, y) => x[1] - y[1]);
      for (const n of tous) { const z = noeuds.at(-1); if (n[0] > z[0] + 1 && n[1] > z[1] + .5) noeuds.push(n) }
      const temps = m => { let i = noeuds.findIndex(n => n[0] >= m - .01); if (i < 0) return noeuds.at(-1)[1]; if (!i) return 0; const [p, q] = [noeuds[i - 1], noeuds[i]]; return p[1] + (q[1] - p[1]) * (m - p[0]) / (q[0] - p[0]) };
      // sans points détaillés, un kilomètre prend sa part de chaque tour qu'il traverse : cœur moyen, montée, descente
      const relief = S?.laps?.some(l => l.elevation_gain_meters != null), part = m => { let s = 0, f = 0, u = 0, n = 0; tours.forEach(([fin], i) => { const l = S.laps[i], deb = i ? tours[i - 1][0] : 0, c = (Math.min(fin, m + 1000) - Math.max(deb, m)) / (fin - deb); if (!(c > 0)) return; u += c * (l.elevation_gain_meters || 0); n += c * (l.elevation_loss_meters || 0); if (l.avg_hr_bpm) { const w = c * (l.duration_seconds || 0); s += w; f += w * l.avg_hr_bpm } }); return [s ? f / s : null, relief ? u : null, relief ? n : null] };
      const parKm = S?.laps?.length && S.laps.filter(l => Math.abs((l.distance_meters || 0) - 1000) < 12).length >= S.laps.length - 1, kms = [];
      for (let k = 0; k < Math.floor(km + .001) && noeuds.length > 1; k++) { // sans tours ni tracé, on n'invente pas de kilomètres
        const l = parKm ? S.laps[k] : null, t0 = temps(k * 1000), t1 = temps((k + 1) * 1000), Q = P.filter(p => p.distance > k * 1000 && p.distance <= (k + 1) * 1000);
        let up = 0, dn = 0; { let av = P.filter(p => p.distance <= k * 1000).at(-1)?.altitude ?? Q[0]?.altitude; for (const p of Q) if (p.altitude != null) { if (av != null) p.altitude > av ? up += p.altitude - av : dn += av - p.altitude; av = p.altitude } }
        const fc = Q.filter(p => p.hr), h = fc.length ? fc.reduce((s, p) => s + p.hr, 0) / fc.length : null, z = P.length ? null : part(k * 1000);
        kms.push([ar(l ? l.duration_seconds : t1 - t0) || ar(a.duration_seconds / km), ar(l?.avg_hr_bpm ?? h ?? z?.[0]), ar(l?.elevation_gain_meters ?? (z ? z[1] : up)), ar(l?.elevation_loss_meters ?? (z ? z[2] : dn))]);
      }
      const pas = Math.max(1, Math.ceil(P.length / 360)), flux = P.filter((_, i) => i % pas === pas - 1 || i === P.length - 1).map(p => [ar(p.distance / 1000, 2), ar(p.hr), ar(p.speed, 2), ar(p.altitude, 1)]);
      // … et la courbe suit les tours. L'altitude part alors de zéro : elle dessine le terrain, elle ne s'affiche pas.
      if (!P.length) { let h = 0, deb = 0; for (const l of S?.laps || []) { const m = l.distance_meters || 0, s = l.duration_seconds || 0, u = l.elevation_gain_meters || 0, n = l.elevation_loss_meters || 0; if (m > 20 && s > 0) { const N = Math.max(2, Math.min(10, Math.round(m / 500) + 2)); for (let i = 0; i < N; i++) { const c = (i + .5) / N; flux.push([ar((deb + m * c) / 1000, 2), ar(l.avg_hr_bpm), ar(m / s, 2), ar(h + (u - n) * c + Math.min(u, n) * .5 * Math.sin(Math.PI * c), 1)]) } } deb += m; h += u - n } }
      const g = (Array.isArray(G) ? G : []).find(x => (VELO ? /bike|bicy/i : /shoe/i).test(x.gearTypeName)), nomG = g && (g.displayName || g.customMakeModel || [g.gearMakeName, g.gearModelName].join(' ')), pr = g && (paires || []).find(c => c[0] === g.displayName || c[0] === g.customMakeModel);
      return { id: a.id, nom: M.activite(a)[2], d: a.start_time.slice(0, 16), km: ar(km, 2), s: ar(a.duration_seconds), fc: ar(a.avg_hr_bpm), fcmax: ar(a.max_hr_bpm), dplus: ar(a.elevation_gain_meters || 0), zones: Array.isArray(Z) ? [1, 2, 3, 4, 5].map(n => ar(Z.find(z => z.zoneNumber === n)?.secsInZone || 0)) : null, kms, flux, ...(P.length ? {} : { relatif: 1 }), chaussure: g ? [nomG, pr?.[2] ?? null, pr ? pr[3] : ar((g.maximumMeters || 0) / 1000) || null] : null };
    }
  };

  // ---------- lecture complète ----------
  const STOP = new Set(['needs_reauth', 'server_not_connected', 'selection_required', 'server_not_found', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'not_granted', 'capability_disabled', 'capability_removed', 'held_export', 'consent_required', 'user_changed']);
  async function lire(appel, base, suivi = () => { }, now = new Date(), sans = [], nMatins = 14) { // sans : outils à ne pas appeler cette fois ; nMatins : formes au réveil à demander
    const auj = iso(now), neuf = !base || base.exemple || !base.activites?.length || base.maj.slice(0, 10) < plus(auj, -60), D = neuf ? {} : JSON.parse(JSON.stringify(base)), rates = []; delete D.exemple;
    let fait = 0, total = 0, libres = 3; const attente = [];
    const place = () => libres > 0 ? (libres--, Promise.resolve()) : new Promise(r => attente.push(r)), rendre = () => { const n = attente.shift(); n ? n() : libres++ };
    const dodo = ms => new Promise(r => setTimeout(r, ms));
    const q = async (outil, args = {}) => { if (SANS.has(outil) || sans.includes(outil)) return null; total++; suivi(fait, total); await place(); try { let r; try { r = await appel(outil, args) } catch (e) { if (STOP.has(e?.code)) throw e; if (!e?.retryable && e?.code !== 'rate_limited') throw e; await dodo(Math.min(2e4, e.retryAfterMs || 2500) + Math.random() * 800); r = await appel(outil, args) } return decoder(r) } catch (e) { if (STOP.has(e?.code)) throw e; if (e?.code === 'a_lire') return undefined; rates.push(outil); return null } finally { rendre(); suivi(++fait, total) } };
    const si = (k, v) => { if (v != null) D[k] = v };
    // 1. la forme du jour, seule : c'est elle qui déclenche la demande d'autorisation
    let R = await q('get_training_readiness', { date: auj }); const tot = R !== undefined && !Array.isArray(R); if (tot) R = await q('get_training_readiness', { date: plus(auj, -1) }); if (!Array.isArray(R)) R = null; if (R) { const f = M.forme(R); if (f) D.forme = { ...f, matins: D.forme?.matins || [] } }
    // trop tôt dans la journée, la montre n'a encore rien pour aujourd'hui : on prend la veille, comme pour la forme
    const duJour = async (outil, bon) => { const x = await q(outil, { date: auj }); if (x === undefined || bon(x) || !tot) return x; const y = await q(outil, { date: plus(auj, -1) }); return y && bon(y) ? y : x };
    // 2. les activités : tous les sports sur 12 mois à la première lecture, puis seulement le mois en cours
    const pages = async args => { // la première page dit combien il en reste : on les demande d'un coup
      const une = p => q('get_activities_by_date', { ...args, page: p, page_size: 200 }), jours = (a, b) => (new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 864e5, L = [], x = await une(0); L.fin = false; if (!x) return null; L.push(...(x.activities || [])); let encore = !!x.has_more && L.length > 0, p = 1;
      while (encore && p < 16) { const bout = L.at(-1).start_time, n = Math.min(6, Math.max(1, Math.ceil(jours(args.start_date, bout) / Math.max(1, jours(bout, args.end_date)) * L.length / 200))), R = await Promise.all(Array.from({ length: n }, (_, i) => une(p + i))); for (const y of R) { if (!y) return L; L.push(...(y.activities || [])); encore = !!y.has_more && !!y.activities?.length; if (!encore) break } p += n }
      L.fin = !encore; return L };
    const lundi = plus(auj, -((now.getDay() + 6) % 7)), an = plus(lundi, -364), m0 = iso(new Date(now.getFullYear(), now.getMonth() - 11, 1)), leger = sans.includes('annee'), annee = !leger && (neuf || !D.sports);
    const debut = annee ? (m0 < an ? m0 : an) : neuf ? (leger ? plus(lundi, -21) : plus(auj, -35)) : leger && !D.sports ? plus(base.maj, -7) : plus(base.maj, -8).slice(0, 8) + '01';
    const [tout, courses12] = await Promise.all([pages({ start_date: debut, end_date: auj }), neuf && !annee ? pages({ start_date: an, end_date: plus(debut, -1), activity_type: VELO ? 'cycling' : 'running' }) : null]);
    if (tout) { const rec = tout.map(M.activite), coupe = tout.fin || !tout.length ? debut : tout.at(-1).start_time.slice(0, 10), vieux = neuf ? (courses12 || []).map(M.activite).filter(a => a[0] < debut) : D.activites.filter(a => a[0] < coupe);
      // chaque mois, chaque sport : [séances, secondes]. Seulement si toutes les pages sont là.
      const S = annee ? {} : D.sports; if (tout.fin && S) { const m1 = debut.slice(0, 7), m2 = m0.slice(0, 7); for (const m in S) if (m >= m1 || m < m2) delete S[m]; for (const a of tout) { const m = String(a.start_time).slice(0, 7); if (m < m2) continue; const t = (S[m] = S[m] || {})[a.type] = S[m][a.type] || [0, 0]; t[0]++; t[1] += Math.round(a.duration_seconds || 0) } D.sports = S }
      const bord = plus(auj, -42); D.activites = [...rec, ...vieux].filter(a => a[0] >= an && (COURSE.test(a[1]) || a[0] >= bord)).sort((x, y) => x[0] < y[0] ? 1 : -1) }
    // 3. tout le reste, trois demandes à la fois
    const brut = new Map((tout || []).map(a => [a.id, a])); (courses12 || []).forEach(a => brut.set(a.id, a));
    const runs = [...brut.values()].filter(a => a.id && COURSE.test(a.type) && a.distance_meters > (VELO ? 5000 : 1500)).sort((a, b) => a.start_time < b.start_time ? 1 : -1), der = runs[0] || (D.sorties?.[0] && { id: D.sorties[0].id }), ancienne = (D.sorties || []).filter(s => s.d.slice(0, 10) >= plus(auj, -35)).sort((a, b) => b.s - a.s)[0]; let longue = runs.filter(a => a.start_time.slice(0, 10) >= plus(auj, -35)).sort((a, b) => b.duration_seconds - a.duration_seconds)[0]; if (ancienne && ancienne.s > (longue?.duration_seconds || 0)) longue = { id: ancienne.id };
    const G = q('get_gear').then(x => { const c = x?.gear && M.materiel(x); if (c?.length) { D.materiel = c; delete D.chaussures } return c });
    const detail = async a => { const deja = (D.sorties || []).find(s => s.id === a.id); if (deja) { const c = await G, k = deja.chaussure && c?.find(p => p[0] === deja.chaussure[0]); if (k) deja.chaussure = [k[0], k[2], k[3]]; return deja } const [S, F, Z, P, c] = await Promise.all([q('get_activity_splits', { activity_id: a.id }), (async () => { const res = a.duration_seconds > 15000 ? '60s' : '30s', L = []; for (let o = 0; o < 2000; o += 500) { const f = await q('get_activity_resampled_stream', { activity_id: a.id, fields: ['hr', 'speed', 'altitude', 'distance'], resolution: res, offset: o, page_size: 500 }); if (!f || f.vide) return L; L.push(...(f.data || [])); if (!f.pagination?.has_more) break } return L })(), q('get_activity_hr_in_timezones', { activity_id: a.id }), q('get_activity_gear', { activity_id: a.id }), G]); return M.sortie(a, S, F, Z, P, c) };
    const sorties = (async () => { const L = [der, longue].filter(Boolean).filter((a, i, T) => T.findIndex(b => b.id === a.id) === i && !(leger && i && a.distance_meters > (VELO ? 90000 : 45000))), S = []; for (const a of L) { const s = await detail(a); if (s.kms.length) S.push(s) } if (S.length) D.sorties = S })();
    const matins = (async () => { const m = new Map((D.forme?.matins || []).map(x => [x[0], x])), J = []; for (let i = 13; i >= 0; i--) J.push(plus(auj, -i)); await Promise.all(J.map(async (d, i) => { if (m.has(d)) return; let s = R && d === plus(auj, tot ? -1 : 0) ? M.matin(R) : null; if (s == null && i >= 14 - nMatins && !(tot && d === auj)) { const x = await q('get_morning_training_readiness', { date: d }); s = x && !x.vide ? M.matin(x) : null } if (s != null) m.set(d, [d, s]) })); if (D.forme) D.forme.matins = J.map(d => m.get(d)).filter(Boolean) })();
    const non = Promise.resolve(null), [N, H, HB, SD, ST, CT, EQ, V, E, PR, EN, CO, LT, CA, AG, SC, EV, FT, PC, TT] = await Promise.all([
      q('get_sleep_summary_range', { start_date: plus(auj, -13), end_date: auj }), q('get_hrv_trend', { start_date: plus(auj, -28), end_date: auj }), duJour('get_hrv_data', x => x?.baseline_balanced_low_ms), duJour('get_sleep_data', x => x?.dailySleepDTO?.sleepStartTimestampGMT),
      duJour('get_training_status', x => x?.training_status_feedback || x?.acwr_status), q('get_training_load_trend', { start_date: plus(auj, leger ? -27 : -55), end_date: auj }), duJour('get_training_load_balance', x => x?.aerobic_low),
      q('get_vo2max_trend', { start_date: plus(auj, leger ? -55 : -89), end_date: auj, ...(VELO ? { sport: 'cycling' } : {}) }), q('get_race_predictions'), q('get_personal_record'), q('get_endurance_score', { start_date: plus(auj, -6), end_date: auj }), q('get_hill_score', { start_date: plus(auj, leger ? -27 : -89), end_date: auj }),
      q('get_lactate_threshold'), duJour('get_running_tolerance', x => x?.tolerance_km), duJour('get_fitnessage_data', x => x?.fitness_age_years), q('get_scheduled_workouts', { start_date: auj, end_date: plus(auj, 30) }), q('get_calendar_events', { start_date: auj, end_date: plus(auj, 300) }), VELO ? q('get_cycling_ftp') : non, VELO ? q('get_power_duration_curve', { num_activities: 12 }) : non,
      leger && !D.sports ? q('get_progress_summary_between_dates', { start_date: m0, end_date: auj, metric: 'duration' }) : non]);
    if (N?.nights) si('nuits', M.nuits(N)); if (H?.trend) si('hrv', M.hrv(H, HB?.baseline_balanced_low_ms ? HB : { baseline_balanced_low_ms: D.hrv?.bas, baseline_balanced_upper_ms: D.hrv?.haut })); try { if (SD?.dailySleepDTO) si('hypno', M.hypno(SD)) } catch { } if (V) si('vo2', M.vo2(V)); if (E) si('estim', M.estim(E)); if (EN) si('endurance', M.endurance(EN)); if (CO) si('cote', M.cote(CO)); if (LT) si('seuil', M.seuil(LT)); if (CA) si('capacite', M.capacite(CA)); if (AG?.fitness_age_years) D.age = ar(AG.fitness_age_years); if (CT) si('charge', M.charge(CT, ST, EQ));
    if (FT) si('puissance', M.ftp(FT)); if (PC) si('courbe', M.courbe(PC)); if (VELO && Array.isArray(PR)) D.recordsV = M.recordsV(PR);
    if (!VELO && Array.isArray(PR)) { const n = M.records(PR), v = D.records || {}; for (const k in n) if (!v[k] || n[k][0] <= v[k][0]) v[k] = n[k]; D.records = v }
    delete D.autres; delete D.total; if (D.sports) delete D.groupes; else if (TT) si('groupes', M.groupes(TT));
    if (EV) D.agenda = EV.events ? M.courses(EV) : [];
    if (SC) { const L = (SC.scheduled_workouts || []).filter(s => !s.completed && s.date >= auj).slice(0, 12); D.seances = await Promise.all(L.map(async (s, i) => M.seance(s, i < 4 && s.workout_id ? await q('get_workout_by_id', { workout_id: s.workout_id }) : null))) }
    await Promise.all([sorties, matins]);
    D.v = 2; D.maj = `${auj}T${deux(now.getHours())}:${deux(now.getMinutes())}`; return { donnees: D, rates, demandes: total };
  }
  return { OUTILS, lire, decoder, M, plus, iso };
})();
if (typeof module !== 'undefined') module.exports = Garmin;
