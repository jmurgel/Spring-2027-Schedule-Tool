/* Around the World: sync progress between devices through a Cloudflare Worker.
 *
 * Everything still saves in this browser first (localStorage). When signed in,
 * each change is merged with the copy saved online, so a phone and a laptop
 * end up with the same check-marks, tasks, schedule, day plans, reflections and goals.
 *
 * Merging rule: for each item, the most recent change wins. Nothing is lost
 * when two devices change different things.
 *
 * The Worker (tools/cloudflare-worker.js) keeps one copy online, locked with
 * a passphrase. Its address goes in js/sync-config.js; the passphrase is typed
 * once on each device and kept only in that browser. Without an address, the
 * Sync button stays hidden and the app works exactly as before.
 */
(function () {
  'use strict';

  const DEFAULTS = () => ({ done: {}, doneAt: {}, custom: [], hidden: [], reflections: {}, goals: [], classes: [], removed: {}, commitments: [], planner: {} });

  // ---------- merging two saved copies ----------
  const stamp = (x) => (x && (x.updated || x.created)) || 0;
  function mergeById(a, b, removed) {
    const map = new Map();
    for (const x of (a || []).concat(b || [])) {
      if (!x || !x.id) continue;
      const have = map.get(x.id);
      if (!have || stamp(x) > stamp(have)) map.set(x.id, x);
    }
    return [...map.values()].filter((x) => !(removed[x.id] && removed[x.id] >= stamp(x)));
  }
  function merge(L, R) {
    L = Object.assign(DEFAULTS(), L); R = Object.assign(DEFAULTS(), R);
    const out = Object.assign({}, R, L);
    const removed = Object.assign({}, R.removed);
    for (const [k, t] of Object.entries(L.removed)) removed[k] = Math.max(removed[k] || 0, t);
    out.removed = removed;

    out.done = {}; out.doneAt = {};
    const ids = new Set(Object.keys(L.done).concat(Object.keys(R.done)));
    for (const id of ids) {
      const tl = L.doneAt[id] || 0, tr = R.doneAt[id] || 0;
      let v;
      if (tl > tr) v = L.done[id];
      else if (tr > tl) v = R.done[id];
      else v = id in L.done && id in R.done ? (L.done[id] || R.done[id]) : (id in L.done ? L.done[id] : R.done[id]);
      out.done[id] = v;
      if (tl || tr) out.doneAt[id] = Math.max(tl, tr);
    }
    out.hidden = [...new Set(L.hidden.concat(R.hidden))];
    out.custom = mergeById(L.custom, R.custom, removed);
    out.goals = mergeById(L.goals, R.goals, removed);
    out.classes = mergeById(L.classes, R.classes, removed);
    out.reflections = Object.assign({}, R.reflections);
    for (const [w, r] of Object.entries(L.reflections)) if (!out.reflections[w] || stamp(r) >= stamp(out.reflections[w])) out.reflections[w] = r;
    out.commitments = mergeById(L.commitments, R.commitments, removed);
    out.seeded = L.seeded || R.seeded || undefined;
    out.recolored = L.recolored || R.recolored || undefined;
    // Day planner: settings and the running timer go to the newest change; each day's check-marks too.
    const PL = Object.assign({ days: {} }, L.planner), PR = Object.assign({ days: {} }, R.planner);
    const pl = {};
    const sl = PL.settingsAt || 0, sr = PR.settingsAt || 0;
    pl.settings = sl >= sr ? PL.settings || PR.settings || null : PR.settings; pl.settingsAt = Math.max(sl, sr);
    const tl = PL.timerAt || 0, tr2 = PR.timerAt || 0;
    pl.timer = tl >= tr2 ? PL.timer || null : PR.timer || null; pl.timerAt = Math.max(tl, tr2);
    pl.days = Object.assign({}, PR.days);
    for (const [k, d] of Object.entries(PL.days)) if (!pl.days[k] || stamp(d) >= stamp(pl.days[k])) pl.days[k] = d;
    out.planner = pl;
    out.dataVersion = Math.max(L.dataVersion || 0, R.dataVersion || 0) || undefined;
    return out;
  }
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  const same = (a, b) => stable(a) === stable(b);

  // ---------- talking to the Worker ----------
  const cfg = window.PBP_SYNC || {};
  const base = String(cfg.workerUrl || '').replace(/\/+$/, '');
  const ready = !!base;
  const PASS = 'atw-sync-pass';
  let pass = null, hooks = null, timer = null, busy = false, again = false, status = 'off';
  try { pass = localStorage.getItem(PASS); } catch (e) { /* storage blocked */ }

  function setStatus(s, detail) { status = s; if (hooks) hooks.onStatus(s, detail); }
  async function call(method, body) {
    const res = await fetch(base + '/data', {
      method, cache: 'no-store',
      headers: Object.assign({ Authorization: 'Bearer ' + pass }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined,
    });
    let out = null;
    try { out = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) { const err = new Error((out && out.error) || 'The sync service answered ' + res.status); err.status = res.status; throw err; }
    return out;
  }

  async function syncNow() {
    if (!ready || !pass) return;
    if (busy) { again = true; return; }
    busy = true; setStatus('syncing');
    try {
      const row = await call('GET');
      const local = hooks.getState();
      const merged = row && row.data ? merge(local, row.data) : merge(local, {});
      if (!same(merged, local)) hooks.setState(merged);
      if (!row || !same(merged, row.data)) await call('PUT', merged);
      setStatus('synced');
    } catch (err) {
      if (err.status === 401) { forget(); setStatus('signedOut'); }
      else setStatus(navigator.onLine === false ? 'offline' : 'error', err && err.message);
    } finally {
      busy = false;
      if (again) { again = false; syncNow(); }
    }
  }
  function changed() { if (!pass) return; clearTimeout(timer); timer = setTimeout(syncNow, 700); }
  function forget() { pass = null; try { localStorage.removeItem(PASS); } catch (e) { /* ignore */ } }

  // "Signing in" means checking the passphrase with the Worker, then keeping it in this browser.
  async function signIn(passphrase) {
    pass = passphrase;
    try { await call('GET'); } catch (err) { forget(); throw err.status === 401 ? new Error('That passphrase doesn\u2019t match.') : err; }
    try { localStorage.setItem(PASS, pass); } catch (e) { /* this browser won't remember it */ }
    await syncNow();
  }
  async function signOut() { forget(); setStatus('signedOut'); }

  async function init(h) {
    hooks = h;
    if (!ready) { setStatus('off'); return; }
    // Pick up changes made on other devices.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
    window.addEventListener('online', syncNow);
    setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 30000);
    if (!pass) { setStatus('signedOut'); return; }
    await syncNow();
  }

  window.PBPSync = { init, changed, syncNow, signIn, signOut, merge, isReady: () => ready, email: () => 'this device', status: () => status };
})();
