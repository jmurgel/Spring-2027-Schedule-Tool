# Notes for Claude Code

- Commit and push directly to `main`. Do not create branches or pull requests.
- Plain HTML/CSS/JS, no build step. The home page is `index.html`.
- When any CSS or JS file changes, bump the `?v=` tag on every `<link>`/`<script>` in `index.html`
  so browsers never mix an old cached file with a new page.
- Semester dates, days off (from Gonzaga's Spring 2027 academic calendar), built-in courses and the
  weekly class schedule live in `js/data.js`. The schedule
  is copied into the app's editable "My schedule" the first time the page opens; after that Jordan
  edits it in the app. The to-do list starts empty on purpose.
- `js/scenes.js` draws the weekly travel postcards (original SVG drawings in a soft pastel palette, one destination per week,
  fireworks on the last week). `js/planner.js` builds the day plan.
- The day planner's limits are deliberate and must not be loosened without Jordan asking:
  every study session is followed by a break that can't be removed or skipped (when a session runs
  up to a class, its break comes right after the class, as Jordan asked), sessions are at most
  60 minutes, breaks at least 10 minutes and at least a fifth of the session, a long break after at
  most 4 sessions, at least 7 hours of sleep with a 30+ minute wind-down, three meals a day, and at
  most 6 hours of planned study a day. Wake-up is 7:00 on weekdays and 7:30 on weekends by default.
- Sync between devices uses Supabase: settings in `js/sync-config.js` (project URL and the public
  anon key only, never the service_role key), table setup in `tools/supabase.sql`, logic in `js/sync.js`.
  Any new kind of saved data needs a merge rule in `js/sync.js` and a change stamp in `js/app.js`.
  Use a separate Supabase project from the Fall 2026 planner so the two never overwrite each other.
