// Desenhos usados quando a peça ainda não tem foto, e ícones de clima.
(function () {
  const TOP = 'M34 14 14 24 5 50l15 6 4-10v60h52V46l4 10 15-6-9-26-20-10q-16 12-32 0Z';
  const LONG = 'M35 13 17 22 5 90l14 4 9-40v52h44V54l9 40 14-4-12-68-18-9q-15 10-30 0Z';
  const COAT = 'M35 9 17 18 6 88l13 4 7-36-3 58h54l-3-58 7 36 13-4-11-70-18-9-15 8Z';
  const ln = (d) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2" stroke-linecap="round"/>`;
  const S = {
    camiseta: [TOP, ln('M32 16q18 18 36 0')],
    camisa: [LONG, ln('M50 24v82M36 14l14 12 14-12M56 50h11') + [38, 54, 70, 86].map((y) => `<circle cx="53.5" cy="${y}" r="1.6" fill="#000" opacity=".4"/>`).join('')],
    blusa: ['M36 14 20 22 8 58l18 8 2-8-6 48h56l-6-48 2 8 18-8-12-36-16-8-14 20Z', ln('M36 14l14 20 14-20M30 60q20 8 40 0')],
    trico: [LONG, ln('M34 15q16 14 32 0M28 99h44M37 40v54M50 34v60M63 40v54')],
    regata: ['M32 10q0 26-14 34v62h64V44Q68 36 68 10h-9q-9 34-18 0Z', ln('M18 98h64')],
    calca: ['M28 8h44l9 104H57L50 44l-7 68H19Z', ln('M28 17h44M38 19l-7 90M62 19l7 90')],
    jeans: ['M27 8h46l6 104H57L50 44l-7 68H21Z', ln('M27 17h46M50 17v26M30 19q2 13 13 12M70 19q-2 13-13 12M23 104h20M57 104h20')],
    saia: ['M32 18h36l20 84q-38 12-76 0Z', ln('M32 27h36M42 30l-10 74M58 30l10 74')],
    short: ['M26 24h48l10 66H56l-6-34-6 34H16Z', ln('M26 33h48M50 33v22')],
    legging: ['M31 8h38l4 104H58L50 46l-8 66H27Z', ln('M31 20h38')],
    vestido: ['M35 6q1 14-3 24l5 18-21 64q34 9 68 0L63 48l5-18q-4-10-3-24h-6q-9 22-18 0Z', ln('M37 48q13 5 26 0M42 54l-9 58M58 54l9 58')],
    macacao: ['M35 6 22 14l6 34 4 6-6 58h18l6-44 6 44h18l-6-58 4-6 6-34-13-8-15 18Z', ln('M32 52h36M50 24v28')],
    blazer: [COAT, ln('M35 9l15 52 15-52M50 61v52M29 82h13M58 82h13M35 9l-3 22 8 2M65 9l3 22-8 2')],
    jaqueta: ['M34 14 16 23 5 86l14 4 8-34v42h46V56l8 34 14-4-11-63-18-9q-16 8-32 0Z', ln('M50 19v79M27 88h46M33 62l10-5M67 62l-10-5')],
    casaco: [COAT, ln('M35 9l-6 20 21 14 21-14-6-20M50 43v70M28 78h13M59 78h13') + [54, 70, 86].map((y) => `<circle cx="44" cy="${y}" r="2.5" opacity=".4"/><circle cx="56" cy="${y}" r="2.5" opacity=".4"/>`).join('')],
    capa: ['M50 4Q32 6 32 20L17 26 6 88l13 4 7-34-4 56h56l-4-56 7 34 13-4-11-62-15-6Q68 6 50 4Z', ln('M38 22q12 14 24 0Q60 11 50 11T38 22M50 30v83M30 80h11M59 80h11')],
    tenis: ['M7 46q14 8 24-6 12 20 34 25 26 3 28 14v9H7Z', '<path d="M5 84h90v7q0 4-5 4H10q-5 0-5-4Z" fill="#fff" stroke="#0004"/>' + ln('M35 52l9-6M43 58l9-6M52 63l8-6')],
    sapato: ['M7 46q16 6 28 0 14 16 34 21 24 5 24 20H46l-4-4H28v9H7Z', ln('M35 47q-5 14-16 20M42 53q10 0 14 8')],
    bota: ['M26 10h34v52q32 6 33 28v8H52l-4-5v5H26Z', '<path d="M24 97h70v8H51l-3-4v4H24Z" fill="#000" opacity=".45"/>' + ln('M26 20h34M44 20l-3 34')],
    sandalia: ['M6 88q24-7 42-7 20 0 32-8 13 3 14 15v7H6Z', '<path d="M14 84Q12 54 30 44q8 20 2 38M52 81q4-22 22-22 10 6 14 16" fill="none" stroke="currentColor" stroke-width="6"/>'],
    bolsa: ['M14 46h72l7 58q-43 8-86 0Z', '<path d="M32 50V34q0-20 18-20t18 20v16" fill="none" stroke="currentColor" stroke-width="5"/>' + ln('M14 46q36 34 72 0M50 63v9')],
    cachecol: ['M24 20q26-14 52 0 6 14-6 22l4 66H56l-4-60-14-4-8 46H14l10-56q-8-6 0-14Z', ln('M24 34q26 14 46 8M16 82h16M57 98h17M56 90h17')],
  };
  function garment(kind, hex, print) {
    const [d, x] = S[kind] || S.camiseta;
    const dots = print ? [[36, 40], [56, 46], [44, 60], [62, 66], [36, 78], [54, 84], [46, 98]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4" fill="#fff" opacity=".75"/>`).join('') : '';
    return `<svg viewBox="0 0 100 120" aria-hidden="true" style="color:${hex}"><path d="${d}" fill="#000" opacity=".13" transform="translate(2 3)"/><path d="${d}" fill="currentColor" stroke="#0003" stroke-linejoin="round"/>${dots}${x}</svg>`;
  }
  const cloud = '<path d="M8 24q-6 0-6-5t6-5q1-7 8-7 6 0 8 6 6 0 6 6t-6 5Z" fill="light-dark(#a98896,#d3a5b6)"/>';
  const sun = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f2a91d"/>`;
  const W = {
    sun: sun(16, 16, 7) + '<path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3" stroke="#f2a91d" stroke-width="2.5" stroke-linecap="round"/>',
    cloud: sun(22, 9, 6) + cloud,
    rain: cloud + '<path d="M10 27l-1 4M17 27l-1 4M24 27l-1 4" stroke="#2f7fd6" stroke-width="2.5" stroke-linecap="round"/>',
    none: '<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 4"/>',
  };
  window.Art = { garment, weather: (k) => `<svg viewBox="0 0 32 32" aria-hidden="true">${W[k] || W.none}</svg>` };
})();
