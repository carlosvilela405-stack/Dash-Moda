// Regras do armário: datas, agenda, clima, montagem de looks e peças paradas.
// Sem DOM: roda igual no navegador (window.Engine) e no Node (testes).
(function (root) {
  const OCCASIONS = { trabalho: 'Trabalho', festa: 'Festa', casual: 'Casual', esporte: 'Esporte' };
  const CATS = { top: 'Partes de cima', bottom: 'Partes de baixo', dress: 'Vestidos e macacões', layer: 'Casacos', shoes: 'Calçados', extra: 'Acessórios' };

  // tipo -> categoria e valores sugeridos. warm: 1 leve, 2 médio, 3 quente
  const KINDS = {
    camiseta: { label: 'Camiseta', cat: 'top', warm: 1, styles: ['casual'] },
    camisa: { label: 'Camisa', cat: 'top', warm: 2, styles: ['trabalho', 'casual'] },
    blusa: { label: 'Blusa', cat: 'top', warm: 1, styles: ['trabalho', 'festa', 'casual'] },
    trico: { label: 'Tricô ou moletom', cat: 'top', warm: 3, styles: ['trabalho', 'casual'] },
    regata: { label: 'Regata ou top de treino', cat: 'top', warm: 1, styles: ['esporte'] },
    calca: { label: 'Calça', cat: 'bottom', warm: 2, styles: ['trabalho', 'casual', 'festa'] },
    jeans: { label: 'Jeans', cat: 'bottom', warm: 2, styles: ['casual'] },
    saia: { label: 'Saia', cat: 'bottom', warm: 1, styles: ['trabalho', 'festa', 'casual'] },
    short: { label: 'Short ou bermuda', cat: 'bottom', warm: 1, styles: ['casual'] },
    legging: { label: 'Legging ou calça de treino', cat: 'bottom', warm: 2, styles: ['esporte'] },
    vestido: { label: 'Vestido', cat: 'dress', warm: 1, styles: ['festa', 'casual'] },
    macacao: { label: 'Macacão', cat: 'dress', warm: 2, styles: ['trabalho', 'casual'] },
    blazer: { label: 'Blazer', cat: 'layer', warm: 2, styles: ['trabalho', 'festa'] },
    jaqueta: { label: 'Jaqueta', cat: 'layer', warm: 2, styles: ['casual'] },
    casaco: { label: 'Casaco', cat: 'layer', warm: 3, styles: ['trabalho', 'casual', 'festa'] },
    capa: { label: 'Capa de chuva ou corta-vento', cat: 'layer', warm: 1, styles: ['trabalho', 'casual', 'esporte'], rain: true },
    tenis: { label: 'Tênis', cat: 'shoes', warm: 2, styles: ['casual', 'esporte'] },
    sapato: { label: 'Sapato ou mocassim', cat: 'shoes', warm: 2, styles: ['trabalho', 'festa'] },
    bota: { label: 'Bota', cat: 'shoes', warm: 3, styles: ['trabalho', 'casual'], rain: true },
    sandalia: { label: 'Sandália', cat: 'shoes', warm: 1, styles: ['festa', 'casual'] },
    bolsa: { label: 'Bolsa ou mochila', cat: 'extra', warm: 0, styles: ['trabalho', 'casual', 'festa'] },
    cachecol: { label: 'Cachecol', cat: 'extra', warm: 3, styles: ['trabalho', 'casual', 'festa'] },
  };

  const COLORS = {
    preto: { label: 'Preto', hex: '#26232a', n: 1 }, branco: { label: 'Branco', hex: '#f7f5f2', n: 1 },
    cinza: { label: 'Cinza', hex: '#8f9197', n: 1 }, bege: { label: 'Bege', hex: '#d6bd98', n: 1 },
    marrom: { label: 'Marrom', hex: '#75492f', n: 1 }, marinho: { label: 'Marinho', hex: '#23325c', n: 1 },
    jeans: { label: 'Azul jeans', hex: '#5b80ad', n: 1 }, azul: { label: 'Azul', hex: '#2f6fe0' },
    verde: { label: 'Verde', hex: '#3d7a55' }, amarelo: { label: 'Amarelo', hex: '#eebb34' },
    laranja: { label: 'Laranja', hex: '#e2703a' }, vermelho: { label: 'Vermelho', hex: '#cf2f36' },
    rosa: { label: 'Rosa', hex: '#ec8fb0' }, vinho: { label: 'Vinho', hex: '#7c1f3d' },
    roxo: { label: 'Roxo', hex: '#7d5bb0' }, estampado: { label: 'Estampado', hex: '#c46a86', print: 1 },
  };
  const PAIRS = ['azul+laranja', 'rosa+vermelho', 'rosa+verde', 'rosa+vinho', 'amarelo+azul', 'amarelo+roxo', 'azul+verde', 'azul+rosa'];

  // ---- datas (sempre no fuso local, texto AAAA-MM-DD) ----
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const week = (today) => Array.from({ length: 7 }, (_, i) => addDays(today, i));

  // ---- agenda ----
  const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function guessOccasion(title) {
    const t = strip(title || '');
    if (/academia|treino|corrida|yoga|pilates|futebol|natacao|crossfit|tenis|gym|workout/.test(t)) return 'esporte';
    if (/festa|casamento|jantar|aniversario|formatura|show|balada|teatro|coquetel|party|wedding|dinner/.test(t)) return 'festa';
    if (/reuniao|cliente|apresentacao|entrevista|trabalho|escritorio|workshop|conferencia|meeting|interview|call|1:1/.test(t)) return 'trabalho';
    return 'casual';
  }
  const eventsOn = (events, date) => events
    .filter((e) => e.date === date || (e.weekly && date > e.date && parse(e.date).getDay() === parse(date).getDay()))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  // Lê .ics (Google, Apple, Outlook) e devolve as ocorrências entre from e to.
  function parseICS(text, from, to) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const raw = []; let cur = null, nested = 0;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { cur = { ex: [] }; nested = 0; continue; }
      if (line === 'END:VEVENT') { if (cur) raw.push(cur); cur = null; continue; }
      if (!cur) continue;
      if (line.startsWith('BEGIN:')) { nested++; continue; }
      if (line.startsWith('END:')) { nested--; continue; }
      if (nested) continue;
      const m = line.match(/^([A-Z-]+)((?:;[^:"]*(?:"[^"]*")?)*):(.*)$/);
      if (!m) continue;
      const [, key, , val] = m;
      if (key === 'EXDATE') cur.ex.push(...val.split(',').map((v) => icsDate(v)?.date));
      else cur[key] = val;
    }
    const moved = {};
    for (const e of raw) if (e['RECURRENCE-ID']) (moved[e.UID] ||= []).push(icsDate(e['RECURRENCE-ID'])?.date);
    const out = new Map();
    for (const e of raw) {
      const s = icsDate(e.DTSTART || '');
      if (!s || e.STATUS === 'CANCELLED') continue;
      const title = (e.SUMMARY || 'Compromisso').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').slice(0, 120);
      const end = !s.time && icsDate(e.DTEND || '');
      const span = end ? Math.min(Math.max(diffDays(s.date, end.date), 1), 60) : 1;
      const starts = e.RRULE && !e['RECURRENCE-ID'] ? expand(s.date, e.RRULE, addDays(from, -span), to) : [s.date];
      const skip = e['RECURRENCE-ID'] ? [] : [...e.ex, ...(moved[e.UID] || [])];
      for (const d0 of starts) {
        if (skip.includes(d0)) continue;
        for (let i = 0; i < span; i++) {
          const date = addDays(d0, i);
          if (date < from || date > to) continue;
          const id = `ics:${e.UID || title}:${date}:${s.time}`;
          out.set(id, { id, title, date, time: s.time, occasion: guessOccasion(title), source: 'ics' });
        }
      }
    }
    return [...out.values()];
  }
  function icsDate(v) {
    const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/);
    if (!m) return null;
    if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' };
    const d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
    return { date: iso(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  }
  function expand(start, rule, from, to) {
    const r = Object.fromEntries(rule.split(';').map((p) => p.split('=')));
    const step = Math.max(1, +r.INTERVAL || 1), s = parse(start), out = [];
    const until = r.UNTIL ? icsDate(r.UNTIL)?.date || to : to;
    const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const by = (r.BYDAY || '').split(',').filter((x) => DAYS.includes(x)).map((x) => DAYS.indexOf(x));
    const sunday = addDays(start, -s.getDay());
    let left = +r.COUNT || Infinity;
    for (let i = 0; i < 366 * 30 && left > 0; i++) {
      const date = addDays(start, i);
      if (date > until || date > to) break;
      const d = parse(date), months = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth();
      const hit = i === 0
        || (r.FREQ === 'DAILY' && i % step === 0 && (!by.length || by.includes(d.getDay())))
        || (r.FREQ === 'WEEKLY' && Math.floor(diffDays(sunday, date) / 7) % step === 0 && (by.length ? by : [s.getDay()]).includes(d.getDay()))
        || (r.FREQ === 'MONTHLY' && !r.BYDAY && months % step === 0 && d.getDate() === s.getDate())
        || (r.FREQ === 'YEARLY' && months % (12 * step) === 0 && d.getDate() === s.getDate());
      if (hit) { left--; if (date >= from) out.push(date); }
    }
    return out;
  }

  // ---- o que o dia pede ----
  function dayNeed(wx, events) {
    const set = new Set(events.map((e) => e.occasion));
    const occasion = ['festa', 'trabalho', 'esporte', 'casual'].find((o) => set.has(o)) || 'casual';
    if (!wx) return { occasion, gym: set.has('esporte') && occasion !== 'esporte', warm: 2, layer: false, wet: false };
    const t = (wx.min + 2 * wx.max) / 3;
    return {
      occasion, gym: set.has('esporte') && occasion !== 'esporte',
      warm: t >= 25 ? 1 : t >= 18 ? 2 : 3, layer: wx.min < 18 || t < 19, wet: wx.rain >= 50,
    };
  }

  // ---- looks ----
  function harmony(a, b) {
    const x = COLORS[a.color], y = COLORS[b.color];
    if (!x || !y) return 0;
    if (x.print && y.print) return -4;
    if (x.n || y.n) return x.n && y.n ? 0.5 : 1;
    if (a.color === b.color) return 0.5;
    return PAIRS.includes([a.color, b.color].sort().join('+')) ? 0.5 : -2.5;
  }
  // ctx: { need, date, uses: {id: vezes na semana}, last: id -> data do último uso }
  function scoreItem(it, ctx) {
    const { need } = ctx; let s = it.styles.includes(need.occasion) ? 6 : -5;
    if (it.cat !== 'extra' || it.warm) {
      const gap = Math.abs(it.warm - need.warm);
      s -= (it.cat === 'shoes' ? 1.5 : 3) * gap * gap;
    }
    if (need.wet && (it.cat === 'shoes' || it.cat === 'layer')) s += it.rain ? 5 : -2;
    if (it.cat === 'layer' && it.rain && !need.wet) s -= 4;
    const repeat = { top: 7, dress: 9, bottom: 4, layer: 1.5, shoes: 1.5, extra: 1 }[it.cat];
    s -= repeat * (ctx.uses?.[it.id] || 0);
    const last = ctx.last?.(it);
    s += last ? Math.min(Math.max(diffDays(last, ctx.date), 0) / 30, 2) : 1;
    return s;
  }
  const comboKey = (ids) => [...ids].sort().join('|');

  // force: peça que precisa entrar. skip: combinações já recusadas.
  function buildLook(items, ctx, { force, skip = [] } = {}) {
    const { need } = ctx, forced = items.find((i) => i.id === force);
    const S = new Map(items.map((i) => [i.id, scoreItem(i, ctx)]));
    const pick = (cat, n = 14) => {
      if (forced?.cat === cat) return [forced];
      return items.filter((i) => i.cat === cat).sort((a, b) => S.get(b.id) - S.get(a.id)).slice(0, n);
    };
    const bodies = [];
    if (forced?.cat !== 'dress') {
      const tops = pick('top'), bottoms = pick('bottom');
      for (const t of tops) for (const b of bottoms) bodies.push([t, b]);
    }
    if (forced?.cat !== 'top' && forced?.cat !== 'bottom') for (const d of pick('dress')) bodies.push([d]);
    if (!bodies.length) { // armário incompleto: mostra o que houver
      const one = [pick('top')[0], pick('bottom')[0]].filter(Boolean);
      if (one.length) bodies.push(one);
    }
    const shoes = pick('shoes', 8);
    let best = null;
    for (const body of bodies.length ? bodies : [[]]) for (const sh of shoes.length ? shoes : [null]) {
      const parts = sh ? [...body, sh] : body;
      if (!parts.length || skip.includes(comboKey(parts.map((p) => p.id)))) continue;
      let s = body.reduce((n, p) => n + S.get(p.id), 0) * (body.length === 1 ? 2 : 1) + (sh ? S.get(sh.id) : 0);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) s += harmony(parts[i], parts[j]);
      if (!best || s > best.score) best = { parts, score: s };
    }
    if (!best) return null;
    const base = comboKey(best.parts.map((p) => p.id));
    const addon = (cat, min) => {
      const c = pick(cat).map((i) => ({ i, s: S.get(i.id) + best.parts.reduce((n, p) => n + harmony(p, i), 0) })).sort((a, b) => b.s - a.s)[0];
      if (c && (forced === c.i || c.s > min)) { best.parts.push(c.i); best.score += forced === c.i ? c.s : 0; }
    };
    if (need.layer || forced?.cat === 'layer') addon('layer', -3);
    else if (need.wet) { const r = pick('layer').find((i) => i.rain); if (r && r.warm <= 2) best.parts.push(r); }
    addon('extra', 2);
    return { ids: best.parts.map((p) => p.id), base, score: best.score };
  }

  function lookAlerts(parts, need) {
    const has = (c) => parts.some((p) => p.cat === c), out = [];
    if (!has('dress') && !has('top')) out.push('Falta uma parte de cima');
    if (!has('dress') && !has('bottom')) out.push('Falta uma parte de baixo');
    if (!has('shoes')) out.push('Falta um calçado');
    if (need.layer && !has('layer')) out.push('Falta um casaco para o frio');
    if (need.wet && !parts.some((p) => p.rain)) out.push('Nada à prova de chuva: leve guarda-chuva');
    const off = parts.filter((p) => p.cat !== 'extra' && !p.styles.includes(need.occasion));
    if (off.length) out.push(`Fora da ocasião: ${off.map((p) => p.name).join(', ')}`);
    if (need.gym) out.push('Leve também a roupa de treino');
    return out;
  }

  // plans: {data: {ids, locked, skip}}. Mantém os fixados e refaz o resto.
  function planWeek({ items, events, weather, plans, log, today }) {
    const active = items.filter((i) => !i.out), ids = new Set(active.map((i) => i.id));
    const last = lastWorn(log), uses = {}, next = {};
    const count = (l) => l.forEach((id) => { uses[id] = (uses[id] || 0) + 1; });
    const days = week(today);
    const kept = (d) => log[d] || (plans[d]?.locked && plans[d].ids.length && plans[d].ids.every((id) => ids.has(id)));
    for (const d of days) if (kept(d)) { next[d] = { ...plans[d], ids: log[d] || plans[d].ids }; count(next[d].ids); }
    for (const d of days) {
      if (next[d]) continue;
      const need = dayNeed(weather[d], eventsOn(events, d)), ctx = { need, date: d, uses, last };
      let skip = plans[d]?.skip || [], look = buildLook(active, ctx, { skip });
      if (!look && skip.length) { skip = []; look = buildLook(active, ctx); } // acabou: recomeça a volta
      next[d] = { ids: look?.ids || [], base: look?.base, skip, locked: false };
      count(next[d].ids);
    }
    return next;
  }

  // ---- uso ----
  function lastWorn(log) {
    const m = {};
    for (const [d, ids] of Object.entries(log)) for (const id of ids) if (!m[id] || d > m[id]) m[id] = d;
    return (it) => [m[it.id], it.lastWorn].filter(Boolean).sort().pop() || null;
  }
  // Sem registro de uso, conta a partir do dia em que a peça entrou no app.
  function idleItems(items, log, today, limit) {
    const last = lastWorn(log);
    return items.filter((i) => !i.out).map((item) => {
      const worn = last(item);
      return { item, worn, days: Math.max(0, diffDays(worn || item.added, today)) };
    }).filter((x) => x.days >= limit).sort((a, b) => b.days - a.days);
  }

  const api = { OCCASIONS, CATS, KINDS, COLORS, iso, parse, addDays, diffDays, week, guessOccasion, eventsOn, parseICS, dayNeed, scoreItem, buildLook, lookAlerts, planWeek, lastWorn, idleItems, harmony };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
