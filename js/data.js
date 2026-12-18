/* Jordan's Spring 2027 semester. The to-do list starts empty: tasks come in
 * through the planner (Add from syllabus, Add a task). The weekly class
 * schedule below is copied into the planner the first time it opens, and can
 * be changed there afterwards (My schedule).
 * days: 0 = Sunday, 1 = Monday … 6 = Saturday. Times are 24-hour. */
window.PBP_DATA = {
  version: 1,
  semester: { name: 'Spring 2027', start: '2027-01-11', weeks: 17 },
  courses: [
    { id: 'mktg', name: 'Marketing', color: '#c8623f', full: 'Principles of Marketing' },
    { id: 'tax', name: 'Federal Tax', color: '#1f6f78', full: 'Federal Taxation' },
    { id: 'fin', name: 'Finance', color: '#d9a13b', full: 'Principles of Finance' },
    { id: 'cost', name: 'Cost Accounting', color: '#5b7fb5', full: 'Cost Accounting' },
    { id: 'law', name: 'Business Law', color: '#a04f78', full: 'Business Law' },
  ],
  schedule: [
    { id: 'cm-mktg', c: 'mktg', name: 'Principles of Marketing', kind: 'class', days: [1], start: '18:25', end: '20:50' },
    { id: 'cm-tax', c: 'tax', name: 'Federal Taxation', kind: 'class', days: [2, 4], start: '08:00', end: '09:15' },
    { id: 'cm-fin', c: 'fin', name: 'Principles of Finance', kind: 'class', days: [2, 4], start: '09:30', end: '10:45' },
    { id: 'cm-cost', c: 'cost', name: 'Cost Accounting', kind: 'class', days: [2, 4], start: '11:00', end: '12:15' },
    { id: 'cm-law', c: 'law', name: 'Business Law', kind: 'class', days: [2, 4], start: '14:05', end: '15:20' },
  ],
  tasks: [],
};
