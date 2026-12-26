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
  let idea = { base: '', occasion: '', skip: [], looks: [] }; // tela Combinar
  let filter = { q: '', cat: '', color: '' };
  let S = fresh();
  function fresh() { return { events: [], weather: {}, plans: {}, log: {}, city: null, limit: 60, dismissed: '', saved: [] }; }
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
    (dlg.open ? dlg : document.body).append(t); // janela aberta deixa o resto da página inerte
    t.className = 'show'; toastT = setTimeout(() => { t.className = ''; }, undo ? 9000 : 5000);
  }

  // ---- pedaços de tela ----
  const pic = (i) => Art.pic(i, true);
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

  const VIEWS = { semana: vWeek, combinar: vIdeas, armario: vCloset, agenda: vAgenda, paradas: vIdle };
  const tab = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'semana');

  function render() {
    const t = tab(), rails = [...view.querySelectorAll('.rail')].map((r) => r.scrollLeft);
    document.querySelectorAll('nav a').forEach((a) => (a.hash === `#${t === 'paradas' ? 'armario' : t}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const ex = items.some((i) => i.example) || S.events.some((e) => e.example);
    $('notice').innerHTML = (persistent ? '' : '<p>Este navegador não está guardando dados: o que você mudar some ao fechar.</p>')
      + (ex ? '<p>Você está vendo roupas de exemplo. <button type="button" data-act="clear-demo">Começar com as minhas</button></p>' : '');
    view.innerHTML = VIEWS[t]();
    view.dataset.tab = t;
    view.querySelectorAll('.rail').forEach((r, n) => r.scrollTo(rails[n] || 0, 0));
    if (dlg.open && dlg.dataset.day) openDay(dlg.dataset.day);
  }

  // ---- look: as peças montadas sobre um fundo de cor ----
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const list = (l) => new Intl.ListFormat('pt-BR').format(l);
  const SLOT = { top: 'Parte de cima', bottom: 'Parte de baixo', dress: 'Vestido', layer: 'Casaco', shoes: 'Calçado', extra: 'Acessório' };
  let seen = {}; // o que já estava na tela: só a peça nova se anima
  function collage(parts, date) {
    return Art.look(parts, (i, cls, img) => {
      const c = `${cls}${date && !(seen[date] || []).includes(i.id) ? ' new' : ''}`;
      return date && !S.log[date] ? `<button type="button" class="${c}" data-act="swap" data-date="${date}" data-cat="${i.cat}" aria-label="${esc(i.name)}, trocar">${img}</button>` : `<span class="${c}">${img}</span>`;
    }, !date);
  }
  // Tom de cada dia, sem repetir os três anteriores.
  function tones() { const l = []; return Object.fromEntries(E.week(today).map((d) => { l.push(Art.tone(partsOf(d), l.slice(-3))); return [d, l.at(-1)]; })); }
  const partsOf = (d) => S.plans[d].ids.map(byId).filter(Boolean);

  // Tudo sobre um dia: clima, compromissos, peças e ações. Serve à capa e à janela do dia.
  function detail(d) {
    const p = S.plans[d], parts = partsOf(d), wx = S.weather[d], evs = E.eventsOn(S.events, d), need = needOf(d), worn = !!S.log[d];
    const cats = [...(parts.some((x) => x.cat === 'dress') ? ['dress'] : ['top', 'bottom']), 'layer', 'shoes', 'extra'];
    return `<div class="facts"><button type="button" class="wx" data-act="wx" data-date="${d}" aria-label="Ajustar clima">${Art.weather(wx?.kind)}<span>${wx ? `<b>${wx.min}° a ${wx.max}°</b>${wx.rain}% de chuva${wx.src === 'manual' ? ', ajustado' : ''}` : '<b>Sem previsão</b>Informar o clima'}</span></button>
      <ul class="ev">${evs.map((e) => `<li>${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}</li>`).join('') || '<li>Agenda livre</li>'}</ul></div>
      <ul class="pieces">${cats.map((c) => { const i = parts.find((x) => x.cat === c); return `<li><button type="button" data-act="swap" data-date="${d}" data-cat="${c}"${worn ? ' disabled' : ''}><small>${SLOT[c]}</small><span>${i ? esc(i.name) : c === 'layer' && !need.layer ? 'Não precisa' : 'Nenhum'}</span>${worn ? '' : `<u>${i ? 'Trocar' : 'Escolher'}</u>`}</button></li>`; }).join('')}</ul>
      ${worn ? '' : E.lookAlerts(parts, need).map((a) => `<p class="warn">${esc(a)}</p>`).join('')}
      <div class="acts">${worn ? '<p>Look usado hoje.</p><button type="button" data-act="worn">Desfazer</button>' : `${d === today && parts.length ? '<button type="button" class="main wide" data-act="worn">Usei este look</button>' : ''}
        <button type="button" data-act="another" data-date="${d}">Outro look</button><button type="button" class="${p.locked ? 'on' : ''}" aria-pressed="${!!p.locked}" data-act="lock" data-date="${d}">${p.locked ? 'Fixado' : 'Fixar'}</button>`}</div>`;
  }

  // ---- hoje e semana ----
  const RACK = `<div class="rack" aria-hidden="true">${['vestido-folhas', 'casaquinho-tweed', 'saia-azul', 'bolsa-laranja', 'trico-laranja'].map((n) => `<img src="img/roupas/${n}.webp" alt="">`).join('')}</div>`;
  const EMPTY = `<div class="print empty">${RACK}<div><h1>Seu armário começa com uma foto</h1><p>Estenda a roupa na cama ou no chão, com boa luz, e fotografe. Pode escolher várias fotos de uma vez.</p><button type="button" class="main" data-act="new-item">Adicionar roupas</button></div></div>`;
  function cityBar() {
    if (framed) return '<p class="small">Nesta prévia a previsão ao vivo é bloqueada. Toque no clima do dia para mudar e ver o look se refazer.</p>';
    return `<form class="city" data-form="city"><label for="city">Cidade da previsão<input id="city" value="${esc(S.city?.name || '')}" placeholder="Ex.: Curitiba" autocomplete="off" required></label><button>Buscar</button>
      <p class="small" role="status">${wxMsg ? `<span class="bad">${esc(wxMsg)}</span>` : S.city ? 'Previsão: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>' : ''}</p></form>`;
  }
  function vWeek() {
    if (!items.some((i) => !i.out)) return EMPTY;
    const y = E.addDays(today, -1), yp = S.past;
    const ask = yp?.date === y && !S.log[y] && S.dismissed !== y && yp.ids.every(byId)
      ? `<div class="ask"><p>Ontem você usou <b>${esc(list(yp.ids.map((id) => byId(id).name)))}</b>?</p><button type="button" data-act="past-yes">Usei</button><button type="button" class="link" data-act="past-no">Não usei</button></div>` : '';
    const mine = items.filter((i) => i.photo && !i.example).length, tone = tones(), name = cap(fDay(today)).replace('-feira', '');
    const html = `${ask}<section class="cover" style="--bg:${tone[today]}"><div class="stage"><h1 style="--n:${name.length}">${esc(name)}</h1>${collage(partsOf(today), today)}</div><div class="detail"><p class="when">${esc(fFull(today))}</p>${detail(today)}</div></section>
      <section class="wrap"><div class="head2"><h2>Próximos dias</h2>${cityBar()}<button type="button" class="link" data-act="reshuffle">Refazer os não fixados</button></div></section>
      <div class="rail" tabindex="0" role="group" aria-label="Looks dos próximos dias">${E.week(today).slice(1).map((d) => vDay(d, tone[d])).join('')}</div>
      ${mine < 3 ? `<section class="print">${RACK}<div><h2>Agora com as suas roupas</h2><p>Fotografe cada peça esticada, com boa luz. O app recorta a roupa e passa a combinar o que é seu.</p><button type="button" class="main" data-act="new-item">Adicionar fotos</button></div></section>` : ''}`;
    seen = { [today]: S.plans[today].ids };
    return html;
  }
  function vDay(d, tone) {
    const wx = S.weather[d], evs = E.eventsOn(S.events, d), n = E.lookAlerts(partsOf(d), needOf(d)).length;
    return `<button type="button" class="day" data-act="day" data-date="${d}"><span class="field" style="--bg:${tone}"><b>${esc(short(d))}</b>${collage(partsOf(d))}</span><span class="cap"><span>${wx ? `${Art.weather(wx.kind)}${wx.min}° a ${wx.max}°` : 'Sem previsão'}</span></span>
      <small>${esc(evs.map((e) => e.title).join(', ') || 'Agenda livre')}</small>${S.plans[d].locked ? '<small><b>Fixado</b></small>' : n ? `<small class="bad">${n} ${n === 1 ? 'aviso' : 'avisos'}</small>` : ''}</button>`;
  }
  function openDay(d) {
    open(cap(fDay(d)), `<p class="when">${esc(fFull(d))}</p><div class="field" style="--bg:${tones()[d]}">${collage(partsOf(d), d)}</div>${detail(d)}`);
    dlg.dataset.day = d; seen[d] = S.plans[d].ids;
  }

  // ---- combinar: sugestões a partir de uma peça ou de uma ocasião ----
  function suggest(more) {
    const need = { ...needOf(today), occasion: idea.occasion, gym: false }, uses = {}, active = items.filter((i) => !i.out);
    if (!more) Object.assign(idea, { skip: [], looks: [] });
    const got = [];
    for (let n = 0; n < 24 && got.length < 6; n++) {
      const l = E.buildLook(active, { need, date: today, uses, last: E.lastWorn(S.log) }, { force: idea.base || undefined, skip: idea.skip });
      if (!l) break;
      idea.skip.push(l.base); l.ids.forEach((id) => { uses[id] = (uses[id] || 0) + 0.6; });
      const parts = l.ids.map(byId);
      if (parts.some((p) => p.cat !== 'extra' && p.id !== idea.base && !p.styles.includes(idea.occasion))) continue;
      got.push({ ids: l.ids, base: l.base });
    }
    idea.looks.push(...got); idea.end = got.length < 6;
  }
  // Diz a cor que conduz o look, para a sugestão não parecer sorteio.
  function why(parts) {
    const c = [...new Set(parts.map((p) => p.color))], strong = c.filter((k) => !COLORS[k].n).map((k) => COLORS[k].label.toLowerCase());
    return strong.length ? `${cap(list(strong))}${strong.length < c.length ? ' com neutros' : ''}` : 'Só tons neutros';
  }
  const keyOf = (ids) => [...ids].sort().join('|');
  function lookCard(ids, n, all) {
    const tn = []; for (let k = 0; k <= n; k++) tn.push(Art.tone(all[k].map(byId), tn.slice(-3)));
    const parts = ids.map(byId), on = S.saved.some((s) => keyOf(s) === keyOf(ids));
    return `<article class="idea"><div class="field" style="--bg:${tn[n]}">${collage(parts)}</div><div class="cap"><h3>${esc(why(parts))}</h3><button type="button" class="heart" data-act="save" data-n="${n}" aria-pressed="${on}" aria-label="${on ? 'Tirar dos salvos' : 'Salvar look'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20C5 15 3 11.5 3 8.5 3 6 5 4 7.5 4 9.5 4 11 5 12 6.8 13 5 14.5 4 16.5 4 19 4 21 6 21 8.5 21 11.5 19 15 12 20Z"/></svg></button></div>
      <small>${esc(list(parts.map((p) => p.name)))}</small><button type="button" class="link" data-act="wear" data-n="${n}">Vestir em um dia</button></article>`;
  }
  let shown = [];
  function vIdeas() {
    const active = items.filter((i) => !i.out); if (!active.length) return EMPTY;
    const savedTab = idea.occasion === 'salvos', base = byId(idea.base);
    if (base?.out || (idea.base && !base)) idea.base = '';
    if (!idea.occasion) idea.occasion = needOf(today).occasion;
    const stamp = JSON.stringify([idea.base, idea.occasion, active.map((i) => [i.id, i.color, i.warm, i.styles]), S.weather[today]]);
    if (!savedTab && idea.stamp !== stamp) { suggest(); idea.stamp = stamp; }
    shown = savedTab ? S.saved.filter((s) => s.every((id) => byId(id) && !byId(id).out)) : idea.looks.map((l) => l.ids);
    const tabs = Object.entries(OCCASIONS).map(([k, l]) => `<button type="button" data-act="occ" data-occ="${k}" aria-pressed="${idea.occasion === k}">${l}</button>`).join('');
    return `<section class="wrap title"><h1>${idea.base && !savedTab ? `Combine com ${esc(byId(idea.base).name.toLowerCase())}` : 'Combinações com o que você tem'}</h1></section>
      <div class="rail pick" role="group" aria-label="Escolha uma peça para combinar"><button type="button" data-act="base" data-id="" aria-pressed="${!idea.base}"><span class="thumb any">Qualquer peça</span></button>${active.map((i) => `<button type="button" data-act="base" data-id="${esc(i.id)}" aria-pressed="${idea.base === i.id}" aria-label="${esc(i.name)}"><span class="thumb">${pic(i)}</span></button>`).join('')}</div>
      <div class="tabs wrap" role="group" aria-label="Ocasião">${tabs}<button type="button" data-act="occ" data-occ="salvos" aria-pressed="${savedTab}">Salvos</button></div>
      <div class="ideas">${shown.map(lookCard).join('')}</div>
      <div class="wrap more">${savedTab ? (shown.length ? '' : '<p>Toque no coração de uma combinação para guardá-la aqui.</p>') : shown.length ? (idea.end ? '<p>Essas são todas as combinações para essa escolha. Novas peças abrem novas sugestões.</p>' : '<button type="button" data-act="more">Mostrar mais</button>') : `<p>Ainda não há peças suficientes para ${OCCASIONS[idea.occasion].toLowerCase()}. Adicione uma parte de cima, uma de baixo e um calçado que sirvam para a ocasião.</p><button type="button" class="main" data-act="new-item">Adicionar roupa</button>`}</div>`;
  }
  function openWear(ids) {
    open('Vestir em qual dia?', `<div class="days">${E.week(today).map((d) => { const wx = S.weather[d], ev = E.eventsOn(S.events, d); return `<button type="button" data-act="wear-on" data-date="${d}"${S.log[d] ? ' disabled' : ''}><b>${d === today ? 'Hoje' : esc(short(d))}</b><span>${wx ? `${wx.min}° a ${wx.max}°` : ''}</span><small>${esc(ev.map((e) => e.title).join(', ') || 'Agenda livre')}</small></button>`; }).join('')}</div>`);
    dlg.wear = ids;
  }

  // ---- armário ----
  const switcher = (t) => `<nav class="tabs wrap" aria-label="Armário"><a href="#armario"${t === 'armario' ? ' aria-current="page"' : ''}>Todas as peças</a><a href="#paradas"${t === 'paradas' ? ' aria-current="page"' : ''}>Paradas ${idle().length || ''}</a></nav>`;
  function closetGrid() {
    const q = filter.q.trim().toLowerCase(), last = E.lastWorn(S.log), order = Object.keys(CATS);
    const l = items.filter((i) => !i.out && (!q || i.name.toLowerCase().includes(q)) && (!filter.color || i.color === filter.color) && (!filter.cat || i.cat === filter.cat)).sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
    const sub = (i) => { const w = last(i); return w ? `Usada ${since(E.diffDays(w, today))}` : 'Ainda não usada'; };
    return l.length ? `<div class="grid">${l.map((i) => card(i, 'edit', sub(i))).join('')}</div>` : '<p class="wrap">Nenhuma peça com esse filtro.</p>';
  }
  function vCloset() {
    const n = items.filter((i) => !i.out).length;
    if (!items.length) return EMPTY + backup();
    const used = Object.fromEntries(Object.entries(COLORS).filter(([k]) => items.some((i) => i.color === k))), cats = Object.entries(CATS).filter(([c]) => items.some((i) => i.cat === c && !i.out));
    return `<section class="wrap title"><h1>Meu armário</h1><p>${n} ${n === 1 ? 'peça' : 'peças'}</p></section>${switcher('armario')}
      <div class="wrap filters"><div class="chips" role="group" aria-label="Categoria"><button type="button" data-act="cat" data-cat="" aria-pressed="${!filter.cat}">Tudo</button>${cats.map(([c, l]) => `<button type="button" data-act="cat" data-cat="${c}" aria-pressed="${filter.cat === c}">${l}</button>`).join('')}</div>
      <label for="fcor">Cor<select id="fcor"><option value="">Todas</option>${opts(used, filter.color)}</select></label><label for="q">Buscar<input id="q" type="search" value="${esc(filter.q)}" placeholder="Nome da peça"></label></div>
      <div id="grid">${closetGrid()}</div>${backup()}`;
  }
  const backup = () => `<div class="wrap backup"><p class="small">As fotos ficam só neste navegador.${framed ? '' : ' Faça uma cópia de segurança de vez em quando.'}</p>${framed ? '' : '<button type="button" data-act="export">Baixar cópia</button>'}<label class="btn" for="imp" tabindex="0">Restaurar cópia<input id="imp" type="file" accept=".json,application/json" hidden></label></div>`;

  // ---- agenda ----
  function vAgenda() {
    const days = Array.from({ length: 14 }, (_, i) => E.addDays(today, i));
    return `<section class="wrap title"><h1>Agenda</h1></section><div class="sched wrap"><ol>${days.map((d) => { const ev = E.eventsOn(S.events, d); return `<li><div><b>${d === today ? 'Hoje' : esc(short(d))}</b><br><small>${esc(fDate(d))}</small></div><div>${ev.map((e) => `<div class="e"><div>${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}${e.weekly ? ' <small>toda semana</small>' : ''}</div><select id="oc-${esc(e.id)}-${d}" data-ev="${esc(e.id)}" aria-label="Ocasião de ${esc(e.title)}">${opts(OCCASIONS, e.occasion)}</select><button type="button" class="x" data-act="del-ev" data-id="${esc(e.id)}" aria-label="Remover ${esc(e.title)}">×</button></div>`).join('') || '<small>Livre</small>'}</div></li>`; }).join('')}</ol>
      <div class="panels"><form class="panel" data-form="event"><h2>Novo compromisso</h2>
        <label for="ev-t">O que é<input id="ev-t" required maxlength="120" placeholder="Ex.: Reunião, academia, jantar"></label>
        <div class="f"><label for="ev-d">Dia<input id="ev-d" type="date" required value="${today}" min="${today}"></label><label for="ev-h">Hora<input id="ev-h" type="time"></label></div>
        <label for="ev-o">Ocasião<select id="ev-o"><option value="">Decidir pelo nome</option>${opts(OCCASIONS)}</select></label>
        <label class="ck" for="ev-w"><input id="ev-w" type="checkbox">Repetir toda semana</label><button class="main">Adicionar</button></form>
      <div class="panel"><h2>Trazer do calendário</h2><p>Exporte o arquivo .ics do Google Agenda, Apple ou Outlook e escolha aqui. Entram os próximos 60 dias; para atualizar, importe de novo.</p><label for="ics">Arquivo .ics<input id="ics" type="file" accept=".ics,text/calendar"></label></div></div></div>`;
  }

  // ---- paradas ----
  function vIdle() {
    const list = idle(), out = items.filter((i) => i.out);
    const wk = E.week(today), warms = new Set(wk.filter((d) => S.weather[d]).map((d) => needOf(d).warm));
    const planned = (id) => wk.find((d) => S.plans[d]?.ids.includes(id));
    return `<section class="wrap title"><h1>Peças paradas</h1><p>${list.length} de ${items.filter((i) => !i.out).length}</p></section>${switcher('paradas')}<div class="wrap"><div class="bar"><label for="limit">Sem uso há pelo menos<select id="limit">${opts({ 30: '30 dias', 60: '60 dias', 90: '3 meses', 180: '6 meses', 365: '1 ano' }, S.limit)}</select></label></div>
      ${list.length ? `<ul class="idle">${list.map(({ item: i, worn, days }) => {
        const p = planned(i.id), off = i.warm && warms.size && ![...warms].some((w) => Math.abs(w - i.warm) < (i.cat === 'shoes' ? 2 : 1));
        return `<li><button type="button" class="card" data-act="edit" data-id="${esc(i.id)}" aria-label="Editar ${esc(i.name)}"><span class="thumb">${pic(i)}</span></button><div><h3>${esc(i.name)}</h3><small>${worn ? `Último uso em ${esc(fFull(worn))}` : 'Sem uso desde que entrou no app'}${off ? '. Fora do clima desta semana' : ''}</small></div><p class="n">${days}<small>dias</small></p>
        <div class="row">${p ? `<span>Já está no look de ${p === today ? 'hoje' : esc(fDay(p))}</span>` : `<button type="button" class="main" data-act="rescue" data-id="${esc(i.id)}">Usar nesta semana</button>`}<button type="button" data-act="combine" data-id="${esc(i.id)}">Ver combinações</button><button type="button" class="link" data-act="out" data-id="${esc(i.id)}">Separar para sair</button></div></li>`; }).join('')}</ul>` : '<p class="none-idle">Nada parado nesse período. Tudo o que está no armário está em uso.</p>'}
      ${out.length ? `<h2>Separadas para doar, vender ou consertar</h2></div><div class="grid">${out.map((i) => card(i, 'back', 'Tocar para devolver ao armário')).join('')}</div>` : '</div>'}`;
  }

  // ---- janelas ----
  function open(title, html) {
    const t = $('toast'); if (dlg.contains(t)) document.body.append(t);
    delete dlg.dataset.day;
    dlg.innerHTML = `<div class="head"><h2 id="dlg-t">${esc(title)}</h2><button type="button" class="x" data-act="close" aria-label="Fechar">×</button></div>${html}`;
    if (!dlg.open) dlg.showModal();
    if (t.className) dlg.append(t);
    dlg.scrollTop = 0;
  }
  dlg.addEventListener('close', () => { queue = []; draft = null; delete dlg.dataset.day; document.body.append($('toast')); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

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
    if (date === today) dlg.close(); else openDay(date);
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
      <label class="all photo" for="ph"><span class="thumb" id="prev">${pic(d)}</span><span><b>${d.photo ? 'Trocar foto' : 'Escolher foto'}</b><small id="ph-s" role="status">${it ? 'Roupa esticada e boa luz dão o melhor recorte.' : 'Pode escolher várias: abro uma ficha para cada. Roupa esticada e boa luz dão o melhor recorte.'}</small></span><input id="ph" type="file" accept="image/*"${it ? '' : ' multiple'}></label>
      <label class="ck all" for="i-cut" id="cut-row" hidden><input id="i-cut" type="checkbox" checked>Tirar o fundo da foto</label>
      <label for="i-k">Tipo<select id="i-k">${kindOpts(d.kind)}</select></label><label for="i-c">Cor principal<select id="i-c">${opts(COLORS, d.color)}</select></label>
      <label class="all" for="i-n">Nome<input id="i-n" maxlength="60" value="${esc(d.name)}" placeholder="Se deixar vazio, uso tipo e cor"></label>
      <label for="i-w">Peso<select id="i-w">${opts(WARM, d.warm)}</select></label><label for="i-l">Último uso, se lembrar<input id="i-l" type="date" max="${today}" value="${last || ''}"></label>
      <fieldset class="all"><legend>Serve para</legend>${Object.entries(OCCASIONS).map(([k, l]) => `<label class="ck" for="s-${k}"><input id="s-${k}" type="checkbox"${d.styles.includes(k) ? ' checked' : ''}>${l}</label>`).join('')}<p class="bad" id="i-err" role="alert"></p></fieldset>
      <label class="ck all" for="i-r"><input id="i-r" type="checkbox"${d.rain ? ' checked' : ''}>Aguenta chuva</label>
      <div class="all row"><button class="main" id="i-save">Salvar</button>${it ? `<button type="button" data-act="combine" data-id="${esc(it.id)}">Ver combinações</button>` : ''}${it ? '<button type="button" class="link" data-act="del">Excluir peça</button>' : ''}</div></form>`);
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
      const raw = c.toDataURL('image/jpeg', 0.82), w = c.width, h = c.height, clean = cutout(g, w, h, await Cut.mask(c)) || cutout(g, w, h);
      return { raw, color: clean ? clean.color : mainColor(g.getImageData(w * 0.35 | 0, h * 0.35 | 0, Math.max(1, w * 0.3 | 0), Math.max(1, h * 0.3 | 0)).data), clean: clean && clean.url };
    } finally { URL.revokeObjectURL(url); }
  }
  // Com a máscara do modelo (cut.js), usa a opacidade dela. Sem máscara, tira só fundo liso: parte das bordas e apaga o que tem a mesma cor, até encontrar a roupa.
  // Devolve null quando não dá para confiar no resultado; aí vale a foto inteira.
  function cutout(g, w, h, mask) {
    const im = g.getImageData(0, 0, w, h), p = im.data, N = w * h, edge = [], bg = new Uint8Array(N), q = new Int32Array(N); let a = 0, b = 0;
    const near = (i, fn) => { const x = i % w; if (x) fn(i - 1); if (x < w - 1) fn(i + 1); if (i >= w) fn(i - w); if (i < N - w) fn(i + w); };
    if (mask) for (let i = 0; i < N; i++) bg[i] = mask[i] < 8 ? 1 : 0; else {
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
    const med = [0, 1, 2].map((k) => { const v = edge.map((i) => p[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
    const far = (i) => Math.abs(p[i * 4] - med[0]) + Math.abs(p[i * 4 + 1] - med[1]) + Math.abs(p[i * 4 + 2] - med[2]);
    const step = (a, b) => Math.abs(p[a * 4] - p[b * 4]) + Math.abs(p[a * 4 + 1] - p[b * 4 + 1]) + Math.abs(p[a * 4 + 2] - p[b * 4 + 2]);
    if (edge.filter((i) => far(i) < 70).length < edge.length * 0.8) return null;
    for (const i of edge) if (!bg[i] && far(i) < 70) { bg[i] = 1; q[b++] = i; }
    while (a < b) { const i = q[a++]; near(i, (n) => { if (!bg[n] && (far(n) < 26 || (far(n) < 110 && step(i, n) < 14))) { bg[n] = 1; q[b++] = n; } }); }
    }
    // descarta migalhas soltas: fica só o que tem ao menos 4% da maior parte
    const id = new Int32Array(N), size = [0];
    for (let s = 0; s < N; s++) {
      if (bg[s] || id[s]) continue; const k = size.length; let n = 0; a = b = 0; q[b++] = s; id[s] = k;
      while (a < b) { const i = q[a++]; n++; near(i, (m) => { if (!bg[m] && !id[m]) { id[m] = k; q[b++] = m; } }); }
      size.push(n);
    }
    const big = Math.max(...size), keep = (i) => !bg[i] && size[id[i]] >= big * 0.04;
    let x0 = w, x1 = 0, y0 = h, y1 = 0, area = 0;
    for (let i = 0; i < N; i++) if (keep(i)) { const x = i % w, y = (i / w) | 0; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (area < N * 0.06 || area > N * 0.92 || area < (x1 - x0) * (y1 - y0) * 0.25) return null;
    for (let i = 0; i < N; i++) { // contorno suave de um pixel
      if (!keep(i)) { p[i * 4 + 3] = 0; continue; }
      if (mask) { p[i * 4 + 3] = mask[i]; continue; }
      let out = 0; near(i, (n) => { if (bg[n]) out++; }); if (out) p[i * 4 + 3] = 255 - out * 70;
    }
    const c = document.createElement('canvas'), m = 4; c.width = x1 - x0 + 1 + 2 * m; c.height = y1 - y0 + 1 + 2 * m;
    c.getContext('2d').putImageData(im, m - x0, m - y0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    return { url: c.toDataURL('image/webp', 0.85), color: mainColor(p) };
  }
  function usePhoto() { const on = !!draft.clean && $('i-cut').checked; draft.photo = on ? draft.clean : draft.raw; draft.cut = on; $('prev').innerHTML = pic(draft); }
  function lab(c) {
    const [r, g, b] = c.map((v) => (v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92), f = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 0.1379;
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  // Cor mais comum da roupa (ou do centro da foto, sem recorte). É só um palpite.
  function mainColor(p) {
    const votes = {};
    const pal = Object.entries(COLORS).filter(([, c]) => !c.print).map(([k, c]) => [k, ...lab([1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16)))]);
    for (let i = 0; i < p.length; i += 4 * 23) {
      if (p[i + 3] < 200) continue;
      const [L, A, B] = lab([p[i], p[i + 1], p[i + 2]]); // o matiz pesa mais que a luz: sombra não muda a cor da roupa
      let b = 1e9, n = ''; for (const [k, l, x, y] of pal) { const e = (L - l) ** 2 * 0.35 + (A - x) ** 2 * 1.6 + (B - y) ** 2 * 1.6; if (e < b) { b = e; n = k; } }
      votes[n] = (votes[n] || 0) + 1;
    }
    return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  }
  async function loadPhoto(file) {
    const me = draft, st = $('ph-s'); st.textContent = Cut.isReady() ? 'Recortando a roupa…' : 'Preparando o recorte. A primeira foto demora um pouco mais…'; $('i-save').disabled = true;
    try {
      const r = await readPhoto(file); if (draft !== me) return;
      Object.assign(draft, { raw: r.raw, clean: r.clean }); $('i-c').value = r.color; $('i-cut').checked = true; $('cut-row').hidden = !r.clean; usePhoto();
      st.textContent = `Cor sugerida pela foto: confira.${r.clean ? '' : ' Não consegui separar a roupa do fundo, então mantive a foto inteira.'}${queue.length ? ` Faltam mais ${queue.length}.` : ''}`;
    } catch { if (draft === me) st.innerHTML = '<span class="bad">Não consegui abrir essa foto. Use JPG, PNG ou WebP.</span>'; }
    if (draft === me) $('i-save').disabled = false;
  }
  // "Saia preta", "Blazer preto"
  function colorName(kind, color) {
    const k = KINDS[kind].label.split(' ou ')[0], c = COLORS[color].label.toLowerCase();
    return `${k} ${/^\S*a\b/.test(k) ? c.replace(/o$/, 'a') : c}`;
  }
  function submitItem() {
    const styles = Object.keys(OCCASIONS).filter((k) => $(`s-${k}`).checked);
    if (!styles.length) { $('i-err').textContent = 'Marque ao menos uma ocasião.'; return; }
    const kind = $('i-k').value, color = $('i-c').value, lw = $('i-l').value || null;
    const { isNew, example, raw, clean, ...base } = draft;
    const it = { ...base, id: base.id || uid(), added: base.added || today, kind, cat: KINDS[kind].cat, color, warm: +$('i-w').value, styles, rain: $('i-r').checked, lastWorn: base.lastWorn || null,
      name: $('i-n').value.trim() || colorName(kind, color) };
    if (isNew) { it.lastWorn = lw; items.push(it); } else {
      // corrigir a data vale mais que os registros posteriores a ela
      if (lw !== E.lastWorn(S.log)(byId(it.id))) { it.lastWorn = lw; for (const d in S.log) if (!lw || d > lw) S.log[d] = S.log[d].filter((x) => x !== it.id); }
      items[items.findIndex((i) => i.id === it.id)] = it;
    }
    saveItem(it); commit();
    const next = queue.shift();
    if (next) { const rest = queue; openItem(); queue = rest; loadPhoto(next); toast(`Peça salva: ${it.name}.`); } else { dlg.close(); toast(`Peça salva: ${it.name}.`); }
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
      open('Qual delas?', `<div class="days">${l.map((c, i) => `<button type="button" data-act="city" data-n="${i}">${esc(c.name)}</button>`).join('')}</div>`); dlg.cities = l;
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
        ...(/^(data:image\/(jpeg|png|webp);base64,|img\/roupas\/[\w-]+\.webp$)/.test(i.photo) ? { photo: i.photo, cut: !!i.cut } : {}) }));
      const s = j.state || {}, dated = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(([d, x]) => isDate(d) && f(x)));
      const strs = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');
      const next = { ...fresh(), limit: +s.limit || 60, saved: (Array.isArray(s.saved) ? s.saved : []).filter(strs), log: dated(s.log, strs), plans: dated(s.plans, (p) => p && strs(p.ids)),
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
    day: ({ date }) => openDay(date),
    occ: ({ occ }) => { idea.occasion = occ; render(); },
    base: ({ id }) => { idea.base = id; const b = byId(id); if (b && (idea.occasion === 'salvos' || !b.styles.includes(idea.occasion))) idea.occasion = b.styles[0] || 'casual'; render(); },
    combine: ({ id }) => { if (dlg.open) dlg.close(); act.base({ id }); location.hash = 'combinar'; },
    more: () => { suggest(true); render(); },
    save: ({ n }) => { const ids = shown[n], k = keyOf(ids), on = S.saved.some((s) => keyOf(s) === k); S.saved = on ? S.saved.filter((s) => keyOf(s) !== k) : [...S.saved, [...ids]]; saveMeta(); render(); toast(on ? 'Look tirado dos salvos.' : 'Look salvo.'); },
    wear: ({ n }) => openWear(shown[n]),
    'wear-on': ({ date }) => { const ids = [...dlg.wear]; dlg.close(); undoable(`Look marcado para ${date === today ? 'hoje' : fDay(date)}.`, () => { S.plans[date] = { ...S.plans[date], ids, base: keyOf(ids.filter((id) => !['layer', 'extra'].includes(byId(id).cat))), locked: true }; commit(); }); },
    cat: ({ cat }) => { filter.cat = cat; document.querySelectorAll('.chips button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === cat)); $('grid').innerHTML = closetGrid(); },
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
    if (t.id === 'i-cut') usePhoto();
    if (t.id === 'fcor') { filter.color = t.value; $('grid').innerHTML = closetGrid(); }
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

  // As peças da capa se movem de leve com o cursor, cada uma na sua profundidade.
  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) view.addEventListener('pointermove', (e) => {
    const s = e.target.closest('.stage'); if (!s) return; const r = s.getBoundingClientRect();
    s.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); s.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });

  // Guarda o look de ontem antes de a semana andar.
  function rollover() {
    const y = E.addDays(today, -1), p = S.plans[y];
    if (p?.ids.length && !S.log[y]) S.past = { date: y, ids: p.ids };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && E.iso() !== today && !dlg.open) { today = E.iso(); rollover(); commit(); refreshWx(); } });

  (async () => {
    const got = await Store.open(); persistent = got.ok;
    if (got.meta) {
      items = got.items; S = { ...fresh(), ...got.meta };
      if (items.some((i) => i.example && !i.photo)) { // exemplos antigos, ainda em desenho: troca pelos de foto
        const d = Demo(today); items = [...items.filter((i) => !i.example), ...d.items]; const has = (ids) => ids.every(byId);
        S.events = [...S.events.filter((e) => !e.example), ...d.events]; S.weather = { ...d.weather, ...Object.fromEntries(Object.entries(S.weather).filter(([, w]) => w.src !== 'demo')) };
        S.saved = S.saved.filter(has); S.plans = {}; S.past = null; S.log = Object.fromEntries(Object.entries(S.log).filter(([, l]) => has(l)));
        await Store.replace(items, S).catch(fail);
      }
      rollover();
    }
    else { const d = Demo(today); items = d.items; S = { ...fresh(), events: d.events, weather: d.weather }; replan(); await Store.replace(items, S).catch(fail); }
    replan(); saveMeta(); render(); refreshWx();
    if (window.isSecureContext && location.protocol !== 'file:' && 'serviceWorker' in navigator && !framed) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
