/* Around the World: day planner.
 * Builds one day's plan from the weekly commitments (classes, work, clubs),
 * the meal and sleep times, and the study goal. Study is always split into
 * short sessions, and every session is followed by a break that can't be
 * removed. The limits below can't be switched off, only adjusted.
 */
(function (global) {
  'use strict';

  const LIMITS = {
    minSleep: 7 * 60,      // at least 7 hours between lights out and waking up
    minBreak: 10,          // a break is never shorter than 10 minutes...
    breakRatio: 5,         // ...or shorter than a fifth of the study session
    minSession: 25,
    maxSession: 60,        // no study session longer than an hour
    minLongBreak: 20,
    maxPerLong: 4,         // a long break after at most 4 sessions in a row
    minWindDown: 30,       // screens down and no studying before bed
    maxGoal: 6 * 60,       // no more than 6 hours of planned study in a day
    minMeal: 20,
  };

  const DEFAULTS = () => ({
    wake: '07:00', wakeWeekend: '07:30', bed: '23:00', windDown: 60, morning: 30,
    breakfast: '08:00', breakfastLen: 30, lunch: '12:30', lunchLen: 45, dinner: '18:30', dinnerLen: 45,
    session: 50, brk: 10, longBrk: 30, perLong: 3,
    goalWeekday: 180, goalWeekend: 120, goalVacation: 60, buffer: 10,
    satStudy: '09:30', sunStudy: '13:30', sunReset: true,
    laundry: '14:00', laundryLen: 90, mealPrep: '16:30', mealPrepLen: 90,
  });

  const mins = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
  const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Bring settings back inside the limits. Returns { s, notes } where notes says what was changed.
  function normalize(input) {
    const s = Object.assign(DEFAULTS(), input || {});
    const notes = [];
    for (const k of ['windDown', 'morning', 'breakfastLen', 'lunchLen', 'dinnerLen', 'session', 'brk', 'longBrk', 'perLong', 'goalWeekday', 'goalWeekend', 'buffer']) s[k] = Number(s[k]) || DEFAULTS()[k];
    s.goalVacation = s.goalVacation === 0 || s.goalVacation === '0' ? 0 : Number(s.goalVacation) || DEFAULTS().goalVacation;
    // wake is for Monday to Friday, wakeWeekend for Saturday and Sunday; both need 7 hours of sleep
    for (const w of [s.wake, s.wakeWeekend]) {
      const sleep = (mins(w) - mins(s.bed) + 1440) % 1440;
      if (sleep < LIMITS.minSleep) {
        s.bed = hhmm(mins(w) - LIMITS.minSleep);
        notes.push(`Sleep can't be under 7 hours, so lights out moved to ${s.bed}.`);
      }
    }
    if (s.session > LIMITS.maxSession) { s.session = LIMITS.maxSession; notes.push('Study sessions are capped at 60 minutes.'); }
    if (s.session < LIMITS.minSession) s.session = LIMITS.minSession;
    const minBrk = Math.max(LIMITS.minBreak, Math.ceil(s.session / LIMITS.breakRatio));
    if (s.brk < minBrk) { s.brk = minBrk; notes.push(`A ${s.session}-minute session needs at least a ${minBrk}-minute break.`); }
    if (s.longBrk < Math.max(LIMITS.minLongBreak, s.brk)) { s.longBrk = Math.max(LIMITS.minLongBreak, s.brk); notes.push(`Long breaks are at least ${s.longBrk} minutes.`); }
    if (s.perLong > LIMITS.maxPerLong) { s.perLong = LIMITS.maxPerLong; notes.push('You get a long break after 4 sessions at the most.'); }
    if (s.perLong < 1) s.perLong = 1;
    if (s.windDown < LIMITS.minWindDown) { s.windDown = LIMITS.minWindDown; notes.push('Wind-down before bed is at least 30 minutes.'); }
    for (const k of ['goalWeekday', 'goalWeekend', 'goalVacation']) if (s[k] > LIMITS.maxGoal) { s[k] = LIMITS.maxGoal; notes.push('Daily study is capped at 6 hours. Rest is part of the plan.'); }
    for (const k of ['breakfastLen', 'lunchLen', 'dinnerLen']) if (s[k] < LIMITS.minMeal) { s[k] = LIMITS.minMeal; notes.push('Meals get at least 20 minutes.'); }
    s.laundryLen = clamp(Number(s.laundryLen) || 90, 30, 180);
    s.mealPrepLen = clamp(Number(s.mealPrepLen) || 90, 30, 180);
    for (const k of ['satStudy', 'sunStudy', 'laundry', 'mealPrep']) if (!/^\d\d:\d\d$/.test(String(s[k]))) s[k] = DEFAULTS()[k];
    s.sunReset = s.sunReset !== false && s.sunReset !== 'false';
    s.buffer = clamp(s.buffer, 0, 30); s.morning = clamp(s.morning, 0, 90);
    return { s, notes: [...new Set(notes)] };
  }

  const overlaps = (a, b) => a.start < b.end && b.start < a.end;

  /* build(o)
   *  o.date        Date for the day
   *  o.settings    planner settings (normalized here)
   *  o.commitments [{ id, name, kind, days:[0..6], start:'HH:MM', end:'HH:MM', color }]
   *  o.focus       tasks to study, most urgent first: [{ id, title, area, color }]
   *  o.skip        { blockId: true } blocks turned off for this day (meals and breaks can't be)
   *  o.dayOff      optional { name, kind }: a day with no regular classes. kind is
   *                'holiday' (weekend study goal), 'vacation' (spring break study goal, 1 hour),
   *                'reading' or 'finals' (weekday study goal, since study is the point)
   * Returns { blocks, stats, settings }
   */
  function build(o) {
    const s = normalize(o.settings).s;
    const dow = o.date.getDay();
    const weekend = dow === 0 || dow === 6;
    const wake = mins(weekend ? s.wakeWeekend : s.wake);
    let bed = mins(s.bed);
    if (bed <= wake) bed += 1440; // after midnight
    const quiet = bed - s.windDown;
    const blocks = [];
    const push = (b) => { b.id = b.id || b.kind + '-' + hhmm(b.start).replace(':', ''); blocks.push(b); return b; };

    push({ kind: 'wake', start: wake, end: wake + s.morning, title: 'Wake up & get ready', sub: 'Water, light, a slow start', locked: true });
    const off = o.dayOff || null;
    for (const c of o.commitments || []) {
      if (off && c.kind === 'class') continue;
      if (!(c.days || []).includes(dow)) continue;
      push({ id: 'c-' + c.id, kind: c.kind === 'class' ? 'class' : 'event', start: mins(c.start), end: mins(c.end), title: c.name, sub: c.where || '', color: c.color, ref: c.id, locked: true });
    }
    const fixed = () => blocks.slice().sort((a, b) => a.start - b.start);

    // meals: keep the chosen time when it's free, otherwise slide to the nearest free spot
    for (const [key, label, lenKey] of [['breakfast', 'Breakfast', 'breakfastLen'], ['lunch', 'Lunch', 'lunchLen'], ['dinner', 'Dinner', 'dinnerLen']]) {
      const len = s[lenKey], want = mins(s[key]);
      // breakfast may overlap getting ready; nothing else can be double-booked
      const free = (st) => st >= wake && st + len <= quiet && !blocks.some((b) => (b.kind !== 'wake' || key !== 'breakfast') && overlaps(b, { start: st, end: st + len }));
      let at = null;
      for (let d = 0; d <= 300 && at == null; d += 5) {
        if (free(want + d)) at = want + d; else if (free(want - d)) at = want - d;
      }
      const moved = at != null && at !== want;
      if (at == null) at = want;
      push({ id: 'meal-' + key, kind: 'meal', start: at, end: at + len, title: label, sub: moved ? `Moved from ${hhmm(want)} to fit your day` : 'Sit down, step away from the screen', locked: true });
    }
    // Monday laundry day: required, can't be skipped. It stays at its time when free,
    // otherwise slides to the nearest open spot so study and meals fit around it.
    const chore = (id, wantAt, len, block) => {
      const want = mins(wantAt);
      const ok = (st) => st >= wake + s.morning && st + len <= quiet && !blocks.some((b) => overlaps(b, { start: st, end: st + len }));
      let at = null;
      for (let d = 0; d <= 360 && at == null; d += 5) { if (ok(want + d)) at = want + d; else if (ok(want - d)) at = want - d; }
      if (at != null) push(Object.assign({ id, kind: 'chore', start: at, end: at + len, locked: true }, block));
    };
    const away = off && off.kind === 'vacation';
    if (dow === 1 && !away) chore('laundry-mon', s.laundry, s.laundryLen, { title: 'Laundry day', icon: '🧺', sub: 'Start a load, swap it to the dryer, fold and put it all away. Not optional!', required: true });
    // Sunday meal prep: required every Sunday, like laundry. During spring vacation it's left out,
    // except on the vacation's last day, when Jordan is back at school and preps for the week.
    const isoDay = `${o.date.getFullYear()}-${String(o.date.getMonth() + 1).padStart(2, '0')}-${String(o.date.getDate()).padStart(2, '0')}`;
    const backAtSchool = away && off.to === isoDay;
    if (dow === 0 && (!away || backAtSchool)) chore('mealprep-sun', s.mealPrep, s.mealPrepLen, { title: 'Meal prep', icon: '🥗', sub: 'Cook a couple of things for the week, portion out lunches, wash fruit and veg. Not optional!', required: true });
    push({ kind: 'winddown', start: quiet, end: bed, title: 'Wind down', sub: 'No studying or screens. Stretch, read, get ready for bed', locked: true });
    push({ kind: 'sleep', start: bed, end: bed + 30, title: 'Lights out', sub: `${((wake + 1440 - bed % 1440) % 1440 / 60).toFixed(1).replace('.0', '')} hours until you wake up`, locked: true });

    // study fills the free gaps, always as session + break pairs
    const goal = off && off.kind === 'vacation' ? s.goalVacation : off && off.kind === 'holiday' ? s.goalWeekend : weekend ? s.goalWeekend : s.goalWeekday;
    let studied = 0, inRow = 0, k = 0;
    const sorted = fixed();
    const gaps = [];
    let cursor = wake + s.morning;
    for (const b of sorted) {
      if (b.kind === 'wake') continue;
      if (b.start > cursor) gaps.push([cursor, Math.min(b.start, quiet), b]);
      cursor = Math.max(cursor, b.end + (b.kind === 'class' || b.kind === 'event' ? s.buffer : 0));
    }
    const focus = (o.focus || []).slice();
    const skip = o.skip || {};
    // When the last session before a class would end in a break right before it, the
    // session runs up to the class and its break comes straight after the class instead.
    let resumeAt = 0;
    const freeAt = (from, len) => {
      for (let st = from; st < from + 180; st += 5) if (!blocks.some((b) => b.kind !== 'wake' && overlaps(b, { start: st, end: st + len }))) return st;
      return from;
    };
    // Weekends and holidays: study happens in one set window (Saturday morning, Sunday
    // afternoon by default), so the rest of the day is protected time to relax.
    const relaxDay = weekend || (off && (off.kind === 'holiday' || off.kind === 'vacation'));
    const windowAt = weekend || (off && (off.kind === 'holiday' || off.kind === 'vacation')) ? mins(dow === 0 ? s.sunStudy : s.satStudy) : 0;
    // On those days the goal is split into even sessions (2 hours of 50-minute sessions
    // becomes 3 x 40) so the window ends cleanly instead of with a short leftover.
    const sessLen = relaxDay && goal > 0 ? Math.min(s.session, Math.ceil(goal / Math.ceil(goal / s.session) / 5) * 5) : s.session;
    for (const [g0, g1, gb] of gaps) {
      let t = Math.max(g0, resumeAt, windowAt);
      if (g1 - t < LIMITS.minSession) continue;
      const endsAtClass = gb && (gb.kind === 'class' || gb.kind === 'event') && gb.start === g1;
      while (goal - studied >= 15) {
        const room = g1 - t;
        const longNext = inRow + 1 >= s.perLong;
        const brk = longNext ? s.longBrk : s.brk;
        let len = Math.min(sessLen, goal - studied, room - brk);
        let after = null;
        if (endsAtClass && room - (Math.max(len, 0) + brk) < LIMITS.minSession) {
          const full = Math.min(s.session, goal - studied, room);
          if (full >= Math.min(LIMITS.minSession, goal - studied)) { len = full; after = gb; }
        }
        if (len < Math.min(LIMITS.minSession, goal - studied)) break;
        const id = 'study-' + hhmm(t).replace(':', '');
        if (skip[id]) { t += len + (after ? 0 : brk); if (after) break; continue; }
        const task = focus.length ? focus[k % focus.length] : null;
        push({ id, kind: 'study', start: t, end: t + len, title: task ? task.title : 'Study session', sub: task ? task.area : 'Review notes, catch up, or get ahead', color: task ? task.color : null, task: task ? task.id : null, minutes: len, breakAfter: after ? after.title : null });
        const bs = after ? freeAt(after.end, brk) : t + len;
        push({ kind: longNext ? 'longbreak' : 'break', start: bs, end: bs + brk, title: longNext ? 'Long break' : 'Break', sub: after ? `Right after ${after.title}. ` + (longNext ? 'Go outside, have a snack, move around' : 'Stand up, drink water, look away from the screen') : longNext ? 'Go outside, have a snack, move around' : 'Stand up, drink water, look away from the screen', locked: true });
        studied += len; k++;
        inRow = longNext ? 0 : inRow + 1;
        if (after) { resumeAt = bs + brk; t = g1; break; }
        t += len + brk;
      }
      if (t > g0) inRow = 0; // a class or meal in between counts as rest
    }

    // Sunday evening: a short reset to look at the week ahead (not study, no break needed)
    if (dow === 0 && s.sunReset && !(off && off.kind === 'vacation')) {
      const dinner = blocks.find((b) => b.id === 'meal-dinner');
      let at = null;
      for (let st = dinner ? dinner.end : 19 * 60; st + 20 <= quiet && at == null; st += 5) if (!blocks.some((b) => overlaps(b, { start: st, end: st + 20 }))) at = st;
      if (at != null) push({ id: 'reset-sun', kind: 'reset', start: at, end: at + 20, title: 'Sunday reset', sub: 'Look over next week, pack your bag, pick tomorrow\u2019s outfit' });
    }

    // name the leftover time so it's visibly yours; on weekends it's protected relaxation
    const RELAX = ['A slow coffee, a walk, a show you love', 'See friends, call home, go outside', 'Nap, read for fun, do nothing at all', 'Get outside: a walk, the gym, the sun', 'Something creative, a playlist, a long shower'];
    const all = blocks.slice().sort((a, b) => a.start - b.start);
    let c2 = wake, ri = dow;
    const free = [];
    for (const b of all) {
      if (b.start - c2 >= 30 && c2 < quiet) free.push(relaxDay
        ? { kind: 'free', relax: true, start: c2, end: Math.min(b.start, quiet), title: 'Relax & recharge', sub: RELAX[ri++ % RELAX.length] + '. No studying, this time is protected', locked: true }
        : { kind: 'free', start: c2, end: Math.min(b.start, quiet), title: 'Free time', sub: 'Yours. Friends, a walk, a nap, nothing at all', locked: true });
      c2 = Math.max(c2, b.end);
    }
    free.forEach(push);

    blocks.sort((a, b) => a.start - b.start || (a.kind === 'sleep') - (b.kind === 'sleep'));
    const sum = (kinds) => blocks.filter((b) => kinds.includes(b.kind)).reduce((n, b) => n + b.end - b.start, 0);
    return {
      blocks,
      settings: s,
      dayOff: off,
      stats: {
        goal, study: sum(['study']), rest: sum(['break', 'longbreak']), free: sum(['free']), relax: relaxDay,
        sleep: (wake + 1440 - (bed % 1440)) % 1440, breaks: blocks.filter((b) => b.kind === 'break' || b.kind === 'longbreak').length,
        short: goal - sum(['study']) >= 15 ? goal - sum(['study']) : 0,
      },
    };
  }

  global.Planner = { build, normalize, DEFAULTS, LIMITS, mins, hhmm };
})(window);
