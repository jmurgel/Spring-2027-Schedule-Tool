# Notes for Claude Code

- Commit and push directly to `main`. Do not create branches or pull requests.
- Plain HTML/CSS/JS, no build step. The home page is `index.html`.
- When any CSS or JS file changes, bump the `?v=` tag on every `<link>`/`<script>` in `index.html`
  so browsers never mix an old cached file with a new page.
- Semester dates, days off (from Gonzaga's Spring 2027 academic calendar), built-in courses and the
  weekly class schedule live in `js/data.js`. The schedule
  is copied into the app's editable "My schedule" the first time the page opens; after that Jordan
  edits it in the app. The to-do list starts empty on purpose.
- Each week's reflection has a "song of the week" (`saved.reflections[w].song`), found through Apple's free
  iTunes Search API (JSONP, no key) for cover art and a 30-second preview; the home page's "My semester
  soundtrack" lists them. It syncs with the reflection's own `updated` stamp.
- `js/scenes.js` draws the weekly travel postcards (original SVG drawings in a soft pastel palette, one destination per week,
  fireworks on the last week). `js/planner.js` builds the day plan.
- The day planner's limits are deliberate and must not be loosened without Jordan asking:
  every study session is followed by a break that can't be removed or skipped (when a session runs
  up to a class, its break comes right after the class, as Jordan asked), sessions are at most
  60 minutes, breaks at least 10 minutes and at least a fifth of the session, a long break after at
  most 4 sessions, at least 7 hours of sleep with a 30+ minute wind-down, three meals a day, and at
  most 6 hours of planned study a day. Wake-up is 7:00 on weekdays and 7:30 on weekends by default.
  Weekends (and holidays) keep study in one window, Saturday from 9:30 and Sunday from 13:30 by
  default, split into even sessions with the same breaks; the rest of the day is protected
  "Relax & recharge" time, plus an optional 20-minute Sunday reset after dinner. "My schedule" shows
  all seven days, with the weekend plan drawn as dashed guide blocks.
  Monday has a required "Laundry day" block (2:00 pm, 90 minutes by default, editable in My routine)
  that can't be skipped or removed: it slides to the nearest free time if something is in the way,
  and is left out only during spring vacation.
  Sunday has a required "Meal prep" block the same way (4:30 pm, 90 minutes by default).
  Unlike laundry, meal prep also happens on the last day of spring vacation (Sunday, March 14),
  because Jordan is back at school by then.
  Spring vacation days get 1 hour of study (goalVacation, editable in My routine), in the same
  window as weekends (Saturday's start time, or Sunday's on Sundays), with the usual breaks.
- Sync between devices uses a Cloudflare Worker (`tools/cloudflare-worker.js`) with a Workers KV
  namespace bound as `PLANNER` and the passphrase in a `SYNC_KEY` secret. The Worker's address goes in
  `js/sync-config.js`; the passphrase never goes in the repo (it's typed on each device and kept in
  that browser). Client logic and merge rules are in `js/sync.js`: any new kind of saved data needs a
  merge rule there and a change stamp in `js/app.js`. Never point it at the Fall 2026 planner's storage.
