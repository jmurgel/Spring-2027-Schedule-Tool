/* Around the World: Jordan's Spring 2027 planner.
 * Everything Jordan adds is saved in this browser (localStorage), and synced
 * between devices when sync is set up: tasks and check-marks, classes and other
 * weekly commitments, the day planner, weekly reflections and goals.
 */
(function () {
  'use strict';

  const DATA = window.PBP_DATA;
  const S = window.PBPScenes;
  const STORE = 'atw-spring2027-v1';
  const SEED = 270111;
  const TYPES = { assignment: 'Assignment', exam: 'Exam', quiz: 'Quiz', project: 'Project', reading: 'Reading', study: 'Study', meeting: 'Meeting', errand: 'To-do', other: 'Other' };
  const LIFE = [
    { id: 'life-personal', name: 'Personal', color: '#d97fa0', full: 'Life' },
    { id: 'life-health', name: 'Health & fitness', color: '#7fa58c', full: 'Life' },
    { id: 'life-work', name: 'Work & money', color: '#6f8fc0', full: 'Life' },
    { id: 'life-people', name: 'Friends & family', color: '#e8a07a', full: 'Life' },
    { id: 'life-errands', name: 'Errands & home', color: '#c9a25a', full: 'Life' },
    { id: 'life-admin', name: 'Registration & deadlines', color: '#9a7ac0', full: 'Key dates' },
  ];
  const FACES = [
    { v: 1, e: '😣', label: 'Rough' }, { v: 2, e: '😕', label: 'Meh' }, { v: 3, e: '😐', label: 'Okay' },
    { v: 4, e: '🙂', label: 'Good' }, { v: 5, e: '🥰', label: 'Amazing' },
  ];
  const BOLTS = ['Barely', 'A little', 'Some', 'Very', 'Super'];
  // Weekly commitments (classes, work, clubs…) live in saved.commitments. days: 0 = Sunday … 6 = Saturday.
  const KINDS = { class: 'Class', work: 'Work', club: 'Club or meeting', other: 'Other' };
  const PALETTE = ['#b4546f', '#e0896a', '#d9a65a', '#8f86c9', '#7fa58c', '#c9668f', '#9a7ac0', '#6fa8a6'];
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- dates ----------
  function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / 864e5); }
  const fmtShort = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtDay = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtLong = (d) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  const WEEKS = DATA.semester.weeks;
  const START = parseD(DATA.semester.start);
  const weekStart = (w) => addDays(START, (w - 1) * 7);
  const rawWeekOf = (d) => Math.floor(daysBetween(START, d) / 7) + 1;
  const clampWeek = (w) => Math.max(1, Math.min(WEEKS, w));
  const currentWeek = () => clampWeek(rawWeekOf(today()));

  // ---------- saved state ----------
  const BLANK = () => ({ done: {}, doneAt: {}, custom: [], hidden: [], reflections: {}, goals: [], classes: [], removed: {}, commitments: [], planner: { settings: null, settingsAt: 0, days: {}, timer: null } });
  let saved = BLANK();
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) saved = Object.assign(saved, s); } catch (e) { /* fresh start */ }
  delete saved.font; delete saved.accent; delete saved.theme;
  const saveLocal = () => localStorage.setItem(STORE, JSON.stringify(saved));
  const persist = () => { saveLocal(); if (window.PBPSync) window.PBPSync.changed(); };
  // Swap in progress that came from another tab or device, then redraw.
  function applyState(next) {
    Object.keys(saved).forEach((k) => delete saved[k]);
    Object.assign(saved, BLANK(), next);
    saveLocal(); refresh(); render(); tick();
  }
  saved.planner = Object.assign(BLANK().planner, saved.planner);
  // Weekday wake-up moved to 7:00 (Jordan asked, Dec 2026); weekends stay at 7:30.
  if (saved.planner.settings && !saved.planner.settings.wakeWeekend) {
    saved.planner.settings = Object.assign({}, saved.planner.settings, { wakeWeekend: saved.planner.settings.wake || '07:30', wake: '07:00' });
    saved.planner.settingsAt = Date.now();
  }
  // First visit: copy the built-in class schedule into the editable weekly schedule.
  if (!saved.seeded) {
    (DATA.schedule || []).forEach((x) => {
      if (saved.commitments.some((c) => c.id === x.id) || saved.removed[x.id]) return;
      const course = DATA.courses.find((c) => c.id === x.c);
      saved.commitments.push(Object.assign({ color: course ? course.color : '#b4546f', where: '', created: 1 }, x));
    });
    saved.seeded = true; saveLocal();
  }
  // The colours went softer in December 2026: move saved classes over to the new ones.
  if (!saved.recolored) {
    const NEW = { '#1f6f78': '#b4546f', '#c8623f': '#e0896a', '#d9a13b': '#d9a65a', '#5b7fb5': '#8f86c9', '#4f8f5f': '#7fa58c', '#a04f78': '#c9668f', '#7a5ea8': '#9a7ac0', '#2f8f9f': '#6fa8a6' };
    saved.commitments.concat(saved.classes).forEach((x) => { if (NEW[x.color]) { x.color = NEW[x.color]; x.updated = Date.now(); } });
    saved.recolored = true; saveLocal();
  }
  if ((saved.dataVersion || 1) !== (DATA.version || 1)) { saved.dataVersion = DATA.version || 1; persist(); }

  const classes = () => DATA.courses.filter((c) => c.id !== 'club').concat(saved.classes);
  const areas = () => classes().concat([DATA.courses.find((c) => c.id === 'club')].filter(Boolean), LIFE);
  const area = (id) => areas().find((c) => c.id === id);
  const isLife = (t) => !t.c || t.c === 'club' || String(t.c).startsWith('life-');
  const isAssess = (t) => t.type === 'exam' || t.type === 'quiz';

  function allTasks() {
    const hidden = new Set(saved.hidden);
    const base = DATA.tasks.filter((t) => !hidden.has(t.id)).map((t, i) => Object.assign({}, t, { order: i }));
    const mine = saved.custom.map((t) => Object.assign({}, t, { order: 100000 + (t.created || 0), custom: true }));
    return base.concat(mine).map((t) => Object.assign(t, { done: t.id in saved.done ? saved.done[t.id] : !!t.done }));
  }
  let TASKS = allTasks();
  const refresh = () => { TASKS = allTasks(); };
  const tasksIn = (w) => TASKS.filter((t) => t.week === w);
  const pieceOrder = (w) => tasksIn(w).sort((a, b) => a.order - b.order);
  const weekDone = (w) => { const ts = tasksIn(w); return ts.length > 0 && ts.every((t) => t.done); };
  function isLate(t) {
    if (t.done) return false;
    if (t.due) return parseD(t.due) < today();
    return weekStart(t.week + 1) <= today();
  }

  function revealFor(i, withLabels) {
    const w = i + 1;
    const ts = pieceOrder(w);
    if (!ts.length) return weekStart(w + 1) <= today() ? { mode: 'full' } : { mode: 'hidden', label: withLabels ? 'Nothing here yet' : '' };
    if (ts.every((t) => t.done)) return { mode: 'full' };
    const revealed = new Set();
    ts.forEach((t, k) => { if (t.done) revealed.add(k); });
    return { mode: 'tiles', cells: S.tiles(i, ts.length, SEED), revealed, labels: withLabels ? ts.map((t) => esc(t.title)) : null };
  }

  // ---------- routing ----------
  const ui = { view: 'home', week: currentWeek(), hideDone: false, show: 'all', flash: null, preview: null, planDate: today() };
  function readHash() {
    const h = location.hash;
    const m = h.match(/^#week-(\d+)$/);
    if (m) { ui.view = 'week'; ui.week = clampWeek(Number(m[1])); }
    else if (h === '#goals') ui.view = 'goals';
    else if (h === '#schedule') ui.view = 'schedule';
    else if (h === '#import') ui.view = 'import';
    else if (h === '#planner') ui.view = 'planner';
    else ui.view = 'home';
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  window.addEventListener('hashchange', () => { readHash(); render(); window.scrollTo({ top: 0 }); });

  // ---------- render ----------
  function render() {
    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    $('overallBar').style.width = total ? (100 * done / total) + '%' : '0%';
    $('overallText').textContent = `${done} / ${total} done`;
    $('navWeeks').href = '#week-' + (ui.view === 'week' ? ui.week : currentWeek());
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === ui.view));
    $('weekTabs').hidden = !(ui.view === 'home' || ui.view === 'week');
    if (!$('weekTabs').hidden) renderWeekTabs();
    for (const v of ['home', 'week', 'schedule', 'goals', 'import', 'planner']) { const el = $(v + 'View'); if (el) el.hidden = ui.view !== v; }
    if (ui.view === 'home') renderHome();
    else if (ui.view === 'planner') renderPlanner();
    else if (ui.view === 'schedule') renderSchedule();
    else if (ui.view === 'week') renderWeek();
    else if (ui.view === 'goals') renderGoals();
    else renderImport();
  }

  // A week whose weekdays are all spring vacation
  const weekOff = (w) => [0, 1, 2, 3, 4].every((k) => { const o = dayOffFor(addDays(weekStart(w), k)); return o && o.kind === 'vacation'; });
  function renderWeekTabs() {
    const cw = rawWeekOf(today());
    let h = '';
    for (let w = 1; w <= WEEKS; w++) {
      const ts = tasksIn(w), d = ts.filter((t) => t.done).length;
      const exam = ts.some((t) => t.type === 'exam' && !t.done);
      const r = saved.reflections[w];
      const pct = ts.length ? Math.round(100 * d / ts.length) : 0;
      h += `<a href="#week-${w}" class="wk ${ui.view === 'week' && ui.week === w ? 'active' : ''} ${w === cw ? 'now' : ''} ${weekDone(w) ? 'complete' : ''}" style="--p:${pct}%" title="Week ${w}: ${d} of ${ts.length} done">` +
        `<span class="wk-name">Week ${w}</span><span class="wk-sub">${weekDone(w) ? '&#9992; done' : `${d}/${ts.length}`}${exam ? ' <i class="exam-dot" title="Exam this week"></i>' : ''}${r && r.mood ? ' ' + FACES[r.mood - 1].e : ''}${weekOff(w) ? ' 🏖' : ''}${r && r.song && r.song.title ? ' ♪' : ''}</span>` +
        `<span class="wk-bar"></span></a>`;
    }
    const nav = $('weekTabs');
    nav.innerHTML = h;
    const act = nav.querySelector('.active') || nav.querySelector('.now');
    if (act) nav.scrollTo({ left: Math.max(0, act.offsetLeft - nav.clientWidth / 2 + act.clientWidth / 2) });
  }

  const PER_ROW = 4; // the semester picture is shown as rows of 4 weeks, so all of it fits on screen
  function renderHome() {
    let rows = '';
    for (let from = 0; from < WEEKS; from += PER_ROW) {
      const to = Math.min(WEEKS, from + PER_ROW) - 1;
      let labels = '';
      for (let w = from + 1; w <= to + 1; w++) {
        const r = saved.reflections[w];
        labels += `<a href="#week-${w}" class="${weekDone(w) ? 'complete' : ''} ${w === rawWeekOf(today()) ? 'now' : ''}"><b>Week ${w}</b><span>${weekDone(w) ? esc(S.themeName(w - 1, WEEKS)) : fmtShort(weekStart(w))}</span>${r && r.mood ? `<span class="mood">${FACES[r.mood - 1].e}</span>` : ''}</a>`;
      }
      rows += `<div class="pano-row" style="width:calc(${(to - from + 1) / PER_ROW * 100}% - 12px)">${S.render({ weeks: WEEKS, from, to, reveal: (i) => revealFor(i, false), seed: SEED, ariaLabel: `Weeks ${from + 1} to ${to + 1} of the semester picture` })}<div class="pano-labels">${labels}</div></div>`;
    }
    $('pano').innerHTML = rows;

    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    const as = TASKS.filter(isAssess), asDone = as.filter((t) => t.done).length;
    let full = 0;
    for (let w = 1; w <= WEEKS; w++) if (weekDone(w)) full++;
    $('bigSub').textContent = `${DATA.semester.name} · ${full} of ${WEEKS} stops reached`;
    const stat = (v, of, label, color) => `<div class="stat" style="--c:${color}"><b>${v}${of != null ? `<small> / ${of}</small>` : ''}</b><span>${label}</span></div>`;
    $('stats').innerHTML = stat(done, total, 'tasks finished', '#b4546f') + stat(full, WEEKS, 'stops reached', '#e0896a') +
      stat(asDone, as.length, 'exams & quizzes done', '#8f86c9') + stat(total ? Math.round(100 * done / total) + '%' : '0%', null, 'of the trip uncovered', '#d9a65a');

    renderToday();
    renderSoundtrack();

    const cw = currentWeek(), ts = tasksIn(cw), d = ts.filter((t) => t.done).length;
    const next = ts.filter((t) => !t.done).sort(byDue).slice(0, 4);
    $('thisWeekCard').innerHTML = `<h2>This week · Week ${cw}</h2>` +
      `<a class="tw-pic" href="#week-${cw}">${S.render({ weeks: WEEKS, from: cw - 1, to: cw - 1, reveal: (i) => revealFor(i, false), seed: SEED })}</a>` +
      `<div class="meter"><div class="bar"><span style="width:${ts.length ? 100 * d / ts.length : 0}%"></span></div><span>${d} of ${ts.length} pieces</span></div>` +
      (next.length ? `<ul class="next-list">${next.map((t) => `<li style="--c:${color(t)}"><span class="dot"></span><span class="nl-title">${pills(t)}${esc(t.title)}</span> <small>${dueText(t)}</small></li>`).join('')}</ul>` : `<p class="muted">${ts.length ? 'Everything is done this week!' : 'Nothing planned this week yet. Add tasks to start uncovering the postcard.'}</p>`) +
      `<a class="btn small" href="#week-${cw}">Open week ${cw}</a>`;

    const td = today();
    const up = TASKS.filter((t) => isAssess(t) && !t.done && (t.due ? parseD(t.due) >= td : weekStart(t.week + 1) > td)).sort(byDue).slice(0, 5);
    $('upcoming').innerHTML = up.length ? up.map(assessItem).join('') : `<li class="empty">${TASKS.some(isAssess) ? 'No exams or quizzes left. You did it!' : 'No exams or quizzes added yet. Paste a syllabus to bring them in.'}</li>`;

    const gs = saved.goals.slice().sort((a, b) => goalPct(a) === 100 ? 1 : goalPct(b) === 100 ? -1 : 0).slice(0, 4);
    $('goalMini').innerHTML = gs.length ? gs.map((g) => `<li><a href="#goals"><span class="gm-title">${g.kind === 'academic' ? '🎓' : '🌱'} ${esc(g.title)}</span><span class="bar thin"><span style="width:${goalPct(g)}%"></span></span></a></li>`).join('')
      : '<li class="empty">No goals yet. Add one to aim for something big.</li>';

    const late = TASKS.filter(isLate).sort(byDue);
    $('catchupCard').hidden = !late.length;
    $('catchup').innerHTML = late.slice(0, 8).map((t) =>
      `<li class="late-item" style="--c:${color(t)}"><span class="mini-text"><b>${esc(t.title)}</b><small>${esc(areaName(t))} · Week ${t.week}${t.due ? ' · was due ' + fmtShort(parseD(t.due)) : ''}</small></span>` +
      `<span class="late-actions"><button type="button" class="btn small" data-done="${t.id}">Done</button><a class="btn ghost small" href="#week-${t.week}">Open</a></span></li>`).join('') +
      (late.length > 8 ? `<li class="muted small">and ${late.length - 8} more</li>` : '');
  }

  function renderWeek() {
    if (songUi.week !== ui.week) { songUi.results = null; songUi.manual = false; songUi.msg = ''; songUi.changing = false; songUi.week = ui.week; }
    const w = ui.week, i = w - 1, start = weekStart(w);
    $('weekTitle').textContent = `Week ${w}` + (w === rawWeekOf(today()) ? ' · this week' : '');
    $('weekDates').textContent = `${fmtDay(start)} – ${fmtDay(addDays(start, 6))}`;
    $('prevWeek').disabled = w <= 1; $('nextWeek').disabled = w >= WEEKS;

    const ts = pieceOrder(w), d = ts.filter((t) => t.done).length;
    let flash = null;
    if (ui.flash && ui.flash.week === w) {
      const k = ts.findIndex((t) => t.id === ui.flash.id);
      if (k >= 0) flash = S.tiles(i, ts.length, SEED).filter((c) => c.owner === k);
      ui.flash = null;
    }
    $('picture').innerHTML = S.render({ weeks: WEEKS, from: i, to: i, reveal: (j) => revealFor(j, true), flash, seed: SEED, ariaLabel: `Week ${w} picture` });
    $('pieceBar').style.width = ts.length ? (100 * d / ts.length) + '%' : '0%';
    $('pieceText').textContent = ts.length ? `${d} of ${ts.length} pieces uncovered` : 'No tasks yet';
    const complete = weekDone(w);
    $('sceneName').innerHTML = complete ? `You made it to <b>${esc(S.themeName(i, WEEKS))}</b> &#9992;` : 'Finish everything this week, school and life, to land at the next stop.';
    $('sceneName').classList.toggle('done', complete);

    let list = tasksIn(w);
    if (ui.show === 'school') list = list.filter((t) => !isLife(t));
    if (ui.show === 'life') list = list.filter(isLife);
    if (ui.hideDone) list = list.filter((t) => !t.done);
    const groups = [];
    for (let k = 0; k < 7; k++) {
      const day = addDays(start, k), key = iso(day);
      const items = list.filter((t) => t.due === key).sort(taskSort);
      if (items.length) groups.push({ title: fmtLong(day), today: key === iso(today()), items });
    }
    const anytime = list.filter((t) => !t.due).sort(taskSort);
    if (anytime.length) groups.push({ title: 'Anytime this week', items: anytime });
    $('taskGroups').innerHTML = groups.length ? groups.map((g) =>
      `<div class="day ${g.today ? 'is-today' : ''}"><h3>${g.title}${g.today ? ' <span class="today-tag">today</span>' : ''}</h3><ul class="task-list">${g.items.map(taskItem).join('')}</ul></div>`).join('')
      : `<p class="empty">${tasksIn(w).length ? 'Nothing to show here.' : 'Nothing planned this week yet.'}</p>`;
    document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.show === ui.show));

    const as = tasksIn(w).filter(isAssess).sort(byDue);
    $('weekAssess').innerHTML = as.length ? as.map(assessItem).join('') : '<li class="empty">No exams or quizzes this week.</li>';

    const byA = areas().map((c) => ({ c, ts: tasksIn(w).filter((t) => t.c === c.id) })).filter((x) => x.ts.length);
    const none = tasksIn(w).filter((t) => !t.c);
    if (none.length) byA.push({ c: { name: 'Other', color: '#e0896a', full: '' }, ts: none });
    $('weekCourses').innerHTML = byA.map(({ c, ts: cts }) => {
      const cd = cts.filter((t) => t.done).length;
      return `<li style="--c:${c.color}"><div class="cs-head"><span class="dot"></span><b>${esc(c.name)}</b><small class="muted">${esc(c.full || '')}</small><span class="count">${cd}/${cts.length}</span></div><div class="bar thin"><span style="width:${100 * cd / cts.length}%"></span></div></li>`;
    }).join('') || '<li class="empty">Nothing this week yet.</li>';

    renderReflection(w);
  }

  function renderReflection(w) {
    const r = saved.reflections[w] || {};
    $('faces').innerHTML = FACES.map((f) =>
      `<button type="button" role="radio" aria-checked="${r.mood === f.v}" class="opt ${r.mood === f.v ? 'picked' : ''}" data-mood="${f.v}" title="${f.label}"><span class="big">${f.e}</span><small>${f.label}</small></button>`).join('');
    $('bolts').innerHTML = BOLTS.map((label, k) =>
      `<button type="button" role="radio" aria-checked="${r.prod === k + 1}" class="opt bolt ${r.prod >= k + 1 ? 'lit' : ''} ${r.prod === k + 1 ? 'picked' : ''}" data-prod="${k + 1}" title="${label} productive"><span class="big">⚡</span><small>${label}</small></button>`).join('');
    if (document.activeElement !== $('rWent')) $('rWent').value = r.went || '';
    if (document.activeElement !== $('rBetter')) $('rBetter').value = r.better || '';
    $('rSaved').textContent = r.updated ? 'Saved ✓' : '';
    renderSong(w);
  }

  // ---------- song of the week ----------
  // Covers come from Apple's free iTunes Search API (no account or key). It's loaded as JSONP,
  // a plain <script> request, so it works from any page. Only https artwork and preview links are kept.
  const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
  function itunesSearch(term) {
    return new Promise((resolve, reject) => {
      const cb = 'atwSongs' + Date.now() + Math.floor(Math.random() * 1e4);
      const s = document.createElement('script');
      const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
      const timer = setTimeout(() => { done(); reject(new Error('timeout')); }, 9000);
      window[cb] = (data) => { done(); resolve((data && data.results) || []); };
      s.onerror = () => { done(); reject(new Error('network')); };
      s.src = 'https://itunes.apple.com/search?media=music&entity=song&limit=8&term=' + encodeURIComponent(term) + '&callback=' + cb;
      document.head.appendChild(s);
    });
  }
  const bigArt = (u) => safeUrl(u).replace(/\/\d+x\d+bb\./, '/600x600bb.');
  const songLinks = (sg) => {
    const q = encodeURIComponent(`${sg.title} ${sg.artist || ''}`.trim());
    return `<a class="btn ghost small" href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Spotify</a>` +
      (safeUrl(sg.link) ? `<a class="btn ghost small" href="${esc(safeUrl(sg.link))}" target="_blank" rel="noopener">Apple Music</a>` : '');
  };
  function coverHtml(sg, cls) {
    const art = sg && safeUrl(sg.art);
    if (art) return `<img class="${cls}" src="${esc(art)}" alt="Cover of ${esc(sg.album || sg.title)}" loading="lazy">`;
    const letter = sg && sg.title ? esc(sg.title.trim().charAt(0).toUpperCase()) : '♪';
    return `<span class="${cls} cover-blank" aria-hidden="true"><span>${letter}</span></span>`;
  }
  const songUi = { results: null, busy: false, manual: false, msg: '' };

  function renderSong(w) {
    const r = saved.reflections[w] || {}, sg = r.song;
    if (sg && sg.title && !songUi.changing) {
      $('songBox').innerHTML = `<div class="song-card">${coverHtml(sg, 'song-cover')}<div class="song-info"><b>${esc(sg.title)}</b><span>${esc(sg.artist || '')}</span>${sg.album ? `<small>${esc(sg.album)}</small>` : ''}` +
        `<div class="song-actions">${safeUrl(sg.preview) ? `<button type="button" class="btn small" data-preview="${esc(safeUrl(sg.preview))}">▶ Preview</button>` : ''}${songLinks(sg)}<button type="button" class="btn ghost small" id="songChange">Change</button><button type="button" class="btn ghost small" id="songRemove">Remove</button></div></div></div>` +
        `<label class="field song-why">Why this song?<textarea id="songWhy" rows="2" maxlength="400" placeholder="What it meant this week, a lyric that stuck, where I heard it…"></textarea></label>`;
      if (document.activeElement !== $('songWhy')) $('songWhy').value = sg.why || '';
      return;
    }
    const res = songUi.results;
    $('songBox').innerHTML = `<form id="songSearch" class="song-search" autocomplete="off"><input id="songQ" placeholder="Search a song or artist" maxlength="100" aria-label="Search a song"><button type="submit" class="btn small" ${songUi.busy ? 'disabled' : ''}>${songUi.busy ? 'Searching…' : 'Search'}</button></form>` +
      (songUi.msg ? `<p class="muted small">${esc(songUi.msg)}</p>` : '') +
      (res && res.length ? `<ul class="song-results">${res.map((x, k) => `<li><button type="button" data-pick="${k}">${coverHtml({ art: safeUrl(x.artworkUrl100), title: x.trackName }, 'song-thumb')}<span><b>${esc(x.trackName)}</b><small>${esc(x.artistName)}${x.collectionName ? ' · ' + esc(x.collectionName) : ''}</small></span></button></li>`).join('')}</ul>` : '') +
      (songUi.manual ? `<form id="songManual" class="song-manual" autocomplete="off"><div class="row"><input id="songT" placeholder="Song" maxlength="100" required aria-label="Song"><input id="songA" placeholder="Artist" maxlength="100" aria-label="Artist"><button type="submit" class="btn small">Add</button></div></form>`
        : `<button type="button" class="linkish small" id="songManualBtn">Add it without searching</button>`) +
      (songUi.changing ? ` <button type="button" class="linkish small" id="songCancel">Keep ${esc(sg.title)}</button>` : '');
  }
  async function searchSongs(term) {
    songUi.busy = true; songUi.msg = ''; renderSong(ui.week);
    try {
      songUi.results = await itunesSearch(term);
      if (!songUi.results.length) songUi.msg = 'No matches. Try the artist\u2019s name too, or add it without searching.';
    } catch (e) {
      songUi.results = null; songUi.manual = true;
      songUi.msg = 'Couldn\u2019t reach the music search right now, so add it by hand. You can search again later for the cover.';
    }
    songUi.busy = false; renderSong(ui.week);
    const q = $('songQ'); if (q) q.value = term;
  }
  function setSong(sg) {
    const old = (saved.reflections[ui.week] || {}).song;
    if (old && old.why && !sg.why) sg.why = old.why;
    saveReflection({ song: sg });
    songUi.results = null; songUi.manual = false; songUi.msg = ''; songUi.changing = false;
    renderSong(ui.week); renderWeekTabs();
    toast('Song of the week saved ♪');
  }
  function pickSong(k) {
    const x = songUi.results && songUi.results[k];
    if (!x) return;
    setSong({ title: x.trackName, artist: x.artistName, album: x.collectionName || '', art: bigArt(x.artworkUrl100), preview: safeUrl(x.previewUrl), link: safeUrl(x.trackViewUrl) });
  }

  // 30-second previews: one at a time
  let player = null;
  function playPreview(btn) {
    const url = btn.dataset.preview;
    if (player && player.src === url && !player.paused) { player.pause(); return; }
    if (player) player.pause();
    player = new Audio(url);
    document.querySelectorAll('[data-preview]').forEach((b) => { b.textContent = '▶ Preview'; });
    player.play().then(() => { btn.textContent = '❚❚ Pause'; }).catch(() => toast('That preview won\u2019t play here.'));
    player.onpause = player.onended = () => { btn.textContent = '▶ Preview'; };
  }

  // Home: the semester soundtrack
  function renderSoundtrack() {
    const picks = [];
    for (let w = 1; w <= WEEKS; w++) { const sg = (saved.reflections[w] || {}).song; if (sg && sg.title) picks.push({ w, sg }); }
    const cw = rawWeekOf(today());
    $('soundCount').textContent = picks.length ? `${picks.length} song${picks.length === 1 ? '' : 's'} so far` : '';
    let h = '';
    for (let w = 1; w <= WEEKS; w++) {
      const sg = (saved.reflections[w] || {}).song;
      if (sg && sg.title) {
        h += `<li class="track"><a href="#week-${w}" class="track-cover">${coverHtml(sg, 'track-img')}</a><div class="track-text"><small>Week ${w}</small><b>${esc(sg.title)}</b><span>${esc(sg.artist || '')}</span>` +
          (safeUrl(sg.preview) ? `<button type="button" class="track-play" data-preview="${esc(safeUrl(sg.preview))}" aria-label="Play a preview of ${esc(sg.title)}">▶ Preview</button>` : '') + `</div></li>`;
      } else if (w <= Math.max(cw, 1)) {
        h += `<li class="track empty-track"><a href="#week-${w}" class="track-cover"><span class="track-img cover-blank"><span>♪</span></span></a><div class="track-text"><small>Week ${w}</small><span>No song yet</span><a href="#week-${w}" class="linkish small">Pick one</a></div></li>`;
      }
    }
    $('soundtrack').innerHTML = h || '<li class="empty">Your soundtrack starts in week 1. Pick a song in each week\u2019s reflection.</li>';
  }

  // ---------- weekly commitments (classes, work, clubs) ----------
  const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  function fmtMins(m) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    const h = Math.floor(m / 60), mm = m % 60;
    return `${h % 12 || 12}:${String(mm).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
  }
  const fmtTime = (hhmm) => fmtMins(mins(hhmm));
  const slotColor = (x) => x.color || '#b4546f';
  const commitmentsOn = (day) => saved.commitments.filter((x) => (x.days || []).includes(day)).sort((a, b) => mins(a.start) - mins(b.start));
  function nowMins() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

  // Home: what today's plan looks like from here on
  function renderToday() {
    const plan = planFor(today()), now = nowMins(), key = iso(today());
    const rec = dayRec(key);
    const list = plan.blocks.filter((b) => b.kind !== 'free' && b.end > now - 60).slice(0, 8);
    $('todayTitle').textContent = 'Today\u2019s plan';
    $('todayClasses').innerHTML = list.map((b) => {
      const state = now >= b.end ? 'past' : now >= b.start ? 'now' : '';
      return `<li class="${state} k-${b.kind} ${rec.done[b.id] ? 'is-done' : ''}" style="--c:${blockColor(b)}"><span class="tc-time">${fmtMins(b.start)} – ${fmtMins(b.end)}</span><b>${b.icon || BLOCK_ICON[b.kind] || ''} ${esc(b.title)}</b><small>${esc(BLOCK_LABEL[b.kind] || '')}${state === 'now' ? ' · now' : ''}</small></li>`;
    }).join('') || '<li class="empty">Nothing left today. Rest up.</li>';
  }

  function renderSchedule() {
    const items = saved.commitments;
    $('schedLegend').innerHTML = items.map((x) => `<span style="--c:${slotColor(x)}"><i></i>${esc(x.name)}</span>`).join('');
    const days = WEEK_ORDER.slice();
    let first = 8 * 60, last = 18 * 60;
    items.forEach((x) => { first = Math.min(first, Math.floor(mins(x.start) / 60) * 60); last = Math.max(last, Math.ceil(mins(x.end) / 60) * 60); });
    const PX = 1.1, dow = new Date().getDay();
    let hours = '';
    for (let m = first; m <= last; m += 60) hours += `<span style="top:${(m - first) * PX}px">${fmtMins(m)}</span>`;
    let cols = '';
    for (const day of days) {
      const blocks = commitmentsOn(day).map((x) => {
        const top = (mins(x.start) - first) * PX, h = (mins(x.end) - mins(x.start)) * PX;
        return `<div class="block ${x.kind !== 'class' ? 'meeting' : ''}" style="--c:${slotColor(x)};top:${top}px;height:${h}px" title="${esc(x.name)} ${fmtTime(x.start)}–${fmtTime(x.end)}">` +
          `<b>${esc(x.name)}</b><small>${fmtTime(x.start)} – ${fmtTime(x.end)}${x.where ? ' · ' + esc(x.where) : ''}</small></div>`;
      }).join('');
      const ghost = weekendGhosts(day, first, last).map((g) => `<div class="block ghost ${g.cls}" style="--c:${g.color};top:${(g.start - first) * PX}px;height:${(g.end - g.start) * PX}px" title="${esc(g.title)} ${fmtMins(g.start)}–${fmtMins(g.end)}"><b>${esc(g.title)}</b><small>${fmtMins(g.start)} – ${fmtMins(g.end)}</small></div>`).join('');
      const nowLine = day === dow && nowMins() >= first && nowMins() <= last ? `<div class="now-line" style="top:${(nowMins() - first) * PX}px"></div>` : '';
      cols += `<div class="tt-col ${day === dow ? 'today' : ''}"><div class="tt-head">${DAY_NAMES[day]}${day === dow ? ' <span class="today-tag">today</span>' : ''}</div><div class="tt-body" style="height:${(last - first) * PX}px">${ghost}${blocks}${nowLine}</div></div>`;
    }
    $('timetable').style.setProperty('--cols', days.length);
    $('timetable').innerHTML = `<div class="tt-hours"><div class="tt-head"></div><div class="tt-body" style="height:${(last - first) * PX}px">${hours}</div></div>${cols}`;
    $('schedEmpty').hidden = items.length > 0;

    $('commitList').innerHTML = items.slice().sort((a, b) => a.days[0] - b.days[0] || mins(a.start) - mins(b.start)).map((x) =>
      `<li style="--c:${slotColor(x)}"><span class="dot"></span><span class="mini-text"><b>${esc(x.name)}</b><small>${KINDS[x.kind] || 'Other'} · ${WEEK_ORDER.filter((d) => x.days.includes(d)).map((d) => SHORT_DAYS[d]).join(', ')} · ${fmtTime(x.start)} – ${fmtTime(x.end)}${x.where ? ' · ' + esc(x.where) : ''}</small></span>` +
      `<button type="button" class="remove" data-commit-remove="${x.id}" aria-label="Remove ${esc(x.name)}" title="Remove">&times;</button></li>`).join('') || '<li class="empty">Nothing yet. Add your first class above.</li>';
    if (!$('cColor').dataset.touched) $('cColor').value = PALETTE[items.length % PALETTE.length];
  }

  // Saturday and Sunday on the timetable: the day planner's study window and relax time, as a guide
  function weekendGhosts(day, first, last) {
    if (day !== 0 && day !== 6 && day !== 1) return [];
    const d = new Date(2027, 0, day === 6 ? 23 : day === 0 ? 24 : 25); // a regular Spring week
    const plan = P.build({ date: d, settings: saved.planner.settings, commitments: saved.commitments, focus: [], skip: {}, dayOff: null });
    const out = [];
    for (const b of plan.blocks) {
      let g = null;
      if (b.kind === 'study' || b.kind === 'break' || b.kind === 'longbreak') g = { cls: 'g-study', title: 'Study time + breaks', color: '#b4546f' };
      else if (b.kind === 'free' && b.end - b.start >= 45) g = { cls: 'g-relax', title: 'Relax & recharge', color: '#9a7ac0' };
      else if (b.kind === 'reset') g = { cls: 'g-reset', title: 'Sunday reset', color: '#d9a65a' };
      else if (b.kind === 'chore') g = { cls: 'g-chore', title: `${b.icon || ''} ${b.title}`.trim(), color: '#6fa8a6' };
      if (day === 1 && b.kind !== 'chore') continue;
      if (!g) continue;
      const prev = out[out.length - 1];
      if (prev && prev.cls === g.cls && b.start - prev.end <= 0) { prev.end = b.end; continue; }
      out.push(Object.assign(g, { start: b.start, end: b.end }));
    }
    return out.map((g) => Object.assign(g, { start: Math.max(g.start, first), end: Math.min(g.end, last) })).filter((g) => g.end - g.start >= 20);
  }

  function addCommitment(e) {
    e.preventDefault();
    const name = $('cName').value.trim();
    const days = [...document.querySelectorAll('#cDays input:checked')].map((x) => Number(x.value));
    const start = $('cStart').value, end = $('cEnd').value;
    if (!name) return;
    if (!days.length) { toast('Pick at least one day.'); return; }
    if (!start || !end || mins(end) <= mins(start)) { toast('The end time has to be after the start time.'); return; }
    const id = uid('cm'), kind = $('cKind').value, color = $('cColor').value;
    const c = { id, name, kind, days, start, end, color, where: $('cWhere').value.trim(), created: Date.now() };
    saved.commitments.push(c);
    // A class also becomes something tasks can belong to, in the same colour.
    if (kind === 'class' && !classes().some((x) => x.name.toLowerCase() === name.toLowerCase())) saved.classes.push({ id: 'class-' + id, name, color, full: '', created: Date.now() });
    persist(); refresh(); fillAddSelects();
    $('cName').value = ''; $('cWhere').value = ''; delete $('cColor').dataset.touched;
    document.querySelectorAll('#cDays input').forEach((x) => { x.checked = false; });
    renderSchedule(); toast(`${name} added to your week ✈`);
  }
  function removeCommitment(id) {
    const c = saved.commitments.find((x) => x.id === id);
    if (!c || !confirm(`Remove ${c.name} from your weekly schedule? Tasks for it stay.`)) return;
    saved.commitments = saved.commitments.filter((x) => x.id !== id); saved.removed[id] = Date.now();
    persist(); renderSchedule();
  }

  // ---------- day planner ----------
  const P = window.Planner;
  const BLOCK_ICON = { wake: '☀', meal: '🍽', class: '🎓', event: '📌', study: '📚', break: '☕', longbreak: '🌿', free: '🎈', reset: '🗓', chore: '🧺', winddown: '🌙', sleep: '😴' };
  const BLOCK_LABEL = { wake: 'Morning', meal: 'Meal', class: 'Class', event: 'Commitment', study: 'Study session', break: 'Break', longbreak: 'Long break', free: 'Free time', reset: 'Plan ahead', chore: 'Chore', winddown: 'Wind down', sleep: 'Sleep' };
  const BLOCK_COLOR = { wake: '#d9a65a', meal: '#e0896a', study: '#b4546f', break: '#7fa58c', longbreak: '#7fa58c', free: '#9a7ac0', reset: '#d9a65a', chore: '#6fa8a6', winddown: '#8a7ab8', sleep: '#5a4a7a', class: '#b4546f', event: '#8f86c9' };
  const blockColor = (b) => (b.kind === 'class' || b.kind === 'event' ? b.color : null) || BLOCK_COLOR[b.kind] || '#b4546f';
  const isBreak = (b) => b.kind === 'break' || b.kind === 'longbreak';
  const dayRec = (key) => { const r = saved.planner.days[key] || {}; return { done: r.done || {}, skip: r.skip || {}, updated: r.updated || 0 }; };
  function setDayRec(key, patch) { saved.planner.days[key] = Object.assign(dayRec(key), patch, { updated: Date.now() }); persist(); }

  // The tasks the study sessions are for: exams and quizzes coming up first, then whatever is due soonest.
  function focusFor(date) {
    const w = rawWeekOf(date);
    const soonExam = (t) => isAssess(t) && t.due && daysBetween(date, parseD(t.due)) >= 0 && daysBetween(date, parseD(t.due)) <= 7;
    return TASKS.filter((t) => !t.done && !String(t.c).startsWith('life-') && (t.due ? daysBetween(date, parseD(t.due)) >= -7 && daysBetween(date, parseD(t.due)) <= 10 : t.week === w || t.week === w + 1))
      .sort((a, b) => (soonExam(b) - soonExam(a)) || byDue(a, b)).slice(0, 6)
      .map((t) => ({ id: t.id, title: (isAssess(t) ? 'Prep: ' : '') + t.title, area: areaName(t), color: color(t) }));
  }
  const dayOffFor = (date) => { const k = iso(date); return (DATA.daysOff || []).find((x) => k >= x.from && k <= x.to) || null; };
  const planFor = (date) => P.build({ date, settings: saved.planner.settings, commitments: saved.commitments, focus: focusFor(date), skip: dayRec(iso(date)).skip, dayOff: dayOffFor(date) });

  // A study session opens only after the break before it has been taken.
  function breakBefore(plan, id) {
    const k = plan.blocks.findIndex((b) => b.id === id);
    for (let j = k - 1; j >= 0; j--) {
      const b = plan.blocks[j];
      if (b.kind === 'study') return null;
      if (isBreak(b)) return b;
    }
    return null;
  }

  function renderPlanner() {
    const date = ui.planDate, key = iso(date), plan = planFor(date), rec = dayRec(key), st = plan.stats;
    const isToday = key === iso(today()), now = nowMins();
    $('planDay').textContent = isToday ? 'Today' : fmtLong(date);
    $('planSub').textContent = isToday ? fmtLong(date) : daysBetween(today(), date) === 1 ? 'Tomorrow' : '';
    $('planToday').hidden = isToday;

    const breaks = plan.blocks.filter(isBreak), taken = breaks.filter((b) => rec.done[b.id]).length;
    const studied = plan.blocks.filter((b) => b.kind === 'study' && rec.done[b.id]).reduce((n, b) => n + b.end - b.start, 0);
    const meals = plan.blocks.filter((b) => b.kind === 'meal'), ate = meals.filter((b) => rec.done[b.id]).length;
    const hrs = (m) => (m / 60).toFixed(1).replace('.0', '') + 'h';
    const stat = (v, label, c) => `<div class="stat" style="--c:${c}"><b>${v}</b><span>${label}</span></div>`;
    $('planStats').innerHTML = stat(`${taken}<small> / ${breaks.length}</small>`, 'breaks taken', '#7fa58c') + stat(`${hrs(studied)}<small> / ${hrs(st.study)}</small>`, 'studied', '#b4546f') +
      stat(`${ate}<small> / ${meals.length}</small>`, 'meals', '#e0896a') + stat(hrs(st.sleep), 'of sleep planned', '#5a4a7a');
    const OFF_NOTE = { holiday: 'No classes today. Study is kept to your weekend goal.', vacation: 'Spring vacation: no classes and just a little study to stay warm, in one window with breaks. The rest is yours: rest, travel, see people.', reading: 'No regular classes. Study days, with breaks built in.', finals: 'Regular classes don\u2019t meet this week. Check your exam times and add them in My schedule or as tasks.' };
    $('planOff').hidden = !plan.dayOff;
    $('planOff').innerHTML = plan.dayOff ? `<b>${esc(plan.dayOff.name)}</b> · ${OFF_NOTE[plan.dayOff.kind] || ''}` : '';
    $('planNote').innerHTML = st.short > 0 ? `Your day only had room for ${hrs(st.study)} of your ${hrs(st.goal)} study goal. That's okay: the plan won't take time from sleep, meals or breaks.` : '';

    $('planList').innerHTML = plan.blocks.map((b) => {
      const done = !!rec.done[b.id];
      const state = !isToday ? '' : now >= b.end ? 'past' : now >= b.start ? 'now' : '';
      const checkable = !['free', 'sleep'].includes(b.kind);
      const lockedBy = b.kind === 'study' && !done ? breakBefore(plan, b.id) : null;
      const waiting = lockedBy && !rec.done[lockedBy.id];
      const timerOn = saved.planner.timer && saved.planner.timer.date === key && saved.planner.timer.id === b.id;
      return `<li class="pb k-${b.kind} ${state} ${done ? 'is-done' : ''}" style="--c:${blockColor(b)}">` +
        `<span class="pb-time">${fmtMins(b.start)}<small>${fmtMins(b.end)}</small></span>` +
        (checkable ? `<label class="tick"><input type="checkbox" data-block="${key}|${b.id}" ${done ? 'checked' : ''} aria-label="Done: ${esc(b.title)}"><span aria-hidden="true">✓</span></label>` : `<span class="pb-icon" aria-hidden="true">${b.relax ? "🌸" : BLOCK_ICON[b.kind]}</span>`) +
        `<div class="pb-body"><span class="pb-kind">${checkable ? (b.icon || BLOCK_ICON[b.kind]) + ' ' : ''}${b.relax ? "Relax" : BLOCK_LABEL[b.kind]} · ${b.end - b.start} min${isBreak(b) || b.required ? ' · <b>required</b>' : ''}</span><b class="pb-title">${esc(b.title)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}` +
        (waiting ? '<small class="pb-lock">🔒 Take the break before this first</small>' : '') + (b.breakAfter ? `<small class="pb-after">☕ Break after ${esc(b.breakAfter)}</small>` : '') + '</div>' +
        (b.kind === 'study' && !done ? `<div class="pb-actions">${isToday ? `<button type="button" class="btn small" data-focus="${key}|${b.id}" ${waiting || saved.planner.timer ? 'disabled' : ''}>${timerOn ? 'Running' : 'Start'}</button>` : ''}<button type="button" class="btn ghost small" data-skip="${key}|${b.id}" title="Not today">Skip</button></div>` : '') +
        `</li>`;
    }).join('');
    const skipped = Object.keys(rec.skip).length;
    $('planSkipped').innerHTML = skipped ? `${skipped} study session${skipped === 1 ? '' : 's'} skipped today. <button type="button" class="linkish" data-unskip="${key}">Bring ${skipped === 1 ? 'it' : 'them'} back</button>` : '';
    fillPlanForm(false);
  }

  const SETTING_FIELDS = ['wake', 'wakeWeekend', 'bed', 'windDown', 'breakfast', 'breakfastLen', 'lunch', 'lunchLen', 'dinner', 'dinnerLen', 'session', 'brk', 'longBrk', 'perLong', 'goalWeekday', 'goalWeekend', 'goalVacation', 'satStudy', 'sunStudy', 'sunReset', 'laundry', 'laundryLen', 'mealPrep', 'mealPrepLen'];
  function fillPlanForm(force) {
    const form = $('planForm');
    if (!force && form.contains(document.activeElement)) return;
    const s = P.normalize(saved.planner.settings).s;
    for (const k of SETTING_FIELDS) {
      const el = form.elements[k];
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = !!s[k]; else el.value = k.startsWith('goal') ? s[k] / 60 : s[k];
    }
  }
  function savePlanForm(e) {
    e.preventDefault();
    const form = $('planForm'), next = {};
    for (const k of SETTING_FIELDS) {
      const el = form.elements[k];
      if (!el) continue;
      next[k] = el.type === 'checkbox' ? el.checked : el.type === 'time' ? el.value : k.startsWith('goal') ? Math.round(Number(el.value) * 60) : Number(el.value);
    }
    const { s, notes } = P.normalize(next);
    saved.planner.settings = s; saved.planner.settingsAt = Date.now(); persist();
    fillPlanForm(true); renderPlanner();
    $('planMsg').innerHTML = notes.length ? notes.map((n) => `<span>${esc(n)}</span>`).join('') : '<span class="ok">Saved. Your days are rebuilt around it.</span>';
  }

  function toggleBlock(key, id, on, input) {
    const date = parseD(key), plan = planFor(date), b = plan.blocks.find((x) => x.id === id);
    if (!b) return;
    if (on && b.kind === 'study') {
      const br = breakBefore(plan, id);
      if (br && !dayRec(key).done[br.id]) {
        if (input) input.checked = false;
        toast('Break first. It\u2019s part of the plan, not a reward ☕'); return;
      }
    }
    const done = Object.assign({}, dayRec(key).done);
    if (on) done[id] = true; else delete done[id];
    setDayRec(key, { done });
    if (on && isBreak(b)) toast('Break taken. Nice ✈');
    if (on && b.kind === 'meal') toast('Fuelled up ✈');
    render();
  }
  function skipBlock(key, id) {
    const skip = Object.assign({}, dayRec(key).skip); skip[id] = true;
    setDayRec(key, { skip }); toast('Skipped. The plan shifts the rest of your study around it.'); render();
  }

  // ---------- focus timer: study, then a break you can't skip ----------
  let tickTimer = null;
  function startFocus(key, id) {
    const plan = planFor(parseD(key)), b = plan.blocks.find((x) => x.id === id);
    if (!b || saved.planner.timer) return;
    const k = plan.blocks.indexOf(b), next = plan.blocks.slice(k + 1).find(isBreak);
    saved.planner.timerAt = Date.now();
    saved.planner.timer = { date: key, id, title: b.title, after: b.breakAfter || null, phase: 'study', ends: Date.now() + (b.end - b.start) * 60000, brk: next ? next.end - next.start : plan.settings.brk, brkId: next ? next.id : null, started: Date.now() };
    persist(); render(); tick();
  }
  function toBreak() {
    const tm = saved.planner.timer;
    const done = Object.assign({}, dayRec(tm.date).done); done[tm.id] = true;
    setDayRec(tm.date, { done });
    if (tm.after) {
      // this session runs into a class: its break waits until the class is over
      saved.planner.timer = null; saved.planner.timerAt = Date.now(); persist(); tick(); render();
      toast(`Session done. Head to ${tm.after}; your break is right after it.`); return;
    }
    saved.planner.timerAt = Date.now();
    saved.planner.timer = Object.assign({}, tm, { phase: 'break', ends: Date.now() + tm.brk * 60000, started: Date.now() });
    persist(); render();
  }
  const TIPS = ['Stand up and stretch your arms over your head', 'Refill your water bottle', 'Look at something far away for 20 seconds', 'Step outside for some fresh air', 'Have a snack', 'Roll your shoulders and neck', 'Walk around the room or down the hall', 'Put your phone down too: this break is for your brain'];
  function tick() {
    clearTimeout(tickTimer);
    const tm = saved.planner.timer;
    $('focusBar').hidden = !tm || tm.phase !== 'study';
    $('breakScreen').hidden = !tm || tm.phase === 'study';
    if (!tm) return;
    const left = Math.max(0, tm.ends - Date.now()), mm = Math.floor(left / 60000), ss = Math.floor(left / 1000) % 60;
    const clock = `${mm}:${String(ss).padStart(2, '0')}`;
    if (tm.phase === 'study') {
      $('focusTitle').textContent = tm.title; $('focusClock').textContent = clock;
      if (!left) { toBreak(); notify('Study session done', `Time for a ${tm.brk}-minute break.`); }
    } else if (tm.phase === 'break') {
      $('breakClock').textContent = clock;
      $('breakDone').hidden = left > 0;
      $('breakWait').hidden = left <= 0;
      if (!$('breakTips').dataset.for || $('breakTips').dataset.for !== String(tm.started)) {
        const pick = TIPS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
        $('breakTips').innerHTML = pick.map((t) => `<li>${esc(t)}</li>`).join(''); $('breakTips').dataset.for = String(tm.started);
      }
      if (!left && !tm.rang) { tm.rang = true; saved.planner.timerAt = Date.now(); if (tm.brkId) { const done = Object.assign({}, dayRec(tm.date).done); done[tm.brkId] = true; setDayRec(tm.date, { done }); } else persist(); notify('Break over', 'Back to it when you\u2019re ready.'); render(); }
    }
    tickTimer = setTimeout(tick, 1000);
  }
  function notify(title, body) {
    try { if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') new Notification(title, { body }); } catch (e) { /* not available */ }
  }
  function endBreak() { saved.planner.timer = null; saved.planner.timerAt = Date.now(); persist(); tick(); render(); toast('Rested. Back to it ✈'); }

  // ---------- goals ----------
  function goalPct(g) {
    if (g.achieved) return 100;
    if (!g.steps || !g.steps.length) return 0;
    return Math.round(100 * g.steps.filter((s) => s.done).length / g.steps.length);
  }
  function ring(p, c) {
    const r = 26, C = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" stroke="#efe6d6" stroke-width="8" fill="none"/>` +
      `<circle cx="32" cy="32" r="${r}" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${(C * p / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>` +
      `<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${p}%</text></svg>`;
  }
  function goalCard(g) {
    const p = goalPct(g), c = g.kind === 'academic' ? '#b4546f' : '#e0896a';
    let when = '';
    if (g.date) {
      const diff = daysBetween(today(), parseD(g.date));
      when = `<span class="g-date">🎯 ${fmtShort(parseD(g.date))}${p < 100 ? (diff >= 0 ? ` · ${diff} days to go` : ' · past target') : ''}</span>`;
    }
    return `<article class="goal ${p === 100 ? 'achieved' : ''}" style="--c:${c}">` +
      `<div class="g-top">${ring(p, c)}<div class="g-text"><h3>${esc(g.title)}</h3>${when}${g.why ? `<p class="g-why">“${esc(g.why)}”</p>` : ''}</div>` +
      `<button type="button" class="remove" data-goal-remove="${g.id}" aria-label="Delete goal ${esc(g.title)}" title="Delete goal">&times;</button></div>` +
      `<ul class="steps">${(g.steps || []).map((s) => `<li><label class="check"><input type="checkbox" data-step="${g.id}:${s.id}" ${s.done ? 'checked' : ''}> <span>${esc(s.text)}</span></label><button type="button" class="remove" data-step-remove="${g.id}:${s.id}" aria-label="Remove step">&times;</button></li>`).join('')}</ul>` +
      `<form class="step-form" data-goal="${g.id}"><input placeholder="Add a step toward this goal" maxlength="120" aria-label="New step"><button type="submit" class="btn small ghost">Add step</button></form>` +
      `<label class="check achieved-toggle"><input type="checkbox" data-achieve="${g.id}" ${g.achieved ? 'checked' : ''}> I achieved this goal!</label></article>`;
  }
  function renderGoals() {
    const by = (k) => saved.goals.filter((g) => g.kind === k);
    $('goalsAcademic').innerHTML = by('academic').map(goalCard).join('') || '<p class="empty">No academic goals yet. What do you want to achieve in school?</p>';
    $('goalsPersonal').innerHTML = by('personal').map(goalCard).join('') || '<p class="empty">No personal goals yet. What do you want for yourself?</p>';
  }
  const findGoal = (id) => saved.goals.find((g) => g.id === id);

  // ---------- smart paste ----------
  function renderImport() {
    const sel = $('pasteClass'), keep = sel.value;
    sel.innerHTML = classes().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="__new">+ A new class…</option>';
    if (keep && [...sel.options].some((o) => o.value === keep)) sel.value = keep;
    $('newClassBox').hidden = sel.value !== '__new';
    renderPreview();
  }
  function renderPreview() {
    const p = ui.preview;
    $('previewCard').hidden = !p;
    if (!p) return;
    const n = p.filter((r) => r.include).length;
    $('previewTitle').textContent = `Found ${p.length} line${p.length === 1 ? '' : 's'} · ${n} selected`;
    $('btnImport').textContent = `Add ${n} task${n === 1 ? '' : 's'} to my planner`;
    $('btnImport').disabled = !n;
    $('previewTable').innerHTML = '<thead><tr><th>Add</th><th>Task</th><th>Type</th><th>Date</th><th>Week</th></tr></thead><tbody>' +
      p.map((r, k) => {
        const w = r.date ? rawWeekOf(parseD(r.date)) : null;
        const wk = !r.date ? '<span class="muted">this week</span>' : w < 1 || w > WEEKS ? '<span class="warn">outside semester</span>' : `Week ${w}`;
        return `<tr class="${r.include ? '' : 'off'}"><td><input type="checkbox" data-pv="${k}" data-f="include" ${r.include ? 'checked' : ''} aria-label="Include"></td>` +
          `<td><input data-pv="${k}" data-f="title" value="${esc(r.title)}" aria-label="Task"></td>` +
          `<td><select data-pv="${k}" data-f="type" aria-label="Type">${Object.entries(TYPES).map(([v, l]) => `<option value="${v}" ${v === r.type ? 'selected' : ''}>${l}</option>`).join('')}</select></td>` +
          `<td><input type="date" data-pv="${k}" data-f="date" value="${r.date || ''}" aria-label="Date"></td><td>${wk}</td></tr>`;
      }).join('') + '</tbody>';
  }
  function parsePaste() {
    const text = $('pasteBox').value;
    if (!text.trim()) { toast('Paste a schedule first.'); return; }
    ui.preview = window.SmartPaste.parse(text, { year: START.getFullYear(), startMonth: START.getMonth() + 1 });
    if (!ui.preview.length) { ui.preview = null; toast('I couldn\'t find any tasks in that. Try copying the schedule table.'); }
    renderPreview();
    if (ui.preview) $('previewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function importPreview() {
    let cid = $('pasteClass').value;
    if (cid === '__new') {
      const name = $('newClassName').value.trim();
      if (!name) { toast('Give the new class a name first.'); $('newClassName').focus(); return; }
      cid = uid('class');
      saved.classes.push({ id: cid, name, color: $('newClassColor').value, full: '' });
    }
    let added = 0, skipped = 0;
    const now = Date.now();
    ui.preview.filter((r) => r.include && r.title.trim()).forEach((r, k) => {
      let week = currentWeek();
      if (r.date) { const w = rawWeekOf(parseD(r.date)); if (w < 1 || w > WEEKS) { skipped++; return; } week = w; }
      const t = { id: uid('my'), created: now + k, title: r.title.trim(), c: cid, type: r.type, week };
      if (r.date) t.due = r.date;
      saved.custom.push(t); added++;
    });
    persist(); refresh();
    ui.preview = null; $('pasteBox').value = ''; $('newClassName').value = '';
    toast(`Added ${added} task${added === 1 ? '' : 's'}` + (skipped ? ` (${skipped} outside the semester were skipped)` : '') + ' ✈');
    go('#home');
  }

  // ---------- markup helpers ----------
  const color = (t) => (area(t.c) || { color: '#b4546f' }).color;
  const areaName = (t) => (area(t.c) || { name: 'Other' }).name;
  function pills(t) {
    return (t.type === 'exam' ? '<span class="pill exam">Exam</span>' : t.type === 'quiz' ? '<span class="pill quiz">Quiz</span>' : '') + (t.high && t.type !== 'exam' ? '<span class="pill high">Big</span>' : '');
  }
  function dueText(t) {
    if (!t.due) return `week ${t.week}`;
    const diff = daysBetween(today(), parseD(t.due));
    if (t.done) return fmtDay(parseD(t.due));
    if (diff === 0) return 'today';
    if (diff === 1) return 'tomorrow';
    if (diff < 0) return `${-diff} day${diff === -1 ? '' : 's'} late`;
    if (diff <= 7) return `in ${diff} days`;
    return fmtDay(parseD(t.due));
  }
  function byDue(a, b) {
    const da = a.due ? parseD(a.due) : addDays(weekStart(a.week), 6), db = b.due ? parseD(b.due) : addDays(weekStart(b.week), 6);
    return da - db || a.order - b.order;
  }
  function taskSort(a, b) { return (a.done - b.done) || (isAssess(b) - isAssess(a)) || (!!b.high - !!a.high) || a.order - b.order; }
  function taskItem(t) {
    return `<li class="task ${t.done ? 'is-done' : ''} ${t.type} ${isLate(t) ? 'late' : ''}" style="--c:${color(t)}">` +
      `<label class="tick"><input type="checkbox" data-toggle="${t.id}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(t.title)}"><span aria-hidden="true">✓</span></label>` +
      `<div class="task-body"><span class="task-title">${pills(t)}${esc(t.title)}</span>` +
      `<span class="task-meta"><span class="tag">${esc(areaName(t))}</span>${TYPES[t.type] || 'Task'}${isLate(t) ? ' · <b>' + dueText(t) + '</b>' : ''}</span>` +
      (t.notes ? `<span class="task-notes">${esc(t.notes)}</span>` : '') + `</div>` +
      `<button type="button" class="remove" data-remove="${t.id}" aria-label="Remove ${esc(t.title)}" title="Remove">&times;</button></li>`;
  }
  function assessItem(t) {
    const when = t.due ? parseD(t.due) : null;
    const diff = when ? daysBetween(today(), when) : null;
    const count = t.done ? 'Done ✓' : when ? (diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff < 0 ? 'Past' : `${diff} days`) : `Week ${t.week}`;
    return `<li><a class="assess ${t.type} ${t.done ? 'is-done' : ''}" href="#week-${t.week}" style="--c:${color(t)}">` +
      `<span class="countdown ${diff != null && diff >= 0 && diff <= 3 && !t.done ? 'soon' : ''}">${count}</span>` +
      `<span class="mini-text"><b>${esc(t.title)}</b><small><span class="pill ${t.type}">${TYPES[t.type]}</span>${esc(areaName(t))}${when ? ' · ' + fmtDay(when) : ''}</small></span></a></li>`;
  }

  // ---------- actions ----------
  function setDone(id, on) {
    const before = TASKS.find((t) => t.id === id);
    if (!before) return;
    const w = before.week, wasComplete = weekDone(w);
    saved.done[id] = on; saved.doneAt[id] = Date.now(); persist(); refresh();
    if (on) ui.flash = { week: w, id };
    render();
    if (on && !wasComplete && weekDone(w)) celebrate(w);
    else if (on) {
      const left = tasksIn(w).filter((t) => !t.done).length;
      toast(left ? `New piece uncovered! ${left} to go this week ✈` : 'Done!');
    }
  }
  function celebrate(w) {
    const finished = TASKS.every((t) => t.done);
    $('celebrateEyebrow').textContent = finished ? 'Semester complete' : `Week ${w} complete`;
    $('celebrateTitle').textContent = finished ? 'You went all the way around the world!' : `Welcome to ${S.themeName(w - 1, WEEKS)}`;
    $('celebratePic').innerHTML = S.render({ weeks: WEEKS, from: w - 1, to: w - 1, seed: SEED });
    $('celebrate').hidden = false;
    $('celebrate').dataset.finished = finished ? '1' : '';
    confetti($('celebrate'));
  }
  function confetti(box) {
    box.querySelectorAll('.confetti').forEach((e) => e.remove());
    for (let k = 0; k < 60; k++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = ['✈', '★', '●', '✦'][k % 4];
      s.style.left = Math.random() * 100 + 'vw';
      s.style.color = ['#b4546f', '#e0896a', '#d9a65a', '#8f86c9', '#f2b8c6', '#6fa8a6'][k % 6];
      s.style.fontSize = 14 + Math.random() * 18 + 'px';
      s.style.animationDelay = Math.random() * 0.7 + 's';
      s.style.animationDuration = 2 + Math.random() * 1.6 + 's';
      box.appendChild(s);
    }
  }
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function addTask(e) {
    e.preventDefault();
    const title = $('fTitle').value.trim();
    if (!title) return;
    const due = $('fDue').value || null;
    let week = ui.week;
    if (due) {
      const raw = rawWeekOf(parseD(due));
      if (raw < 1 || raw > WEEKS) { toast('That date is outside the semester.'); return; }
      week = raw;
    }
    const t = { id: uid('my'), created: Date.now(), title, c: $('fCat').value, type: $('fType').value, week };
    if (due) t.due = due;
    saved.custom.push(t); persist(); refresh();
    $('fTitle').value = ''; $('fDue').value = '';
    if (week !== ui.week) { toast(`Added to week ${week}`); go('#week-' + week); } else { toast('Added! A new piece is hiding in the picture.'); render(); }
  }
  function removeTask(id) {
    const t = TASKS.find((x) => x.id === id);
    if (!t || !confirm(`Remove "${t.title}"?`)) return;
    if (t.custom) { saved.custom = saved.custom.filter((x) => x.id !== id); saved.removed[id] = Date.now(); }
    else saved.hidden.push(id);
    delete saved.done[id];
    persist(); refresh(); render();
  }
  let reflTimer;
  function saveReflection(patch) {
    const w = ui.week;
    saved.reflections[w] = Object.assign({}, saved.reflections[w], patch, { updated: Date.now() });
    persist();
    $('rSaved').textContent = 'Saved ✓';
  }

  function downloadPicture() {
    const svg = S.render({ weeks: WEEKS, from: 0, to: WEEKS - 1, reveal: (i) => revealFor(i, false), seed: SEED });
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = WEEKS * S.W * 2; c.height = S.H * 2;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b); a.download = 'my-spring-2027-trip.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    };
    img.src = url;
  }

  // ---------- events ----------
  function fillAddSelects() {
    $('fCat').innerHTML = '<optgroup label="School">' + classes().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '</optgroup>' +
      '<optgroup label="Life">' + [DATA.courses.find((c) => c.id === 'club')].filter(Boolean).concat(LIFE).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '</optgroup>';
    $('fType').innerHTML = Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('fType').value = 'study';
  }
  fillAddSelects();
  $('fCat').addEventListener('change', (e) => { $('fType').value = String(e.target.value).startsWith('life-') || e.target.value === 'club' ? 'errand' : 'study'; });

  document.addEventListener('change', (e) => {
    const d = e.target.dataset || {};
    if (d.toggle) setDone(d.toggle, e.target.checked);
    else if (d.block) { const [k, id] = d.block.split('|'); toggleBlock(k, id, e.target.checked, e.target); }
    else if (d.step) {
      const [gid, sid] = d.step.split(':'); const g = findGoal(gid); const st = g && g.steps.find((s) => s.id === sid);
      if (st) { st.done = e.target.checked; g.updated = Date.now(); const was = g.done100; persist(); renderGoals(); if (goalPct(g) === 100 && !was) { g.done100 = true; persist(); toast('Goal complete! So proud of you ✈'); } }
    } else if (d.achieve) {
      const g = findGoal(d.achieve); if (g) { g.achieved = e.target.checked; g.updated = Date.now(); persist(); renderGoals(); if (g.achieved) { toast('Goal achieved! ✈'); confetti(document.body); setTimeout(() => document.querySelectorAll('body > .confetti').forEach((x) => x.remove()), 4000); } }
    } else if (d.pv != null) {
      const r = ui.preview[Number(d.pv)];
      r[d.f] = d.f === 'include' ? e.target.checked : e.target.value || (d.f === 'date' ? null : '');
      if (d.f === 'title') return;
      renderPreview();
    } else if (e.target.id === 'pasteClass') $('newClassBox').hidden = e.target.value !== '__new';
  });
  document.addEventListener('input', (e) => { const d = e.target.dataset || {}; if (d.pv != null && d.f === 'title') ui.preview[Number(d.pv)].title = e.target.value; });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'songSearch') { e.preventDefault(); const q = $('songQ').value.trim(); if (q) searchSongs(q); return; }
    if (e.target.id === 'songManual') { e.preventDefault(); const tt = $('songT').value.trim(); if (tt) setSong({ title: tt, artist: $('songA').value.trim(), album: '', art: '', preview: '', link: '' }); return; }
    const f = e.target.closest('.step-form');
    if (!f) return;
    e.preventDefault();
    const inp = f.querySelector('input'), text = inp.value.trim(), g = findGoal(f.dataset.goal);
    if (!text || !g) return;
    g.steps = g.steps || []; g.steps.push({ id: uid('s'), text, done: false }); g.updated = Date.now(); persist(); renderGoals();
    const again = document.querySelector(`.step-form[data-goal="${g.id}"] input`); if (again) again.focus();
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    const d = t.closest('[data-done]'); if (d) setDone(d.dataset.done, true);
    const pv = t.closest('[data-preview]'); if (pv) playPreview(pv);
    const pk = t.closest('[data-pick]'); if (pk) pickSong(Number(pk.dataset.pick));
    if (t.closest('#songManualBtn')) { songUi.manual = true; renderSong(ui.week); $('songT').focus(); }
    if (t.closest('#songChange')) { const sg = (saved.reflections[ui.week] || {}).song; songUi.changing = true; songUi.results = null; renderSong(ui.week); const q = $('songQ'); if (q && sg) { q.value = `${sg.title} ${sg.artist || ''}`.trim(); q.focus(); } }
    if (t.closest('#songCancel')) { songUi.changing = false; songUi.results = null; songUi.manual = false; songUi.msg = ''; renderSong(ui.week); }
    if (t.closest('#songRemove') && confirm('Remove this week\u2019s song?')) { if (player) player.pause(); saveReflection({ song: null }); songUi.changing = false; renderSong(ui.week); renderWeekTabs(); }
    const fo = t.closest('[data-focus]'); if (fo && !fo.disabled) { const [k, id] = fo.dataset.focus.split('|'); startFocus(k, id); }
    const sk = t.closest('[data-skip]'); if (sk) { const [k, id] = sk.dataset.skip.split('|'); skipBlock(k, id); }
    const us = t.closest('[data-unskip]'); if (us) { setDayRec(us.dataset.unskip, { skip: {} }); render(); }
    const cr = t.closest('[data-commit-remove]'); if (cr) removeCommitment(cr.dataset.commitRemove);
    const r = t.closest('[data-remove]'); if (r) removeTask(r.dataset.remove);
    const m = t.closest('[data-mood]'); if (m) { saveReflection({ mood: Number(m.dataset.mood) }); renderReflection(ui.week); renderWeekTabs(); }
    const p = t.closest('[data-prod]'); if (p) { saveReflection({ prod: Number(p.dataset.prod) }); renderReflection(ui.week); }
    const sh = t.closest('[data-show]'); if (sh) { ui.show = sh.dataset.show; render(); }
    const gr = t.closest('[data-goal-remove]');
    if (gr && confirm('Delete this goal?')) { saved.goals = saved.goals.filter((g) => g.id !== gr.dataset.goalRemove); saved.removed[gr.dataset.goalRemove] = Date.now(); persist(); renderGoals(); }
    const sr = t.closest('[data-step-remove]');
    if (sr) { const [gid, sid] = sr.dataset.stepRemove.split(':'); const g = findGoal(gid); if (g) { g.steps = g.steps.filter((s) => s.id !== sid); g.updated = Date.now(); persist(); renderGoals(); } }
  });
  $('rWent').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ went: e.target.value }), 400); });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'songWhy') return;
    clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…';
    const why = e.target.value;
    reflTimer = setTimeout(() => { const sg = (saved.reflections[ui.week] || {}).song; if (sg) saveReflection({ song: Object.assign({}, sg, { why }) }); }, 400);
  });
  $('rBetter').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ better: e.target.value }), 400); });
  $('prevWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week - 1)));
  $('nextWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week + 1)));
  $('hideDone').addEventListener('change', (e) => { ui.hideDone = e.target.checked; render(); });
  $('addForm').addEventListener('submit', addTask);
  $('goalForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('gTitle').value.trim();
    if (!title) return;
    saved.goals.push({ id: uid('goal'), title, kind: $('gKind').value, date: $('gDate').value || null, why: $('gWhy').value.trim(), steps: [], created: Date.now() });
    persist();
    $('gTitle').value = ''; $('gDate').value = ''; $('gWhy').value = '';
    renderGoals(); toast('Goal added. You\'ve got this ✈');
  });
  $('btnParse').addEventListener('click', parsePaste);
  $('commitForm').addEventListener('submit', addCommitment);
  $('cColor').addEventListener('input', () => { $('cColor').dataset.touched = '1'; });
  $('planForm').addEventListener('submit', savePlanForm);
  $('planPrev').addEventListener('click', () => { ui.planDate = addDays(ui.planDate, -1); renderPlanner(); });
  $('planNext').addEventListener('click', () => { ui.planDate = addDays(ui.planDate, 1); renderPlanner(); });
  $('planToday').addEventListener('click', () => { ui.planDate = today(); renderPlanner(); });
  $('focusStop').addEventListener('click', () => { if (confirm('End this session now? Your break starts right away.')) toBreak(); });
  $('breakDone').addEventListener('click', endBreak);
  $('planNotify').addEventListener('click', () => { if ('Notification' in window) Notification.requestPermission().then((p) => toast(p === 'granted' ? 'You\u2019ll get a heads-up when a session or break ends.' : 'Notifications are off for this site.')); });
  $('btnImport').addEventListener('click', importPreview);
  $('btnDownload').addEventListener('click', downloadPicture);
  $('celebrateClose').addEventListener('click', () => { $('celebrate').hidden = true; if ($('celebrate').dataset.finished) go('#home'); });

  // Keep every open tab in step: when another tab saves, reload what it saved and redraw.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE || !e.newValue) return;
    try {
      const fresh = JSON.parse(e.newValue);
      Object.keys(saved).forEach((k) => delete saved[k]);
      Object.assign(saved, BLANK(), fresh);
      refresh(); render(); tick();
    } catch (err) { /* ignore a bad write */ }
  });

  // ---------- sync between devices ----------
  const SYNC_LABEL = { signedOut: 'Sync', syncing: 'Syncing…', synced: 'Synced', offline: 'Offline', error: 'Sync problem' };
  function showSync(stateName, detail) {
    const P = window.PBPSync;
    const on = P && P.isReady();
    $('btnSync').hidden = !on;
    if (!on) return;
    $('btnSync').dataset.state = stateName;
    $('syncLabel').textContent = SYNC_LABEL[stateName] || 'Sync';
    const signedIn = stateName !== 'signedOut';
    $('syncOut').hidden = signedIn; $('syncIn').hidden = !signedIn;
    $('syncState').textContent = stateName === 'synced' ? 'Everything is saved online.' : stateName === 'syncing' ? 'Saving…'
      : stateName === 'offline' ? 'You\'re offline. Changes are saved here and will sync when you\'re back online.'
      : stateName === 'error' ? 'Couldn\'t reach the sync service' + (detail ? ' (' + detail + ')' : '') + '. Changes are still saved here.' : '';
  }
  const openSync = () => { $('syncMsg').textContent = ''; $('syncDialog').hidden = false; };
  const closeSync = () => { $('syncDialog').hidden = true; };
  async function doAuth(kind) {
    const pass = $('syncPass').value;
    if (pass.length < 8) { $('syncMsg').textContent = 'Enter your sync passphrase.'; return; }
    $('syncMsg').textContent = 'Connecting…';
    try {
      await window.PBPSync.signIn(pass);
      $('syncPass').value = ''; $('syncMsg').textContent = '';
      closeSync(); toast('Connected! Do the same on your other devices ✈');
    } catch (err) { $('syncMsg').textContent = (err && err.message) || 'Something went wrong. Try again.'; }
  }
  $('btnSync').addEventListener('click', openSync);
  $('syncClose').addEventListener('click', closeSync);
  $('syncDialog').addEventListener('click', (e) => { if (e.target === $('syncDialog')) closeSync(); });
  $('syncForm').addEventListener('submit', (e) => { e.preventDefault(); doAuth('in'); });
  $('syncNowBtn').addEventListener('click', () => window.PBPSync.syncNow());
  $('syncSignOut').addEventListener('click', async () => { await window.PBPSync.signOut(); toast('Disconnected. Your progress stays on this device.'); });
  if (window.PBPSync) window.PBPSync.init({ getState: () => JSON.parse(JSON.stringify(saved)), setState: applyState, onStatus: showSync });

  readHash();
  render();
  tick();
  // Keep the "now" markers on today's plan moving.
  setInterval(() => { if (ui.view === 'home') renderToday(); else if (ui.view === 'planner' && !$('planForm').contains(document.activeElement)) renderPlanner(); }, 60000);
})();
