/** Local calendar-date helpers. All dates are 'YYYY-MM-DD' strings in the server's timezone. */

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(iso, days) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

export function isValidISODate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseISO(value).getTime());
}

/** Monday of the week that contains `iso`. */
export function weekStart(iso) {
  const d = parseISO(iso);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  return addDays(iso, -day);
}

export function weekDates(startIso) {
  return Array.from({ length: 7 }, (_, i) => addDays(startIso, i));
}

export function lastNDates(n, endIso) {
  return Array.from({ length: n }, (_, i) => addDays(endIso, i - (n - 1)));
}

export function prettyDate(iso) {
  return parseISO(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
