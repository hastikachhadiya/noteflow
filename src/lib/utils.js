export const CATEGORIES = ['Personal', 'Work', 'Ideas', 'Shopping'];
export const STATUSES = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress' },
  { id: 'done', label: 'Done' },
];
export const COLOURS = {
  emerald: '#10b981',
  sky: '#0ea5e9',
  amber: '#f59e0b',
  rose: '#f43f5e',
  violet: '#8b5cf6',
  slate: '#64748b',
};

export const cn = (...parts) => parts.filter(Boolean).join(' ');

export const ymd = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const todayYmd = () => ymd(new Date());

export function fmtDate(value, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, opts);
}

export function fmtDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(value) {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return fmtDate(value);
}

export const isOverdue = (note) => Boolean(note?.dueDate) && new Date(note.dueDate) < new Date() && note.status !== 'done';

export const noteId = (note) => note?._id || note?.id;

/** Local calendar day for a note's due date. */
export const noteDueYmd = (note) => (note?.dueDate ? ymd(new Date(note.dueDate)) : null);

export const NOTE_COLOUR_STYLE = (note) => ({
  borderLeft: `4px solid ${COLOURS[note?.colour] || COLOURS.emerald}`,
});

export const TYPE_COLOR = { national: '#10b981', festival: '#f59e0b', observance: '#0ea5e9' };

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HOLIDAYS = {
  '2026-01-01': [{ name: "New Year's Day", type: 'observance' }],
  '2026-01-13': [{ name: 'Lohri', type: 'festival' }],
  '2026-01-14': [{ name: 'Makar Sankranti', type: 'festival' }, { name: 'Pongal', type: 'festival' }],
  '2026-01-23': [{ name: 'Vasant Panchami', type: 'festival' }],
  '2026-01-26': [{ name: 'Republic Day', type: 'national' }],
  '2026-02-01': [{ name: 'Guru Ravidas Jayanti', type: 'festival' }],
  '2026-02-15': [{ name: 'Maha Shivaratri', type: 'festival' }],
  '2026-02-19': [{ name: 'Shivaji Jayanti', type: 'observance' }],
  '2026-03-03': [{ name: 'Holika Dahan', type: 'festival' }],
  '2026-03-04': [{ name: 'Holi', type: 'national' }],
  '2026-03-19': [{ name: 'Ugadi', type: 'festival' }, { name: 'Gudi Padwa', type: 'festival' }],
  '2026-03-21': [{ name: 'Ramzan Id (Eid-ul-Fitr)', type: 'festival' }],
  '2026-03-26': [{ name: 'Rama Navami', type: 'festival' }],
  '2026-03-31': [{ name: 'Mahavir Jayanti', type: 'festival' }],
  '2026-04-03': [{ name: 'Good Friday', type: 'festival' }],
  '2026-04-14': [{ name: 'Ambedkar Jayanti', type: 'observance' }, { name: 'Vaisakhi', type: 'festival' }, { name: 'Tamil New Year', type: 'festival' }],
  '2026-05-01': [{ name: 'Buddha Purnima', type: 'festival' }, { name: 'Labour Day', type: 'observance' }],
  '2026-05-28': [{ name: 'Bakrid (Eid-ul-Adha)', type: 'festival' }],
  '2026-06-26': [{ name: 'Muharram', type: 'festival' }],
  '2026-08-15': [{ name: 'Independence Day', type: 'national' }],
  '2026-08-26': [{ name: 'Milad un-Nabi', type: 'festival' }, { name: 'Onam', type: 'festival' }],
  '2026-08-28': [{ name: 'Raksha Bandhan', type: 'festival' }],
  '2026-09-04': [{ name: 'Janmashtami', type: 'festival' }],
  '2026-09-14': [{ name: 'Ganesh Chaturthi', type: 'festival' }],
  '2026-10-02': [{ name: 'Gandhi Jayanti', type: 'national' }],
  '2026-10-11': [{ name: 'Sharad Navratri begins', type: 'festival' }],
  '2026-10-20': [{ name: 'Dussehra', type: 'festival' }],
  '2026-10-29': [{ name: 'Karva Chauth', type: 'festival' }],
  '2026-11-08': [{ name: 'Diwali', type: 'national' }, { name: 'Naraka Chaturdasi', type: 'festival' }],
  '2026-11-09': [{ name: 'Govardhan Puja', type: 'festival' }],
  '2026-11-11': [{ name: 'Bhai Dooj', type: 'festival' }],
  '2026-11-15': [{ name: 'Chhath Puja', type: 'festival' }],
  '2026-11-24': [{ name: 'Guru Nanak Jayanti', type: 'festival' }],
  '2026-12-25': [{ name: 'Christmas', type: 'festival' }],
  '2026-12-31': [{ name: "New Year's Eve", type: 'observance' }],
};

/** Monday-first, six-week grid for a month (0-based). */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function monthFestivals(year, month) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return Object.entries(HOLIDAYS)
    .filter(([date]) => date.startsWith(prefix))
    .flatMap(([date, items]) => items.map((item) => ({ ...item, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
}
