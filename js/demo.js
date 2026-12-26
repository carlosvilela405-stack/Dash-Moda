// Exemplos do primeiro acesso, com fotos reais (créditos em creditos.html). Tudo leva example:true e some em "Começar com as minhas".
window.Demo = function (today) {
  const E = window.Engine;
  // nome, tipo, cor, dias desde o último uso, foto, [ocasiões]
  const rows = [
    ['Camiseta branca', 'camiseta', 'branco', 5, 'camiseta-branca'], ['Camiseta menta', 'camiseta', 'verde', 12, 'camiseta-menta', ['casual', 'esporte']], ['Top preto', 'regata', 'preto', 4, 'top-preto'],
    ['Camisa azul', 'camisa', 'azul', 9, 'camisa-azul'], ['Camisa branca', 'camisa', 'branco', 6, 'camisa-branca'], ['Camisa rosa', 'camisa', 'rosa', 21, 'camisa-rosa'],
    ['Blusa de babado', 'blusa', 'branco', 16, 'blusa-babado'], ['Blusa florida', 'blusa', 'estampado', 143, 'blusa-florida'], ['Regata de cetim', 'blusa', 'verde', 20, 'regata-cetim', ['festa', 'casual']],
    ['Tricô laranja', 'trico', 'laranja', 31, 'trico-laranja'], ['Gola alta marinho', 'trico', 'marinho', 40, 'gola-marinho'], ['Gola alta branca', 'trico', 'branco', 28, 'gola-branca'],
    ['Calça preta', 'calca', 'preto', 3, 'calca-preta'], ['Pantalona água', 'calca', 'verde', 11, 'pantalona-agua'], ['Calça marinho', 'calca', 'marinho', 10, 'calca-marinho'], ['Pantalona lilás', 'calca', 'roxo', 33, 'pantalona-lilas'], ['Calça cinza', 'calca', 'cinza', 15, 'calca-cinza'],
    ['Jeans flare', 'jeans', 'jeans', 2, 'jeans-flare'], ['Jeans reto', 'jeans', 'jeans', 8, 'jeans-reto'], ['Short jeans', 'short', 'jeans', 26, 'short-jeans'], ['Legging preta', 'legging', 'preto', 4, 'legging-preta'],
    ['Saia caramelo', 'saia', 'marrom', 18, 'saia-caramelo'], ['Saia azul', 'saia', 'azul', 24, 'saia-azul'], ['Saia plissada dourada', 'saia', 'amarelo', 97, 'saia-dourada'], ['Saia de onça', 'saia', 'estampado', 30, 'saia-onca'],
    ['Vestido de folhas', 'vestido', 'estampado', 38, 'vestido-folhas'], ['Vestido cereja', 'vestido', 'vermelho', 45, 'vestido-cereja'], ['Vestido preto', 'vestido', 'preto', 22, 'vestido-preto', ['trabalho', 'festa']], ['Vestido rosa', 'vestido', 'rosa', 52, 'vestido-rosa', ['trabalho', 'festa']],
    ['Blazer bege', 'blazer', 'bege', 8, 'blazer-bege'], ['Blazer creme', 'blazer', 'branco', 17, 'blazer-creme'], ['Casaquinho de tweed', 'blazer', 'bege', 35, 'casaquinho-tweed'], ['Jaqueta jeans', 'jaqueta', 'jeans', 14, 'jaqueta-jeans'], ['Jaqueta de couro', 'jaqueta', 'vermelho', 176, 'jaqueta-couro', ['casual', 'festa']],
    ['Casaco cinza', 'casaco', 'cinza', 48, 'casaco-cinza'], ['Casaco de tweed', 'casaco', 'azul', 44, 'casaco-tweed'], ['Capa de chuva', 'capa', 'bege', 25, 'capa-chuva'],
    ['Tênis branco', 'tenis', 'branco', 1, 'tenis-branco', ['casual']], ['Tênis de corrida', 'tenis', 'rosa', 4, 'tenis-rosa', ['esporte']], ['Mocassim preto', 'sapato', 'preto', 6, 'mocassim-preto'], ['Scarpin creme', 'sapato', 'bege', 13, 'scarpin-creme'], ['Scarpin marinho', 'sapato', 'marinho', 29, 'scarpin-marinho'],
    ['Sandália rosé', 'sandalia', 'bege', 19, 'sandalia-rose'], ['Sandália de fita', 'sandalia', 'laranja', 34, 'sandalia-fita'], ['Sandália pink', 'sandalia', 'rosa', 212, 'sandalia-pink', ['festa']], ['Bota preta', 'bota', 'preto', 18, 'bota-preta'], ['Bota vinho', 'bota', 'vinho', 27, 'bota-vinho'],
    ['Bolsa laranja', 'bolsa', 'laranja', 7, 'bolsa-laranja'], ['Bolsa bege', 'bolsa', 'bege', 2, 'bolsa-bege'], ['Bolsa de camurça', 'bolsa', 'marrom', 9, 'bolsa-camurca'], ['Bolsa rosa', 'bolsa', 'rosa', 23, 'bolsa-rosa'], ['Bolsa vermelha', 'bolsa', 'vermelho', 41, 'bolsa-vermelha'], ['Bolsa preta', 'bolsa', 'preto', 5, 'bolsa-preta'],
  ];
  const items = rows.map(([name, kind, color, ago, file, styles], n) => {
    const k = E.KINDS[kind];
    return { id: `ex${n}`, name, kind, cat: k.cat, color, warm: k.warm, styles: styles || [...k.styles], rain: !!k.rain, lastWorn: E.addDays(today, -ago), added: E.addDays(today, -240), example: true, photo: `img/roupas/${file}.webp`, cut: true };
  });
  const ev = [[0, '10:00', 'Reunião com cliente', 'trabalho'], [1, '15:00', 'Café no centro', 'casual'], [2, '14:00', 'Apresentação do projeto', 'trabalho'], [3, '20:00', 'Jantar de aniversário', 'festa'], [4, '09:00', 'Escritório', 'trabalho'], [5, '08:00', 'Corrida no parque', 'esporte'], [6, '16:00', 'Cinema com as amigas', 'casual']];
  const events = ev.map(([n, time, title, occasion], i) => ({ id: `exev${i}`, date: E.addDays(today, n), time, title, occasion, example: true }));
  const wx = [[17, 25, 10, 'sun'], [19, 28, 10, 'sun'], [13, 18, 70, 'rain'], [21, 30, 5, 'sun'], [15, 22, 20, 'cloud'], [18, 27, 5, 'sun'], [16, 23, 35, 'cloud']];
  const weather = Object.fromEntries(wx.map(([min, max, rain, kind], i) => [E.addDays(today, i), { min, max, rain, kind, src: 'demo' }]));
  return { items, events, weather };
};
