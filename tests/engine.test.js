const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

const T = '2026-03-02'; // segunda-feira
const mk = (id, kind, color = 'preto', extra = {}) => {
  const k = E.KINDS[kind];
  return { id, name: id, kind, cat: k.cat, warm: k.warm, styles: k.styles, rain: !!k.rain, color, added: T, ...extra };
};
const closet = [
  mk('camiseta', 'camiseta', 'branco'), mk('camisa', 'camisa', 'azul'), mk('trico', 'trico', 'cinza'), mk('blusa', 'blusa', 'rosa'), mk('regata', 'regata'),
  mk('calca', 'calca'), mk('jeans', 'jeans', 'jeans'), mk('short', 'short', 'bege'), mk('legging', 'legging'),
  mk('vestido', 'vestido', 'vinho'), mk('blazer', 'blazer'), mk('casaco', 'casaco', 'bege'), mk('capa', 'capa', 'amarelo'),
  mk('tenis', 'tenis', 'branco'), mk('sapato', 'sapato'), mk('bota', 'bota', 'marrom'),
];
const look = (wx, events, opt) => {
  const need = E.dayNeed(wx, events);
  const ids = E.buildLook(closet, { need, date: T, uses: {}, last: () => null }, opt).ids;
  return ids.map((id) => closet.find((i) => i.id === id));
};
const cold = { min: 8, max: 14, rain: 0 }, hot = { min: 22, max: 32, rain: 0 }, wet = { min: 15, max: 21, rain: 90 };

test('frio leva casaco; calor não', () => {
  assert.ok(look(cold, []).some((i) => i.cat === 'layer'));
  assert.ok(!look(hot, []).some((i) => i.cat === 'layer'));
  assert.ok(look(hot, []).filter((i) => ['top', 'bottom', 'dress'].includes(i.cat)).every((i) => i.warm === 1));
});
test('chuva escolhe calçado à prova de água', () => {
  assert.ok(look(wet, []).find((i) => i.cat === 'shoes').rain);
});
test('ocasião define o estilo', () => {
  assert.ok(look(wet, [{ occasion: 'trabalho' }]).every((i) => i.styles.includes('trabalho')));
  assert.ok(look(hot, [{ occasion: 'esporte' }]).every((i) => i.styles.includes('esporte')));
  const both = E.dayNeed(hot, [{ occasion: 'esporte' }, { occasion: 'trabalho' }]);
  assert.equal(both.occasion, 'trabalho'); assert.ok(both.gym);
});
test('peça forçada entra no look', () => {
  for (const i of closet) assert.ok(look(hot, [], { force: i.id }).includes(i), i.id);
});
test('armário vazio ou incompleto não quebra', () => {
  const p = (items) => E.planWeek({ items, events: [], weather: {}, plans: {}, log: {}, today: T })[T].ids;
  assert.deepEqual(p([]), []);
  assert.deepEqual(p([closet[0]]), ['camiseta']);
  assert.deepEqual(p([mk('b', 'bolsa')]), []);
});
test('semana: 7 dias, sem repetir a parte de cima em dias seguidos', () => {
  const plans = E.planWeek({ items: closet, events: [], weather: {}, plans: {}, log: {}, today: T });
  const days = Object.keys(plans).sort(); assert.equal(days.length, 7);
  for (let i = 1; i < 7; i++) {
    const top = (d) => plans[d].ids.find((id) => ['top', 'dress'].includes(closet.find((c) => c.id === id).cat));
    assert.notEqual(top(days[i]), top(days[i - 1]));
  }
});
test('fixado permanece, recusado muda, e a volta recomeça', () => {
  const base = { items: closet, events: [], weather: {}, log: {}, today: T };
  const a = E.planWeek({ ...base, plans: {} });
  const b = E.planWeek({ ...base, plans: { [T]: { ids: ['regata', 'legging', 'tenis'], locked: true } } });
  assert.deepEqual(b[T].ids, ['regata', 'legging', 'tenis']);
  const c = E.planWeek({ ...base, plans: { [T]: { ...a[T], skip: [a[T].base] } } });
  assert.notEqual(c[T].base, a[T].base);
  const two = [closet[0], closet[5]], only = E.planWeek({ ...base, items: two, plans: {} })[T];
  assert.equal(E.planWeek({ ...base, items: two, plans: { [T]: { ...only, skip: [only.base] } } })[T].ids.length, 2);
});
test('peças paradas respeitam limite, uso registrado e saída', () => {
  const items = [mk('velha', 'saia', 'preto', { lastWorn: E.addDays(T, -90) }), mk('nunca', 'saia', 'preto', { added: E.addDays(T, -61) }), mk('nova', 'saia'), mk('foi', 'saia', 'preto', { lastWorn: '2020-01-01', out: true })];
  assert.deepEqual(E.idleItems(items, {}, T, 60).map((x) => x.item.id), ['velha', 'nunca']);
  assert.deepEqual(E.idleItems(items, { [T]: ['velha'] }, T, 60).map((x) => x.item.id), ['nunca']);
});
test('evento semanal', () => {
  const ev = [{ date: T, weekly: true, occasion: 'trabalho' }];
  assert.equal(E.eventsOn(ev, E.addDays(T, 7)).length, 1);
  assert.equal(E.eventsOn(ev, E.addDays(T, 1)).length, 0);
  assert.equal(E.eventsOn(ev, E.addDays(T, -7)).length, 0);
});
test('.ics: recorrência, exceção, remarcação, cancelado, vários dias', () => {
  const ics = ['BEGIN:VCALENDAR',
    'BEGIN:VEVENT', 'UID:a', 'DTSTART;TZID=America/Sao_Paulo:20260302T090000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4', 'EXDATE;TZID=America/Sao_Paulo:20260304T090000', 'SUMMARY:Reunião\\, equi', ' pe', 'BEGIN:VALARM', 'SUMMARY:alarme', 'END:VALARM', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a', 'RECURRENCE-ID;TZID=America/Sao_Paulo:20260309T090000', 'DTSTART;TZID=America/Sao_Paulo:20260310T100000', 'SUMMARY:Reunião movida', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:b', 'DTSTART;VALUE=DATE:20260305', 'DTEND;VALUE=DATE:20260307', 'SUMMARY:Viagem', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:c', 'DTSTART:20260305T100000', 'STATUS:CANCELLED', 'SUMMARY:Não', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const r = E.parseICS(ics, T, '2026-04-30').map((e) => `${e.date} ${e.time} ${e.title}`).sort();
  assert.deepEqual(r, ['2026-03-02 09:00 Reunião, equipe', '2026-03-05  Viagem', '2026-03-06  Viagem', '2026-03-10 10:00 Reunião movida', '2026-03-11 09:00 Reunião, equipe']);
});
