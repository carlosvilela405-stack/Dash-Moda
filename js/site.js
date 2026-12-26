// Página inicial. As demonstrações usam o mesmo motor do app (engine.js), com as roupas de exemplo.
(function () {
  const E = window.Engine, $ = (id) => document.getElementById(id);
  const today = E.iso(), demo = window.Demo(today), items = demo.items, byId = (id) => items.find((i) => i.id === id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 860px)');
  const last = E.lastWorn({}), art = (i) => Art.garment(i.kind, E.COLORS[i.color].hex, E.COLORS[i.color].print);
  const day = (d, o) => new Intl.DateTimeFormat('pt-BR', o).format(E.parse(d));
  const list = (l) => new Intl.ListFormat('pt-BR').format(l);
  const STAND = ['shoes', 'extra'], ORDER = ['layer', 'top', 'dress', 'bottom', 'shoes', 'extra'];
  const sorted = (ids) => ids.map(byId).sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));

  // ---- arara da abertura: cada cabide é um pêndulo preso a uma mola horizontal ----
  const stage = $('stage'), live = new Map();
  let frame = 0, visible = true, W = 0, H = 0, off = 0;
  function measure() { W = stage.clientWidth; H = stage.clientHeight; off = document.documentElement.clientWidth - stage.getBoundingClientRect().left + 40; }
  function layout() {
    const on = [...live.values()].filter((p) => !p.gone).sort((a, b) => a.rank - b.rank), hang = on.filter((p) => !p.stand), stand = on.filter((p) => p.stand);
    const w = Math.min((W / Math.max(hang.length, 2)) * 1.06, H * 0.6, 300);
    const gap = Math.min(W / Math.max(hang.length, 1), w * 1.06), x0 = (W - gap * (hang.length - 1)) / 2;
    hang.forEach((p, n) => size(p, w, x0 + gap * n - w / 2));
    const s = Math.min(w * 0.62, H * 0.3);
    stand.forEach((p, n) => size(p, s, W * (stand.length > 1 ? [0.3, 0.72][n] : 0.5) - s / 2));
  }
  function size(p, w, to) { p.el.style.width = `${w}px`; p.w = w; p.to = to; }
  function show(ids) {
    for (const [id, p] of live) if (!ids.includes(id) && !p.gone) { p.gone = true; p.to = off; }
    let n = 0;
    for (const i of sorted(ids)) {
      const old = live.get(i.id);
      if (old) { old.gone = false; continue; }
      const stand = STAND.includes(i.cat), el = document.createElement('div');
      el.className = stand ? 'stand' : `hang${i.cat === 'bottom' ? ' clips' : ''}`;
      el.innerHTML = stand ? art(i) : `${Art.hanger(i.cat === 'bottom')}<span class="g">${art(i)}</span>`;
      stage.append(el);
      live.set(i.id, { el, stand, rank: ORDER.indexOf(i.cat), x: off + 90 * n++, v: 0, a: 0, av: 0, to: 0, w: 0 });
    }
    layout();
    if (calm.matches) { for (const [id, p] of live) { if (p.gone) { p.el.remove(); live.delete(id); } else { p.x = p.to; draw(p); } } } else wake();
  }
  const draw = (p) => { p.el.style.transform = `translate3d(${p.x.toFixed(1)}px,0,0) rotate(${p.a.toFixed(2)}deg)`; };
  let then = 0;
  function wake() { if (!frame && visible) { then = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min((now - then) / 1000, 0.034) || 0.016; then = now; let busy = false;
    for (const [id, p] of live) {
      const acc = (p.to - p.x) * (p.gone ? 26 : 34) - p.v * 9.5;
      p.v += acc * dt; p.x += p.v * dt;
      if (!p.stand) { p.av += (-p.a * 46 - p.av * 2.3 + acc * 0.05) * dt; p.a = Math.max(-24, Math.min(24, p.a + p.av * dt)); }
      if (p.gone && p.x > off - 60) { p.el.remove(); live.delete(id); continue; }
      if (Math.abs(p.v) + Math.abs(p.to - p.x) + Math.abs(p.a) + Math.abs(p.av) > 0.25) busy = true; else { p.x = p.to; p.a = p.av = p.v = 0; }
      draw(p);
    }
    frame = busy && visible ? requestAnimationFrame(tick) : 0;
  }
  // Passar o cursor (ou o dedo) balança as roupas.
  $('hero').addEventListener('pointermove', (e) => {
    if (calm.matches || !e.movementX) return;
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < 0 || y > r.height) return;
    for (const p of live.values()) if (!p.stand && x > p.x && x < p.x + p.w) p.av = Math.max(-70, Math.min(70, p.av - e.movementX * 1.1));
    wake();
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(stage);

  // ---- controles da abertura ----
  const form = $('demo');
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
  let shown = '';
  function update() {
    const t = +$('t').value, wet = $('wet').checked, occasion = form.oc.value;
    $('t-o').textContent = `${t}°`;
    const wall = t < 22 ? mix([222, 203, 222], [246, 207, 218], (t - 8) / 14) : mix([246, 207, 218], [255, 200, 186], (t - 22) / 14);
    $('hero').style.backgroundColor = wet ? mix([214, 196, 210], [236, 201, 209], (t - 8) / 28) : wall;
    $('hero').classList.toggle('wet', wet);
    const need = E.dayNeed({ min: t - 8, max: t, rain: wet ? 80 : 5 }, [{ occasion }]);
    const { ids } = E.buildLook(items, { need, date: today, uses: {}, last });
    if (ids.join() === shown) return;
    shown = ids.join(); show(ids);
    const n = sorted(ids).map((i) => i.name.toLowerCase());
    $('result').innerHTML = `<b>${list(n).replace(/^./, (c) => c.toUpperCase())}.</b> Toda peça sai de um armário de exemplo com ${items.length} roupas.`;
  }
  form.addEventListener('input', update); form.addEventListener('submit', (e) => e.preventDefault());

  // ---- look montado, sem física ----
  function fit(ids) {
    return `<div class="fit">${sorted(ids).map((i, n) => `<span class="${i.cat}${['top', 'dress', 'layer'].includes(i.cat) ? ' hk' : ''}" style="--i:${n}">${['top', 'dress', 'layer'].includes(i.cat) ? Art.hanger() : ''}${art(i)}</span>`).join('')}</div>`;
  }
  const plans = E.planWeek({ items, events: demo.events, weather: demo.weather, plans: {}, log: {}, today });
  const track = $('track');
  track.innerHTML = E.week(today).map((d) => {
    const w = demo.weather[d], ev = E.eventsOn(demo.events, d), name = day(d, { weekday: 'long' }).replace('-feira', '');
    return `<article class="wday"><header><div><b>${name.replace(/^./, (c) => c.toUpperCase())}</b><small>${ev.map((e) => e.title).join(' e ') || 'Agenda livre'}</small></div><span class="wx">${Art.weather(w.kind)}${w.max}°</span></header>${fit(plans[d].ids)}</article>`;
  }).join('');

  const week = $('sete-dias');
  let travel = 0;
  function pin() {
    week.classList.remove('pinned'); week.style.height = ''; track.style.transform = '';
    if (narrow.matches || calm.matches || innerHeight < 640) { track.tabIndex = 0; return; }
    week.classList.add('pinned'); track.removeAttribute('tabindex');
    travel = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    week.style.height = `${innerHeight + travel}px`; scrolled();
  }
  function scrolled() {
    $('nav').classList.toggle('solid', scrollY > 30);
    if (week.classList.contains('pinned')) track.style.transform = `translate3d(${-Math.max(0, Math.min(travel, scrollY - week.offsetTop))}px,0,0)`;
  }

  // ---- peças paradas ----
  const idle = E.idleItems(items, {}, today, 60);
  $('tags').innerHTML = idle.map(({ item: i, days }) => `<button type="button" data-id="${i.id}" aria-pressed="false"><span>${art(i)}</span><b>${i.name}</b><em>${days} <small>dias</small></em></button>`).join('');
  function rescue(id) {
    let best = null;
    for (const d of E.week(today)) {
      const need = E.dayNeed(demo.weather[d], E.eventsOn(demo.events, d)), l = E.buildLook(items, { need, date: d, uses: {}, last }, { force: id });
      if (l && (!best || l.score > best.score)) best = { ...l, d };
    }
    const w = demo.weather[best.d], ev = E.eventsOn(demo.events, best.d)[0], when = best.d === today ? 'Hoje' : day(best.d, { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase());
    const rest = sorted(best.ids).filter((i) => i.id !== id).map((i) => i.name.toLowerCase());
    $('answer').innerHTML = `${fit(best.ids)}<p><b>${when}, ${w.min}° a ${w.max}°${ev ? `, ${ev.title.toLowerCase()}` : ''}.</b> Vai com ${list(rest)}.</p>`;
    for (const b of $('tags').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  }
  $('tags').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) rescue(b.dataset.id); });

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

  measure(); update(); rescue(idle[0].item.id); pin();
  addEventListener('scroll', scrolled, { passive: true });
  let vw = innerWidth;
  addEventListener('resize', () => { measure(); layout(); if (calm.matches) for (const p of live.values()) { p.x = p.to; draw(p); } else wake(); if (innerWidth !== vw || !narrow.matches) { vw = innerWidth; pin(); } });
  document.fonts?.ready.then(pin);
})();
