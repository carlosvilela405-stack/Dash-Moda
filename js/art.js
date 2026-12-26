// Imagens compartilhadas pelo app e pela página inicial: fotos das peças, fundo de cada look e ícones do clima.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const COLORS = window.Engine.COLORS;
  // Peça sem foto: usa a foto-base do tipo, tingida com a cor escolhida.
  const pic = (i, lazy) => (i.photo ? `<img${i.cut ? ' class="cut"' : ''} src="${esc(i.photo)}" alt=""${lazy ? ' loading="lazy"' : ''} decoding="async">`
    : `<span class="tint cut" style="--c:${(COLORS[i.color] || COLORS.cinza).hex};--m:url(${new URL(`img/base/${i.kind}.webp`, document.baseURI)})"></span>`);

  // Fundo de campanha: a cor da peça mais forte escolhe um tom que a faz saltar.
  const TONE = { tomate: '#ff6a45', rosa: '#ffb9d5', ceu: '#a9d1f8', manteiga: '#ffe07a', menta: '#a9dfc4', lilas: '#cfbff7' };
  const FOR = { azul: ['manteiga', 'rosa'], verde: ['rosa', 'manteiga'], amarelo: ['lilas', 'ceu'], laranja: ['ceu', 'rosa'], vermelho: ['rosa', 'ceu'], rosa: ['tomate', 'manteiga'],
    vinho: ['rosa', 'ceu'], roxo: ['manteiga', 'menta'], estampado: ['tomate', 'rosa'], jeans: ['rosa', 'manteiga'], marinho: ['ceu', 'tomate'] };
  const ORDER = ['dress', 'top', 'bottom', 'layer', 'extra', 'shoes'];
  function tone(parts, avoid = []) {
    const l = [...parts].sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
    const lead = l.find((p) => COLORS[p.color] && !COLORS[p.color].n) || l.find((p) => FOR[p.color]);
    const names = Object.keys(TONE), n = l.reduce((s, p) => s + p.id.length + p.id.charCodeAt(p.id.length - 1), 0) % names.length;
    const opts = [...(lead ? FOR[lead.color] : []), names[n], names[(n + 1) % names.length]].map((k) => TONE[k]);
    return [...opts, ...Object.values(TONE)].find((c) => !avoid.includes(c));
  }
  // Look montado como em uma foto de produto. wrap(peça, classe, imagem) decide se cada peça é botão ou não.
  function look(parts, wrap = (i, cls, img) => `<span class="${cls}">${img}</span>`, lazy = true) {
    const has = (c) => parts.some((p) => p.cat === c);
    return `<div class="look ${has('dress') ? 'd' : 't'}${has('layer') ? '1' : '0'}">${ORDER.map((c) => { const i = parts.find((p) => p.cat === c); return i ? wrap(i, `pc p-${c}`, pic(i, lazy)) : ''; }).join('')}</div>`;
  }

  const cloud = '<path d="M9 24a5.5 5.5 0 0 1-.4-11A8 8 0 0 1 24 12.6a5.8 5.8 0 0 1-.6 11.4Z" fill="#fff" stroke="currentColor" stroke-width="1.8"/>';
  const W = {
    sun: '<circle cx="16" cy="16" r="6.5" fill="#ffc21a" stroke="currentColor" stroke-width="1.8"/><path d="M16 3v3.5M16 25.5V29M3 16h3.5M25.5 16H29M6.8 6.8l2.5 2.5M22.7 22.7l2.5 2.5M25.2 6.8l-2.5 2.5M9.3 22.7l-2.5 2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    cloud: `<circle cx="22" cy="9.5" r="5" fill="#ffc21a" stroke="currentColor" stroke-width="1.8"/>${cloud}`,
    rain: `<g transform="translate(0 -4)">${cloud}</g><path d="M11 24l-1.5 4M17 24l-1.5 4M23 24l-1.5 4" stroke="#1f6fe5" stroke-width="2.2" stroke-linecap="round"/>`,
    none: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 4"/>',
  };
  window.Art = { pic, tone, look, TONE, weather: (k) => `<svg viewBox="0 0 32 32" aria-hidden="true">${W[k] || W.none}</svg>` };
})();
