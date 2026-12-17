import test from 'node:test';
import assert from 'node:assert/strict';
import { filterEvents, groupEventsByDate, localDate } from '../src/config/agenda.js';
import { validateItem } from './validation.mjs';

const event = { type: 'event', title: 'Oficina de música', category: 'Cultura', date: '2026-12-14', image: '/images/evento.jpg', url: 'https://example.com', time: '09:00', endTime: '12:00', place: 'Praça João Pessoa', address: 'Centro', free: true };

test('agenda combina busca sem acentos, categoria e gratuidade sem incluir campanhas e rascunhos', () => {
  const events = [{ ...event, id: 'oficina' }, { ...event, type: 'campaign' }, { ...event, active: false }, { ...event, category: 'Esportes', free: false }, { ...event, date: '' }];
  assert.deepEqual(filterEvents(events, { today: '2026-12-14', query: 'musica', category: 'Cultura', free: true }).map((item) => item.id), ['oficina']);
  assert.equal(filterEvents(events, { today: '2026-12-14', query: 'joao', free: true }).length, 1);
});

test('agenda inclui eventos em andamento, ordena datas e filtra dias, fim de semana e mês', () => {
  const events = [
    { ...event, id: 'sabado', date: '2026-12-19' },
    { ...event, id: 'encerrado', date: '2026-12-10' },
    { ...event, id: 'em-curso', date: '2026-12-12', endDate: '2026-12-20' },
    { ...event, id: 'janeiro', date: '2027-01-01' },
    { ...event, id: 'domingo', date: '2026-12-20' },
  ];
  const ids = (options) => filterEvents(events, { today: '2026-12-14', ...options }).map((item) => item.id);
  assert.deepEqual(ids({ period: 'today' }), ['em-curso']);
  assert.deepEqual(ids({ period: 'weekend' }), ['em-curso', 'sabado', 'domingo']);
  assert.deepEqual(ids({ period: 'weekend', today: '2026-12-20' }), ['em-curso', 'domingo']);
  assert.deepEqual(ids({ period: 'month' }), ['em-curso', 'sabado', 'domingo']);
  assert.deepEqual(ids({ date: '2026-12-10' }), ['encerrado']);
  assert.deepEqual(ids({ date: '2026-12-21' }), []);
  assert.equal(localDate(new Date('2026-12-15T01:00:00Z')), '2026-12-14');
});

test('cadastro preserva informações da agenda e rejeita datas e horários inconsistentes', () => {
  const saved = validateItem('highlights', event);
  for (const key of ['category', 'time', 'endTime', 'place', 'address', 'free']) assert.equal(saved[key], event[key]);
  for (const invalid of [{ date: '' }, { endDate: '2026-12-13' }, { endDate: '2026-02-30' }, { endDate: 'invalid' }, { time: '24:00' }, { endTime: '08:00' }, { time: '' }, { free: 'true' }]) {
    assert.throws(() => validateItem('highlights', { ...event, ...invalid }), { status: 400 });
  }
  assert.equal(validateItem('highlights', { ...event, endDate: '2026-12-15', endTime: '08:00' }).endTime, '08:00');
});


test('agrupa programação por dia e posiciona eventos em andamento no período escolhido', () => {
  const events = [{ ...event, id: 'ongoing', date: '2026-12-12', endDate: '2026-12-20' }, { ...event, id: 'today' }, { ...event, id: 'later', date: '2026-12-19' }];
  const groups = groupEventsByDate(events, { today: '2026-12-14' });
  assert.deepEqual(groups.map(([day, items]) => [day, items.map((item) => item.id)]), [['2026-12-14', ['ongoing', 'today']], ['2026-12-19', ['later']]]);
  assert.equal(groupEventsByDate([events[0]], { today: '2026-12-14', period: 'weekend' })[0][0], '2026-12-19');
  assert.equal(groupEventsByDate([events[0]], { date: '2026-12-18' })[0][0], '2026-12-18');
  assert.deepEqual(groupEventsByDate([]), []);
});
