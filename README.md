# Around the World · Spring 2027

A semester planner and day scheduler. Every week is a stop somewhere new: each task
finished uncovers a piece of that week's postcard, from a Mount Fuji sunrise to
fireworks over Hong Kong at finals.

- **Day planner**: builds each day around classes, meals and sleep, fills free time with
  study sessions for whatever is due soonest, and puts a break after every session.
  The focus timer runs a session, then a break that can't be skipped.
- **My schedule**: the weekly timetable (classes, work, clubs), editable in the page.
- **Weeks**: tasks by week, weekly reflection with a song of the week (cover art and a preview clip from Apple's music search), exams and quizzes coming up.
- **Add from syllabus**: paste a syllabus schedule and it's sorted into weeks.
- **Goals**: bigger goals with steps.

Open `index.html` in a browser; there's no build step. Everything saves in the browser,
and syncs between devices through a small Cloudflare Worker (see `tools/cloudflare-worker.js`).
