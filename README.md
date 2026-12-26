# Dash Moda: armário cápsula

App que guarda as fotos das suas roupas, monta looks para 7 dias conforme a previsão do tempo e a agenda, e mostra o que está parado.

## Usar

`index.html` é a página de vendas e `app.html` é o app. Abra no navegador: não há instalação nem servidor.

## Vender

Preencha `js/config.js` com preço, condição, link de pagamento (https) e e-mail de contato. Preço e botão de compra só aparecem na página com preço e link preenchidos. O pagamento não bloqueia o app: `app.html` continua aberto para quem tiver o endereço.

Antes de cobrar, contrate o plano comercial da Open-Meteo ou troque o serviço em `js/weather.js`: o plano gratuito é só para uso não comercial. Se mudar de endereço, atualize `og:image` em `index.html`.

## Publicar no GitHub Pages

1. Em conta gratuita, o repositório precisa ser público: Settings > General > Danger Zone > Change repository visibility.
2. Em Settings > Pages, em Source, escolha "Deploy from a branch".
3. Escolha a branch com o app, a pasta `/ (root)` e salve.

O site sai em `https://carlosvilela405-stack.github.io/Dash-Moda/` e se atualiza a cada envio para essa branch. Ele é público, mas cada pessoa vê só as roupas salvas no próprio navegador.

## Primeiro acesso

O app abre com roupas, agenda e clima de exemplo. "Começar com as minhas" apaga os exemplos.

## Onde ficam os dados

Fotos e agenda ficam só no navegador (IndexedDB) e não passam de um aparelho para outro. Em Armário, use "Baixar cópia" e "Restaurar cópia". Para a previsão, apenas a cidade é enviada à [Open-Meteo](https://open-meteo.com/) (gratuita para uso não comercial).

## Como o look é escolhido

- **Clima:** a temperatura do dia define o peso das roupas; mínima abaixo de 18° pede casaco; 50% de chuva ou mais prioriza peças à prova d'água.
- **Agenda:** vale a ocasião mais exigente do dia (festa, trabalho, esporte, casual).
- **Variedade:** evita repetir peças na semana, favorece as menos usadas e combina cores.

## Código

- `js/engine.js`: regras, sem interface
- `js/app.js`: telas; `js/store.js`: gravação; `js/weather.js`: previsão
- `js/art.js`: montagem dos looks e tons de fundo; `js/demo.js`: exemplos
- `js/site.js` e `css/site.css`: página de vendas
- `img/roupas/`: fotos dos exemplos; `img/base/`: foto em cinza de cada tipo, tingida quando a peça não tem foto; `img/fotos/`: fotos da página de vendas. Origem e licenças em `creditos.html`
- `js/cut.js` e `recorte/`: recorte da roupa no aparelho (U²-Net, Apache 2.0, e ONNX Runtime, MIT); baixados na primeira foto
- `css/look.css`: composição do look, usada pelo app e pela página de vendas
- `sw.js`: abre o app sem internet. Ao criar um arquivo novo do app, inclua-o na lista `FILES`
- Ao mudar CSS ou JS, troque o `?v=` das páginas HTML pelo número seguinte, para o navegador não misturar versões

Testes (Node 22 ou mais novo):

```bash
node --test
```
