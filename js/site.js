// Página inicial. As demonstrações usam o mesmo motor do app (engine.js), com as roupas de exemplo.
(function () {
  const E = window.Engine, $ = (id) => document.getElementById(id);
  const today = E.iso(), demo = window.Demo(today), items = demo.items, byId = (id) => items.find((i) => i.id === id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 860px)');
  const last = E.lastWorn({}), cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const day = (d, o) => new Intl.DateTimeFormat('pt-BR', o).format(E.parse(d));
  const list = (l) => new Intl.ListFormat('pt-BR').format(l);
  const names = (parts) => list(parts.map((i) => i.name.toLowerCase()));

  // ---- monte um look: só as peças novas entram em cena ----
  const form = $('demo'); let shown = [];
  function draw(parts) {
    return Art.look(parts, (i, cls, img) => `<span class="${cls}${shown.includes(i.id) ? '' : ' new'}">${img}</span>`, false);
  }
  function update() {
    const t = +$('t').value, wet = $('wet').checked, occasion = form.oc.value;
    $('t-o').textContent = `${t}°`;
    const need = E.dayNeed({ min: t - 8, max: t, rain: wet ? 80 : 5 }, [{ occasion }]);
    const { ids } = E.buildLook(items, { need, date: today, uses: {}, last }), parts = ids.map(byId);
    if (ids.join() === shown.join()) return;
    $('stage').innerHTML = draw(parts); shown = ids; $('monte').style.setProperty('--bg', Art.tone(parts));
    $('result').innerHTML = `<b>${cap(names(parts))}.</b> Tudo sai de um armário de exemplo com ${items.length} peças.`;
  }
  form.addEventListener('input', update); form.addEventListener('submit', (e) => e.preventDefault());

  // ---- semana ----
  const plans = E.planWeek({ items, events: demo.events, weather: demo.weather, plans: {}, log: {}, today }), used = [];
  const track = $('track'), week = $('sete-dias');
  track.innerHTML = E.week(today).map((d) => {
    const w = demo.weather[d], ev = E.eventsOn(demo.events, d), parts = plans[d].ids.map(byId); used.push(Art.tone(parts, used.slice(-3)));
    return `<article class="wday"><div class="field" style="--bg:${used.at(-1)}"><b>${cap(day(d, { weekday: 'long' }).replace('-feira', ''))}</b>${Art.look(parts)}</div><p>${Art.weather(w.kind)}<b>${w.min}° a ${w.max}°</b><small>${ev.map((e) => e.title).join(' e ') || 'Agenda livre'}</small></p></article>`;
  }).join('');
  let travel = 0;
  function pin() {
    week.classList.remove('pinned'); week.style.height = ''; track.style.transform = '';
    if (narrow.matches || calm.matches || innerHeight < 600) { track.tabIndex = 0; return; }
    week.classList.add('pinned'); track.removeAttribute('tabindex');
    travel = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    week.style.height = `${innerHeight + travel}px`; scrolled();
  }
  function scrolled() {
    $('nav').classList.toggle('solid', scrollY > 40);
    if (week.classList.contains('pinned')) track.style.transform = `translate3d(${-Math.max(0, Math.min(travel, scrollY - week.offsetTop))}px,0,0)`;
  }

  // ---- peças paradas ----
  const idle = E.idleItems(items, {}, today, 60);
  $('tags').innerHTML = idle.map(({ item: i, days }) => `<button type="button" data-id="${i.id}" aria-pressed="false"><span>${Art.pic(i, true)}</span><b>${i.name}</b><em>${days} <small>dias</small></em></button>`).join('');
  function rescue(id) {
    let best = null;
    for (const d of E.week(today)) {
      const need = E.dayNeed(demo.weather[d], E.eventsOn(demo.events, d)), l = E.buildLook(items, { need, date: d, uses: {}, last }, { force: id });
      if (l && (!best || l.score > best.score)) best = { ...l, d };
    }
    const w = demo.weather[best.d], ev = E.eventsOn(demo.events, best.d)[0], when = best.d === today ? 'Hoje' : cap(day(best.d, { weekday: 'long' })), parts = best.ids.map(byId);
    $('answer').innerHTML = `${Art.look(parts, (i, cls, img) => `<span class="${cls} new">${img}</span>`)}<p><b>${when}, ${w.min}° a ${w.max}°${ev ? `, ${ev.title.toLowerCase()}` : ''}.</b> Vai com ${names(parts.filter((i) => i.id !== id))}.</p>`;
    $('answer').style.setProperty('--bg', Art.tone([byId(id)]));
    for (const b of $('tags').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  }
  $('tags').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) rescue(b.dataset.id); });

  $('cmp').addEventListener('input', (e) => $('cmp').style.setProperty('--x', `${e.target.value}%`));

  // ---- oferta: só aparece quando js/config.js está preenchido ----
  const C = window.DASH || {};
  if (C.preco && /^https:\/\//.test(C.checkout)) {
    $('offer').innerHTML = '<span class="price"></span>';
    const p = $('offer').firstChild; p.textContent = `${C.preco} `;
    const s = document.createElement('small'); s.textContent = C.condicao || ''; p.append(s);
    const a = document.createElement('a'); a.className = 'btn big'; a.href = C.checkout; a.textContent = 'Comprar agora';
    $('buy').prepend(a); $('buy').lastElementChild.className = '';
  }
  if (C.contato) { $('mail').href = `mailto:${C.contato}`; $('mail').hidden = false; }

  update(); rescue(idle[0].item.id); pin(); scrolled();
  addEventListener('scroll', scrolled, { passive: true });
  let vw = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== vw || !narrow.matches) { vw = innerWidth; pin(); } });
  document.fonts?.ready.then(pin); addEventListener('load', pin);
})();
