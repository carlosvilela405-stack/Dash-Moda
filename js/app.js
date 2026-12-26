(function () {
  const E = window.Engine, { KINDS, CATS, COLORS, OCCASIONS } = E;
  const $ = (id) => document.getElementById(id), view = $('view'), dlg = $('dlg');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const df = (o) => { const f = new Intl.DateTimeFormat('pt-BR', o); return (d) => f.format(E.parse(d)); };
  const fDay = df({ weekday: 'long' }), fDate = df({ day: 'numeric', month: 'short' }), fFull = df({ day: 'numeric', month: 'long', year: 'numeric' });
  const short = (d) => fDay(d).replace('-feira', '').replace(/^./, (c) => c.toUpperCase());
  const WARM = { 0: 'Não se aplica', 1: 'Leve, para calor', 2: 'Meia-estação', 3: 'Quente, para frio' };
  const framed = window.self !== window.top; // dentro de outra página, downloads são bloqueados

  let today = E.iso(), items = [], persistent = true, wxMsg = '', wxRun = 0, queue = [], draft = null;
  let filter = { q: '', cat: '', color: '' };
  let S = fresh();
  function fresh() { return { events: [], weather: {}, plans: {}, log: {}, city: null, limit: 60, dismissed: '' }; }
  const byId = (id) => items.find((i) => i.id === id);

  // ---- gravação ----
  const fail = () => toast('Não foi possível salvar: o navegador recusou ou está sem espaço.');
  const saveMeta = () => Store.putMeta(S).catch(fail);
  const saveItem = (i) => Store.putItem(i).catch(fail);
  function commit() { replan(); saveMeta(); render(); }
  function replan() {
    S.plans = E.planWeek({ items, events: S.events, weather: S.weather, plans: S.plans, log: S.log, today });
  }
  // Fotografa o estado para o "Desfazer" (fotos são compartilhadas, não copiadas).
  function undoable(msg, fn) {
    const before = { items: items.map((i) => ({ ...i })), S: structuredClone(S) };
    fn();
    toast(msg, () => { items = before.items; S = before.S; replan(); Store.replace(items, S).catch(fail); render(); });
  }

  let toastT;
  function toast(msg, undo) {
    const t = $('toast'); clearTimeout(toastT);
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Desfazer</button>' : '<i></i>'}`;
    if (undo) t.querySelector('button').onclick = () => { t.className = ''; undo(); };
    t.className = 'show'; toastT = setTimeout(() => { t.className = ''; }, undo ? 9000 : 5000);
  }

  // ---- pedaços de tela ----
  const pic = (i) => (i.photo ? `<img src="${esc(i.photo)}" alt="" loading="lazy">` : Art.garment(i.kind, COLORS[i.color]?.hex || '#999', COLORS[i.color]?.print));
  const card = (i, act, sub) => `<button type="button" class="card" data-act="${act}" data-id="${esc(i.id)}"><span class="thumb">${pic(i)}</span><b>${esc(i.name)}</b><small>${esc(sub)}</small></button>`;
  const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${k}"${String(k) === String(sel) ? ' selected' : ''}>${esc(v.label || v)}</option>`).join('');
  const kindOpts = (sel) => Object.entries(CATS).map(([c, l]) => `<optgroup label="${l}">${opts(Object.fromEntries(Object.entries(KINDS).filter(([, k]) => k.cat === c)), sel)}</optgroup>`).join('');
  const since = (n) => (n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`);
  const idle = () => E.idleItems(items, S.log, today, S.limit);
  const needOf = (d) => E.dayNeed(S.weather[d], E.eventsOn(S.events, d));
  function ctxOf(date) {
    const uses = {};
    for (const [d, p] of Object.entries(S.plans)) if (d !== date) p.ids.forEach((id) => { uses[id] = (uses[id] || 0) + 1; });
    return { need: needOf(date), date, uses, last: E.lastWorn(S.log) };
  }

  const TITLES = { semana: 'Looks da semana', armario: 'Meu armário', agenda: 'Agenda', paradas: 'Peças paradas' };
  const tab = () => (TITLES[location.hash.slice(1)] ? location.hash.slice(1) : 'semana');

  function render() {
    const t = tab(), rail = view.querySelector('.rail')?.scrollLeft;
    $('title').textContent = TITLES[t];
    document.querySelectorAll('nav a').forEach((a) => (a.hash === `#${t}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('idle-n').textContent = idle().length || '';
    const ex = items.some((i) => i.example) || S.events.some((e) => e.example);
    $('notice').innerHTML = (persistent ? '' : '<div><span class="bad">Este navegador não está guardando dados: o que você mudar some ao fechar.</span></div>')
      + (ex ? '<div><span>Roupas, agenda e clima de exemplo, para você ver como funciona.</span><button type="button" class="link" data-act="clear-demo">Começar com as minhas</button></div>' : '');
    view.innerHTML = { semana: vWeek, armario: vCloset, agenda: vAgenda, paradas: vIdle }[t]();
    if (rail) view.querySelector('.rail')?.scrollTo(rail, 0);
  }

  // ---- semana ----
  const HOOK = '<svg class="hook" viewBox="0 0 44 34" aria-hidden="true"><path d="M22 20v-4q7-2 7-7t-7-5-7 4M22 20 4 32h36Z"/></svg>';
  const EMPTY = `<div class="empty">${Art.garment('camiseta', '#c4124f')}<h2>Seu armário está vazio</h2><p>Escolha fotos das suas roupas, várias de uma vez se quiser. Com partes de cima, de baixo e calçados, os looks já aparecem.</p><button type="button" class="main" data-act="new-item">Adicionar roupas</button></div>`;
  function cityBar() {
    if (framed) return '<div class="bar"><p class="small gap">Nesta prévia a previsão ao vivo é bloqueada. Toque no clima de um dia para mudar e ver o look se refazer.</p><button type="button" data-act="reshuffle">Refazer os não fixados</button></div>';
    return `<div class="bar"><form data-form="city"><label for="city">Cidade da previsão<input id="city" value="${esc(S.city?.name || '')}" placeholder="Ex.: Curitiba" autocomplete="off" required></label><button>Buscar</button></form>
      <p class="small gap" role="status">${wxMsg ? `<span class="bad">${esc(wxMsg)}</span>` : S.city ? 'Previsão: <a href="https://open-meteo.com/" target="_blank" rel="noopener" style="color:inherit">Open-Meteo</a>' : 'Informe a cidade para usar a previsão real.'}</p>
      <button type="button" data-act="reshuffle">Refazer os não fixados</button></div>`;
  }
  function vWeek() {
    if (!items.some((i) => !i.out)) return EMPTY;
    const y = E.addDays(today, -1), yp = S.past;
    const ask = S.past?.date === y && !S.log[y] && S.dismissed !== y && yp.ids.every(byId)
      ? `<div class="bar"><p>Ontem você usou <b>${esc(yp.ids.map((id) => byId(id).name).join(', '))}</b>?</p><button type="button" data-act="past-yes">Usei</button><button type="button" class="link" data-act="past-no">Não usei</button></div>` : '';
    const html = ask + vDay(today) + `<h2 class="next">Próximos dias</h2>` + cityBar() + `<div class="rail" tabindex="0" role="group" aria-label="Looks dos próximos dias">${E.week(today).slice(1).map(vDay).join('')}</div>`;
    seen = Object.fromEntries(E.week(today).map((d) => [d, S.plans[d].ids]));
    return html;
  }
  let seen = {}; // o que já estava na tela: só a peça nova se anima
  function vDay(d) {
    const now = d === today;
    const p = S.plans[d], parts = p.ids.map(byId).filter(Boolean), wx = S.weather[d], evs = E.eventsOn(S.events, d), need = needOf(d), worn = !!S.log[d];
    const slot = (cat, empty) => {
      const i = parts.find((x) => x.cat === cat), a = `data-date="${d}" data-cat="${cat}"${worn ? ' disabled' : ''}`;
      return i ? `<button type="button" class="pc p-${cat}${seen[d] && !seen[d].includes(i.id) ? ' new' : ''}" data-act="swap" ${a} aria-label="${esc(i.name)}, trocar" title="${esc(i.name)}">${pic(i)}</button>`
        : `<button type="button" class="pc none p-${cat}" data-act="swap" ${a}>${empty}</button>`;
    };
    const dress = parts.some((x) => x.cat === 'dress'), al = worn ? [] : E.lookAlerts(parts, need);
    return `<article class="${now ? 'today' : 'day'}">${now ? '' : `<div class="date"><b>${esc(short(d))}</b><small>${esc(fDate(d))}</small></div>${HOOK}`}
      <div class="look">${dress ? slot('dress') : slot('top', 'Parte de cima') + slot('bottom', 'Parte de baixo')}${slot('layer', need.layer ? 'Pôr casaco' : 'Sem casaco')}${slot('shoes', 'Calçado')}${slot('extra', 'Acessório')}</div>
      ${now ? `<div class="info"><div class="date"><h2>Hoje, ${esc(fDay(d))}</h2><small>${esc(fFull(d))}</small></div><p class="names">${esc(new Intl.ListFormat('pt-BR').format(parts.map((i) => i.name)))}</p>` : ''}
      <button type="button" class="wx" data-act="wx" data-date="${d}" aria-label="Ajustar clima">${Art.weather(wx?.kind)}<div>${wx ? `<b>${wx.min}° a ${wx.max}°</b><br><span>${wx.rain}% de chuva${wx.src === 'manual' ? ', ajustado' : ''}</span>` : '<b>Sem previsão</b><br><span>Informar o clima</span>'}</div></button>
      <ul class="ev">${evs.map((e) => `<li>${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}</li>`).join('') || '<li class="small">Agenda livre</li>'}</ul>
      ${al.map((a) => `<p class="warn">${esc(a)}</p>`).join('')}
      <div class="acts">${worn ? '<button type="button" class="on wide" data-act="worn">Usado hoje. Desfazer</button>' : `
        <button type="button" data-act="another" data-date="${d}">Outro look</button><button type="button" class="${p.locked ? 'on' : ''}" aria-pressed="${!!p.locked}" data-act="lock" data-date="${d}">${p.locked ? 'Fixado' : 'Fixar'}</button>
        ${d === today && parts.length ? '<button type="button" class="main wide" data-act="worn">Usei este look</button>' : ''}`}</div>${now ? '</div>' : ''}</article>`;
  }

  // ---- armário ----
  function closetGrid() {
    const q = filter.q.trim().toLowerCase(), last = E.lastWorn(S.log);
    const list = items.filter((i) => !i.out && (!q || i.name.toLowerCase().includes(q)) && (!filter.color || i.color === filter.color) && (!filter.cat || i.cat === filter.cat));
    const sub = (i) => { const l = last(i); return l ? `Usada ${since(E.diffDays(l, today))}` : 'Sem uso registrado'; };
    return Object.entries(CATS).map(([c, l]) => { const g = list.filter((i) => i.cat === c); return g.length ? `<h2>${l} <small>${g.length}</small></h2><div class="grid">${g.map((i) => card(i, 'edit', sub(i))).join('')}</div>` : ''; }).join('') || '<p>Nenhuma peça com esse filtro.</p>';
  }
  function vCloset() {
    const n = items.filter((i) => !i.out).length;
    if (!items.length) return EMPTY + backup();
    const used = Object.fromEntries(Object.entries(COLORS).filter(([k]) => items.some((i) => i.color === k)));
    return `<div class="bar"><label for="q">Buscar<input id="q" type="search" value="${esc(filter.q)}"></label>
      <label for="fcat">Categoria<select id="fcat"><option value="">Todas</option>${opts(CATS, filter.cat)}</select></label>
      <label for="fcor">Cor<select id="fcor"><option value="">Todas</option>${opts(used, filter.color)}</select></label><p class="small">${n} ${n === 1 ? 'peça' : 'peças'} no armário</p></div>
      <div id="grid">${closetGrid()}</div>${backup()}`;
  }
  const backup = () => `<div class="row"><p class="small gap">As fotos ficam só neste navegador.${framed ? '' : ' Faça uma cópia de segurança de vez em quando.'}</p>${framed ? '' : '<button type="button" data-act="export">Baixar cópia</button>'}<label class="btn" for="imp" tabindex="0">Restaurar cópia<input id="imp" type="file" accept=".json,application/json" hidden></label></div>`;

  // ---- agenda ----
  function vAgenda() {
    const days = Array.from({ length: 14 }, (_, i) => E.addDays(today, i));
    return `<div class="sched"><ol>${days.map((d) => { const ev = E.eventsOn(S.events, d); return `<li><div><b>${d === today ? 'Hoje' : esc(short(d))}</b><br><small>${esc(fDate(d))}</small></div><div>${ev.map((e) => `<div class="e"><div>${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}${e.weekly ? ' <small>toda semana</small>' : ''}</div><select id="oc-${esc(e.id)}-${d}" data-ev="${esc(e.id)}" aria-label="Ocasião de ${esc(e.title)}">${opts(OCCASIONS, e.occasion)}</select><button type="button" class="x" data-act="del-ev" data-id="${esc(e.id)}" aria-label="Remover ${esc(e.title)}">×</button></div>`).join('') || '<small>Livre</small>'}</div></li>`; }).join('')}</ol>
      <div style="display:grid;gap:20px"><form class="panel" data-form="event"><h2>Novo compromisso</h2>
        <label for="ev-t">O que é<input id="ev-t" required maxlength="120" placeholder="Ex.: Reunião, academia, jantar"></label>
        <div class="f"><label for="ev-d">Dia<input id="ev-d" type="date" required value="${today}" min="${today}"></label><label for="ev-h">Hora<input id="ev-h" type="time"></label></div>
        <label for="ev-o">Ocasião<select id="ev-o"><option value="">Decidir pelo nome</option>${opts(OCCASIONS)}</select></label>
        <label class="ck" for="ev-w"><input id="ev-w" type="checkbox">Repetir toda semana</label><button class="main">Adicionar</button></form>
      <div class="panel"><h2>Trazer do calendário</h2><p>Exporte o arquivo .ics do Google Agenda, Apple ou Outlook e escolha aqui. Entram os próximos 60 dias; para atualizar, importe de novo.</p><label for="ics">Arquivo .ics<input id="ics" type="file" accept=".ics,text/calendar"></label></div></div></div>`;
  }

  // ---- paradas ----
  function vIdle() {
    const list = idle(), out = items.filter((i) => i.out), max = Math.max(1, ...list.map((x) => x.days));
    const wk = E.week(today), warms = new Set(wk.filter((d) => S.weather[d]).map((d) => needOf(d).warm));
    const planned = (id) => wk.find((d) => S.plans[d]?.ids.includes(id));
    return `<div class="bar"><label for="limit">Sem uso há pelo menos<select id="limit">${opts({ 30: '30 dias', 60: '60 dias', 90: '3 meses', 180: '6 meses', 365: '1 ano' }, S.limit)}</select></label><p class="small gap">${list.length} de ${items.filter((i) => !i.out).length} peças estão paradas.</p></div>
      ${list.length ? `<ul class="idle">${list.map(({ item: i, worn, days }) => {
        const p = planned(i.id), off = i.warm && warms.size && ![...warms].some((w) => Math.abs(w - i.warm) < (i.cat === 'shoes' ? 2 : 1));
        return `<li><button type="button" class="card" data-act="edit" data-id="${esc(i.id)}" aria-label="Editar ${esc(i.name)}"><span class="thumb">${pic(i)}</span></button><div><h3>${esc(i.name)}</h3><p class="n">${days} dias</p><small>${worn ? `Último uso em ${esc(fFull(worn))}` : 'Sem uso desde que entrou no app'}${off ? '. Fora do clima desta semana' : ''}</small><div class="meter"><i style="width:${(days / max) * 100}%"></i></div></div>
        <div class="row">${p ? `<span>Já está no look de ${p === today ? 'hoje' : esc(fDay(p))}</span>` : `<button type="button" class="main" data-act="rescue" data-id="${esc(i.id)}">Usar nesta semana</button>`}<button type="button" data-act="out" data-id="${esc(i.id)}">Separar para sair</button></div></li>`; }).join('')}</ul>` : '<p style="margin-bottom:36px">Nada parado nesse período. Tudo o que está no armário está em uso.</p>'}
      ${out.length ? `<h2>Separadas para doar, vender ou consertar</h2><div class="grid">${out.map((i) => card(i, 'back', 'Tocar para devolver ao armário')).join('')}</div>` : ''}`;
  }

  // ---- janelas ----
  function open(title, html) {
    dlg.innerHTML = `<div class="head"><h2 id="dlg-t">${esc(title)}</h2><button type="button" class="x" data-act="close" aria-label="Fechar">×</button></div>${html}`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  dlg.addEventListener('close', () => { queue = []; draft = null; });

  function openSwap(date, cat) {
    const p = S.plans[date], cur = p.ids.map(byId).find((i) => i?.cat === cat), ctx = ctxOf(date);
    const cats = cat === 'dress' ? ['dress', 'top'] : cat === 'top' || cat === 'bottom' ? [cat, 'dress'] : [cat];
    const best = (a) => a.sort((x, y) => E.scoreItem(y, ctx) - E.scoreItem(x, ctx));
    const sec = cats.map((c) => { const l = best(items.filter((i) => !i.out && i.cat === c && i !== cur)); return l.length ? `<h3>${CATS[c]}</h3><div class="grid">${l.map((i) => card(i, 'choose', i.styles.includes(ctx.need.occasion) ? OCCASIONS[ctx.need.occasion] : `Fora da ocasião`)).join('')}</div>` : ''; }).join('');
    open(cur ? `Trocar ${cur.name}` : `Escolher: ${CATS[cat].toLowerCase()}`, `<p class="small">As que mais combinam com o dia vêm primeiro.</p>${sec || '<p>Não há outra peça desse tipo no armário.</p>'}${cur && ['layer', 'extra'].includes(cat) ? '<button type="button" data-act="choose" data-id="">Tirar do look</button>' : ''}`);
    dlg.dataset.date = date; dlg.dataset.cat = cat;
  }
  function choose(id) {
    const { date, cat } = dlg.dataset, n = byId(id), old = S.plans[date].ids.map(byId).filter(Boolean);
    const drop = !n ? [cat] : n.cat === 'dress' ? ['top', 'bottom', 'dress'] : n.cat === 'top' || n.cat === 'bottom' ? [n.cat, 'dress'] : [n.cat];
    const parts = old.filter((i) => !drop.includes(i.cat)); if (n) parts.push(n);
    if (n && cat === 'dress' && n.cat === 'top') { // saiu o vestido: completa com a melhor parte de baixo
      const ctx = ctxOf(date), b = items.filter((i) => !i.out && i.cat === 'bottom').sort((x, y) => E.scoreItem(y, ctx) + E.harmony(y, n) - E.scoreItem(x, ctx) - E.harmony(x, n))[0];
      if (b) parts.push(b);
    }
    dlg.close();
    undoable('Look alterado e fixado.', () => { S.plans[date] = { ...S.plans[date], ids: parts.map((i) => i.id), locked: true }; commit(); });
  }

  function openWx(date) {
    const w = S.weather[date];
    open(`Clima de ${date === today ? 'hoje' : fDay(date)}`, `<form class="f" data-form="wx" data-date="${date}"><label for="wmin">Mínima (°C)<input id="wmin" type="number" min="-40" max="55" required value="${w?.min ?? ''}"></label><label for="wmax">Máxima (°C)<input id="wmax" type="number" min="-40" max="55" required value="${w?.max ?? ''}"></label><label class="all" for="wrain">Chance de chuva (%)<input id="wrain" type="number" min="0" max="100" required value="${w?.rain ?? 0}"></label><button class="main all">Salvar e refazer o look</button></form>`);
  }

  // Formulário da peça. draft guarda foto e estado; queue, as próximas fotos.
  function openItem(it) {
    draft = it ? { ...it, isNew: false } : { isNew: true, kind: 'camiseta', color: 'preto', warm: 1, styles: ['casual'], rain: false, name: '' };
    const d = draft, last = it ? E.lastWorn(S.log)(it) : '';
    open(it ? 'Editar peça' : 'Adicionar roupa', `<form class="f" data-form="item">
      <div class="all photo"><span class="thumb" id="prev">${pic(d)}</span><label for="ph">Foto<input id="ph" type="file" accept="image/*"${it ? '' : ' multiple'}><small id="ph-s" role="status">${it ? 'Escolha outra para substituir.' : 'Pode escolher várias: abro uma ficha para cada.'}</small></label></div>
      <label for="i-k">Tipo<select id="i-k">${kindOpts(d.kind)}</select></label><label for="i-c">Cor principal<select id="i-c">${opts(COLORS, d.color)}</select></label>
      <label class="all" for="i-n">Nome<input id="i-n" maxlength="60" value="${esc(d.name)}" placeholder="Se deixar vazio, uso tipo e cor"></label>
      <label for="i-w">Peso<select id="i-w">${opts(WARM, d.warm)}</select></label><label for="i-l">Último uso, se lembrar<input id="i-l" type="date" max="${today}" value="${last || ''}"></label>
      <fieldset class="all"><legend>Serve para</legend>${Object.entries(OCCASIONS).map(([k, l]) => `<label class="ck" for="s-${k}"><input id="s-${k}" type="checkbox"${d.styles.includes(k) ? ' checked' : ''}>${l}</label>`).join('')}<p class="bad" id="i-err" role="alert"></p></fieldset>
      <label class="ck all" for="i-r"><input id="i-r" type="checkbox"${d.rain ? ' checked' : ''}>Aguenta chuva</label>
      <div class="all row"><button class="main" id="i-save">Salvar</button>${it ? '<button type="button" class="link" data-act="del">Excluir peça</button>' : ''}</div></form>`);
  }
  function applyKind(k) {
    const d = KINDS[k]; $('i-w').value = d.warm; $('i-r').checked = !!d.rain;
    for (const o in OCCASIONS) $(`s-${o}`).checked = d.styles.includes(o);
  }
  const redraw = () => { if (!draft.photo) $('prev').innerHTML = pic({ kind: $('i-k').value, color: $('i-c').value }); };

  async function readPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const r = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * r)); c.height = Math.max(1, Math.round(img.naturalHeight * r));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return { photo: c.toDataURL('image/jpeg', 0.82), color: mainColor(g, c.width, c.height) };
    } finally { URL.revokeObjectURL(url); }
  }
  // Cor mais comum no centro da foto, onde a roupa costuma estar. É só um palpite.
  function mainColor(g, w, h) {
    const x = w * 0.35 | 0, y = h * 0.35 | 0, p = g.getImageData(x, y, Math.max(1, w * 0.3 | 0), Math.max(1, h * 0.3 | 0)).data, votes = {};
    const pal = Object.entries(COLORS).filter(([, c]) => !c.print).map(([k, c]) => [k, ...[1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16))]);
    for (let i = 0; i < p.length; i += 4 * 23) {
      let b = 1e9, n = ''; for (const [k, r, gg, bb] of pal) { const e = (p[i] - r) ** 2 * 0.3 + (p[i + 1] - gg) ** 2 * 0.59 + (p[i + 2] - bb) ** 2 * 0.2; if (e < b) { b = e; n = k; } }
      votes[n] = (votes[n] || 0) + 1;
    }
    return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  }
  async function loadPhoto(file) {
    const me = draft, st = $('ph-s'); st.textContent = 'Preparando a foto…'; $('i-save').disabled = true;
    try {
      const r = await readPhoto(file); if (draft !== me) return;
      draft.photo = r.photo; $('i-c').value = r.color; $('prev').innerHTML = pic(draft);
      st.textContent = `Cor sugerida pela foto: confira.${queue.length ? ` Faltam mais ${queue.length}.` : ''}`;
    } catch { if (draft === me) st.innerHTML = '<span class="bad">Não consegui abrir essa foto. Use JPG, PNG ou WebP.</span>'; }
    if (draft === me) $('i-save').disabled = false;
  }
  function submitItem() {
    const styles = Object.keys(OCCASIONS).filter((k) => $(`s-${k}`).checked);
    if (!styles.length) { $('i-err').textContent = 'Marque ao menos uma ocasião.'; return; }
    const kind = $('i-k').value, color = $('i-c').value, lw = $('i-l').value || null;
    const { isNew, example, ...base } = draft;
    const it = { ...base, id: base.id || uid(), added: base.added || today, kind, cat: KINDS[kind].cat, color, warm: +$('i-w').value, styles, rain: $('i-r').checked, lastWorn: base.lastWorn || null,
      name: $('i-n').value.trim() || `${KINDS[kind].label} ${COLORS[color].label.toLowerCase()}` };
    if (isNew) { it.lastWorn = lw; items.push(it); } else {
      // corrigir a data vale mais que os registros posteriores a ela
      if (lw !== E.lastWorn(S.log)(byId(it.id))) { it.lastWorn = lw; for (const d in S.log) if (!lw || d > lw) S.log[d] = S.log[d].filter((x) => x !== it.id); }
      items[items.findIndex((i) => i.id === it.id)] = it;
    }
    saveItem(it); commit();
    const next = queue.shift();
    if (next) { const rest = queue; openItem(); queue = rest; loadPhoto(next); toast(`${it.name} salva.`); } else { dlg.close(); toast(`${it.name} salva.`); }
  }

  // ---- previsão ----
  async function refreshWx() {
    if (!S.city) return; const run = ++wxRun;
    try {
      const w = await Weather.forecast(S.city); if (run !== wxRun) return;
      const manual = Object.fromEntries(Object.entries(S.weather).filter(([, x]) => x.src === 'manual'));
      S.weather = { ...w, ...manual }; wxMsg = '';
    } catch (e) { if (run !== wxRun) return; wxMsg = Object.keys(S.weather).some((d) => d >= today) ? `Previsão não atualizada. ${e.message}` : e.message; }
    commitQuiet();
  }
  // Não redesenha por cima de quem está digitando.
  function commitQuiet() { replan(); saveMeta(); if (!view.contains(document.activeElement) || !/INPUT|SELECT/.test(document.activeElement.tagName)) render(); }
  async function searchCity(name) {
    const run = ++wxRun; wxMsg = 'Buscando…'; render();
    try {
      const l = await Weather.findCity(name); if (run !== wxRun) return;
      wxMsg = ''; render();
      if (l.length === 1) return setCity(l[0]);
      open('Qual delas?', `<div style="display:grid;gap:8px">${l.map((c, i) => `<button type="button" data-act="city" data-n="${i}">${esc(c.name)}</button>`).join('')}</div>`); dlg.cities = l;
    } catch (e) { if (run === wxRun) { wxMsg = e.message; render(); } }
  }
  function setCity(c) { S.city = c; S.weather = {}; if (dlg.open) dlg.close(); commit(); refreshWx(); }

  // ---- cópia de segurança ----
  function exportAll() {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'armario-capsula', v: 1, items, state: S })], { type: 'application/json' }));
    a.href = u; a.download = `armario-${today}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4);
  }
  const isDate = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  async function importAll(file) {
    try {
      const j = JSON.parse(await file.text()); if (j.app !== 'armario-capsula' || !Array.isArray(j.items)) throw 0;
      const good = j.items.filter((i) => i && typeof i.id === 'string' && KINDS[i.kind]).map((i) => ({
        id: i.id, name: String(i.name).slice(0, 60), kind: i.kind, cat: KINDS[i.kind].cat, color: COLORS[i.color] ? i.color : 'preto', warm: [0, 1, 2, 3].includes(i.warm) ? i.warm : KINDS[i.kind].warm,
        styles: (Array.isArray(i.styles) ? i.styles : []).filter((s) => OCCASIONS[s]), rain: !!i.rain, lastWorn: isDate(i.lastWorn) ? i.lastWorn : null, added: isDate(i.added) ? i.added : today, out: !!i.out, example: !!i.example,
        ...(/^data:image\/(jpeg|png|webp);base64,/.test(i.photo) ? { photo: i.photo } : {}) }));
      const s = j.state || {}, dated = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(([d, x]) => isDate(d) && f(x)));
      const strs = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');
      const next = { ...fresh(), limit: +s.limit || 60, log: dated(s.log, strs), plans: dated(s.plans, (p) => p && strs(p.ids)),
        weather: dated(s.weather, (w) => w && [w.min, w.max, w.rain].every(Number.isFinite)),
        events: (Array.isArray(s.events) ? s.events : []).filter((e) => e && isDate(e.date) && OCCASIONS[e.occasion]).map((e) => ({ ...e, id: String(e.id), title: String(e.title), time: String(e.time || '') })),
        city: s.city && Number.isFinite(s.city.lat) && Number.isFinite(s.city.lon) ? { name: String(s.city.name), lat: s.city.lat, lon: s.city.lon } : null };
      undoable(`Cópia restaurada: ${good.length} peças.`, () => { items = good; S = next; replan(); Store.replace(items, S).catch(fail); render(); }); refreshWx();
    } catch { toast('Esse arquivo não é uma cópia deste app.'); }
  }

  // ---- ações ----
  const act = {
    close: () => dlg.close(),
    'new-item': () => openItem(),
    edit: ({ id }) => openItem(byId(id)),
    del: () => { const id = draft.id, n = draft.name; dlg.close(); undoable(`${n} excluída.`, () => { items = items.filter((i) => i.id !== id); Store.delItem(id).catch(fail); commit(); }); },
    swap: ({ date, cat }) => openSwap(date, cat),
    choose: ({ id }) => choose(id),
    wx: ({ date }) => openWx(date),
    city: ({ n }) => setCity(dlg.cities[n]),
    another: ({ date }) => {
      const p = S.plans[date], before = p.ids.join();
      S.plans[date] = { ...p, locked: false, skip: [...(p.skip || []), ...(p.base ? [p.base] : [])] }; commit();
      if (S.plans[date].ids.join() === before) toast('Não há outra combinação com as peças atuais.');
    },
    lock: ({ date }) => { const p = S.plans[date]; p.locked = !p.locked; commit(); },
    reshuffle: () => undoable('Looks refeitos.', () => { for (const d of E.week(today)) { const p = S.plans[d]; if (!p.locked && p.base) p.skip = [...(p.skip || []), p.base]; } commit(); }),
    worn: () => { if (S.log[today]) delete S.log[today]; else { S.log[today] = [...S.plans[today].ids]; toast('Uso registrado.'); } commit(); },
    'past-yes': () => { S.log[S.past.date] = S.past.ids; commit(); },
    'past-no': () => { S.dismissed = S.past.date; commit(); },
    'del-ev': ({ id }) => { const e = S.events.find((x) => x.id === id); undoable(e.weekly ? 'Compromisso semanal removido.' : 'Compromisso removido.', () => { S.events = S.events.filter((x) => x !== e); commit(); }); },
    out: ({ id }) => undoable('Peça separada. Ela não entra mais nos looks.', () => { const i = byId(id); i.out = true; saveItem(i); commit(); }),
    back: ({ id }) => undoable('Peça de volta ao armário.', () => { const i = byId(id); i.out = false; saveItem(i); commit(); }),
    rescue: ({ id }) => {
      let best = null; const active = items.filter((i) => !i.out);
      for (const d of E.week(today)) { if (S.plans[d].locked || S.log[d]) continue; const l = E.buildLook(active, ctxOf(d), { force: id }); if (l && (!best || l.score > best.score)) best = { ...l, d }; }
      if (!best) return toast('Todos os dias estão fixados. Solte um para encaixar esta peça.');
      undoable(`${byId(id).name} entrou no look de ${best.d === today ? 'hoje' : fDay(best.d)}.`, () => { S.plans[best.d] = { ...S.plans[best.d], ids: best.ids, base: best.base, locked: true }; commit(); });
    },
    'clear-demo': () => undoable('Exemplos removidos.', () => {
      items = items.filter((i) => !i.example); const has = (id) => byId(id);
      S.events = S.events.filter((e) => !e.example); S.weather = Object.fromEntries(Object.entries(S.weather).filter(([, w]) => w.src !== 'demo'));
      S.plans = {}; S.past = null; for (const d in S.log) { S.log[d] = S.log[d].filter(has); if (!S.log[d].length) delete S.log[d]; }
      replan(); Store.replace(items, S).catch(fail); render();
    }),
    export: exportAll,
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) act[b.dataset.act](b.dataset); });
  document.addEventListener('keydown', (e) => { if (e.target.htmlFor === 'imp' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('imp').click(); } });

  document.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target.dataset.form;
    if (f === 'city') searchCity($('city').value);
    if (f === 'item') submitItem();
    if (f === 'event') {
      const title = $('ev-t').value.trim(); if (!title) return;
      const ev = { id: uid(), title, date: $('ev-d').value, time: $('ev-h').value, occasion: $('ev-o').value || E.guessOccasion(title), weekly: $('ev-w').checked };
      S.events.push(ev); commit(); toast(`Adicionado como ${OCCASIONS[ev.occasion].toLowerCase()}.`); $('ev-t').focus();
    }
    if (f === 'wx') {
      let min = Math.round(+$('wmin').value), max = Math.round(+$('wmax').value); const rain = Math.round(+$('wrain').value); if (min > max) [min, max] = [max, min];
      S.weather[e.target.dataset.date] = { min, max, rain, kind: rain >= 50 ? 'rain' : rain >= 25 ? 'cloud' : 'sun', src: 'manual' }; dlg.close(); commit();
    }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { filter.q = e.target.value; $('grid').innerHTML = closetGrid(); } });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'fcat' || t.id === 'fcor') { filter[t.id === 'fcat' ? 'cat' : 'color'] = t.value; $('grid').innerHTML = closetGrid(); }
    if (t.id === 'limit') { S.limit = +t.value; commit(); $('limit').focus(); }
    if (t.dataset.ev) { S.events.find((x) => x.id === t.dataset.ev).occasion = t.value; const id = t.id; commit(); $(id)?.focus(); }
    if (t.id === 'i-k') { applyKind(t.value); redraw(); }
    if (t.id === 'i-c') redraw();
    if (t.id === 'ph' && t.files.length) { const [a, ...rest] = t.files; queue = rest; loadPhoto(a); }
    if (t.id === 'imp' && t.files[0]) { importAll(t.files[0]); t.value = ''; }
    if (t.id === 'ics' && t.files[0]) {
      const text = await t.files[0].text(); if (!text.includes('BEGIN:VCALENDAR')) return toast('Esse arquivo não é um calendário .ics.');
      const got = E.parseICS(text, today, E.addDays(today, 60)), ids = new Set(got.map((x) => x.id));
      undoable(`${got.length} ${got.length === 1 ? 'compromisso importado' : 'compromissos importados'}. Confira as ocasiões.`, () => { S.events = [...S.events.filter((x) => !ids.has(x.id)), ...got]; commit(); });
    }
  });
  window.addEventListener('hashchange', () => { seen = {}; render(); window.scrollTo(0, 0); view.focus({ preventScroll: true }); });

  // Guarda o look de ontem antes de a semana andar.
  function rollover() {
    const y = E.addDays(today, -1), p = S.plans[y];
    if (p?.ids.length && !S.log[y]) S.past = { date: y, ids: p.ids };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && E.iso() !== today && !dlg.open) { today = E.iso(); rollover(); commit(); refreshWx(); } });

  (async () => {
    const got = await Store.open(); persistent = got.ok;
    if (got.meta) { items = got.items; S = { ...fresh(), ...got.meta }; rollover(); }
    else { const d = Demo(today); items = d.items; S = { ...fresh(), events: d.events, weather: d.weather }; replan(); await Store.replace(items, S).catch(fail); }
    replan(); saveMeta(); render(); refreshWx();
    if (window.isSecureContext && location.protocol !== 'file:' && 'serviceWorker' in navigator && !framed) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
