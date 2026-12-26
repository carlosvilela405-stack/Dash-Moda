// Exemplos do primeiro acesso. Tudo leva example:true e some em "Começar com as minhas".
window.Demo = function (today) {
  const E = window.Engine;
  const rows = [
    ['Camiseta branca', 'camiseta', 'branco', 5], ['Camiseta marinho', 'camiseta', 'marinho', 12], ['Camisa azul', 'camisa', 'azul', 9],
    ['Camisa branca', 'camisa', 'branco', 6], ['Blusa de seda', 'blusa', 'rosa', 20], ['Tricô cinza', 'trico', 'cinza', 31],
    ['Blusa florida', 'blusa', 'estampado', 143], ['Top de treino', 'regata', 'roxo', 4], ['Calça preta', 'calca', 'preto', 3],
    ['Calça bege', 'calca', 'bege', 10], ['Jeans reto', 'jeans', 'jeans', 2], ['Saia midi', 'saia', 'verde', 97], ['Legging', 'legging', 'preto', 4],
    ['Vestido vinho', 'vestido', 'vinho', 38], ['Blazer preto', 'blazer', 'preto', 8], ['Jaqueta jeans', 'jaqueta', 'jeans', 14],
    ['Casaco de lã', 'casaco', 'marrom', 176], ['Capa de chuva', 'capa', 'amarelo', 25], ['Tênis branco', 'tenis', 'branco', 1],
    ['Mocassim', 'sapato', 'marrom', 6], ['Bota de cano curto', 'bota', 'preto', 18], ['Sandália de salto', 'sandalia', 'vermelho', 212],
    ['Bolsa caramelo', 'bolsa', 'marrom', 2],
  ];
  const items = rows.map(([name, kind, color, ago], n) => {
    const k = E.KINDS[kind];
    return { id: `ex${n}`, name, kind, cat: k.cat, color, warm: k.warm, styles: [...k.styles], rain: !!k.rain, lastWorn: E.addDays(today, -ago), added: E.addDays(today, -240), example: true };
  });
  const ev = [[0, '10:00', 'Reunião com cliente', 'trabalho'], [1, '09:00', 'Escritório', 'trabalho'], [1, '19:00', 'Academia', 'esporte'], [2, '14:00', 'Apresentação do projeto', 'trabalho'], [3, '20:00', 'Jantar de aniversário', 'festa'], [5, '08:00', 'Corrida no parque', 'esporte'], [6, '16:00', 'Café no centro', 'casual']];
  const events = ev.map(([n, time, title, occasion], i) => ({ id: `exev${i}`, date: E.addDays(today, n), time, title, occasion, example: true }));
  const wx = [[17, 25, 10, 'sun'], [16, 22, 70, 'rain'], [14, 19, 85, 'rain'], [15, 24, 20, 'cloud'], [18, 28, 5, 'sun'], [20, 30, 10, 'sun'], [19, 27, 35, 'cloud']];
  const weather = Object.fromEntries(wx.map(([min, max, rain, kind], i) => [E.addDays(today, i), { min, max, rain, kind, src: 'demo' }]));
  return { items, events, weather };
};
