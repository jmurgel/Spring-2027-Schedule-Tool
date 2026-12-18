/* Jordan's Spring 2027 semester. The to-do list starts empty apart from the
 * registration deadlines below: tasks come in through the planner (Add from
 * syllabus, Add a task). The weekly class
 * schedule below is copied into the planner the first time it opens, and can
 * be changed there afterwards (My schedule).
 * days: 0 = Sunday, 1 = Monday … 6 = Saturday. Times are 24-hour. */
window.PBP_DATA = {
  version: 1,
  semester: { name: 'Spring 2027', start: '2027-01-11', weeks: 17 },
  // From Gonzaga's Spring 2027 academic calendar. Regular classes don't meet on these days.
  daysOff: [
    { from: '2027-01-18', to: '2027-01-18', name: 'Martin Luther King, Jr. Holiday', kind: 'holiday' },
    { from: '2027-02-15', to: '2027-02-15', name: 'Presidents\u2019 Day Holiday', kind: 'holiday' },
    { from: '2027-03-06', to: '2027-03-14', name: 'Spring Vacation', kind: 'vacation' },
    { from: '2027-03-26', to: '2027-03-26', name: 'Good Friday Holiday', kind: 'holiday' },
    { from: '2027-03-29', to: '2027-03-29', name: 'Easter Holiday', kind: 'holiday' },
    { from: '2027-05-01', to: '2027-05-03', name: 'Reading/Study Days', kind: 'reading' },
    { from: '2027-05-04', to: '2027-05-07', name: 'Last Week of Semester', kind: 'finals' },
  ],
  courses: [
    { id: 'mktg', name: 'Marketing', color: '#e0896a', full: 'Principles of Marketing' },
    { id: 'tax', name: 'Federal Tax', color: '#b4546f', full: 'Federal Taxation' },
    { id: 'fin', name: 'Finance', color: '#d9a65a', full: 'Principles of Finance' },
    { id: 'cost', name: 'Cost Accounting', color: '#8f86c9', full: 'Cost Accounting' },
    { id: 'law', name: 'Business Law', color: '#c9668f', full: 'Business Law' },
  ],
  schedule: [
    { id: 'cm-mktg', c: 'mktg', name: 'Principles of Marketing', kind: 'class', days: [1], start: '18:25', end: '20:50' },
    { id: 'cm-tax', c: 'tax', name: 'Federal Taxation', kind: 'class', days: [2, 4], start: '08:00', end: '09:15' },
    { id: 'cm-fin', c: 'fin', name: 'Principles of Finance', kind: 'class', days: [2, 4], start: '09:30', end: '10:45' },
    { id: 'cm-cost', c: 'cost', name: 'Cost Accounting', kind: 'class', days: [2, 4], start: '11:00', end: '12:15' },
    { id: 'cm-law', c: 'law', name: 'Business Law', kind: 'class', days: [2, 4], start: '14:05', end: '15:20' },
  ],
  // Registration deadlines from the academic calendar, as reminders to check off.
  tasks: [
    { id: 'kd-add', c: 'life-admin', type: 'errand', title: 'Last day to add a class', week: 2, due: '2027-01-20', notes: 'Final check that my schedule is what I want.' },
    { id: 'kd-drop', c: 'life-admin', type: 'errand', title: 'Last day to drop a class', week: 2, due: '2027-01-22' },
    { id: 'kd-withdraw', c: 'life-admin', type: 'errand', title: 'Last day to withdraw from a course', week: 11, due: '2027-03-25' },
    { id: 'kd-withdraw-all', c: 'life-admin', type: 'errand', title: 'Last day to completely withdraw from the semester', week: 13, due: '2027-04-09' },
  ],
};
