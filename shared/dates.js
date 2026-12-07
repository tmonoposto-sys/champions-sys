// Fechas de carrera como texto AAAA-MM-DD: sin horas ni zonas horarias que corran el día.
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function parse(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { month: MONTHS[month - 1], day: match[3] };
}

// Descarta fechas imposibles. `endDate` solo se conserva si es posterior al inicio.
export function normalizeRaceDates(start, end) {
  if (!parse(start)) return { startDate: null, endDate: null };
  return { startDate: start, endDate: parse(end) && end > start ? end : null };
}

// "08 dic", "12–13 dic" o "31 ene – 01 feb". Vacío si la carrera no tiene fecha.
export function formatRaceDates(race) {
  const { startDate, endDate } = normalizeRaceDates(race?.startDate, race?.endDate);
  if (!startDate) return '';
  const from = parse(startDate);
  if (!endDate) return `${from.day} ${from.month}`;
  const to = parse(endDate);
  return from.month === to.month
    ? `${from.day}–${to.day} ${from.month}`
    : `${from.day} ${from.month} – ${to.day} ${to.month}`;
}
