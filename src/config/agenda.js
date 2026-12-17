export const eventCategories = ['Cultura', 'Shows e festas', 'Esportes', 'Gastronomia', 'Infantil', 'Teatro e dança', 'Exposições', 'Cursos e oficinas', 'Cidadania', 'Saúde'];

export function localDate(date = new Date()) {
  return date.toLocaleDateString('sv-SE', { timeZone: 'America/Recife' });
}

const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function filterEvents(events, { query = '', category = '', period = 'upcoming', date = '', free = false, today = localDate() } = {}) {
  const start = new Date(`${today}T12:00:00Z`);
  const offsetDate = (offset) => { const next = new Date(start); next.setUTCDate(next.getUTCDate() + offset); return next.toISOString().slice(0, 10); };
  let from = today;
  let to = '';
  if (period === 'today') to = today;
  if (period === 'weekend') {
    const day = start.getUTCDay();
    from = offsetDate(day === 0 ? 0 : Math.max(0, 6 - day));
    to = offsetDate(day === 0 ? 0 : 7 - day);
  }
  if (period === 'month') to = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  if (date) from = to = date;
  return events.filter((event) => event.type === 'event' && event.active !== false && event.date)
    .filter((event) => (!category || event.category === category) && (!free || event.free === true)
      && normalize(`${event.title} ${event.description || ''} ${event.place || ''} ${event.category || ''}`).includes(normalize(query))
      && (event.endDate || event.date) >= from && (!to || event.date <= to))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title, 'pt-BR'));
}

// Keep ongoing events under the first day of the selected period.
export function groupEventsByDate(events, { date = '', period = 'upcoming', today = localDate() } = {}) {
  let from = date || today;
  if (!date && period === 'weekend') {
    const weekend = new Date(`${today}T12:00:00Z`);
    const weekday = weekend.getUTCDay();
    weekend.setUTCDate(weekend.getUTCDate() + (weekday === 0 ? 0 : Math.max(0, 6 - weekday)));
    from = weekend.toISOString().slice(0, 10);
  }
  const groups = new Map();
  for (const event of events) {
    const day = event.date < from ? from : event.date;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(event);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}
