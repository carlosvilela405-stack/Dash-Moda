# Dash-Moda: armário cápsula

Painel que guarda as fotos das suas roupas, monta looks para 7 dias conforme a previsão do tempo e a agenda, e mostra o que está parado.

## Usar

Abra `index.html` no navegador. Não há instalação nem servidor. Para publicar, qualquer hospedagem de arquivos estáticos serve (por exemplo, GitHub Pages).

O primeiro acesso traz roupas, agenda e clima de exemplo. "Começar com as minhas" apaga os exemplos.

## Onde ficam os dados

Fotos e agenda ficam só no navegador (IndexedDB) e não passam de um aparelho para outro. Em Armário, use "Baixar cópia" e "Restaurar cópia". Para a previsão, apenas a cidade é enviada à [Open-Meteo](https://open-meteo.com/) (gratuita para uso não comercial).

## Como o look é escolhido

- **Clima:** a temperatura do dia define o peso das roupas; mínima abaixo de 18° pede casaco; 50% de chuva ou mais prioriza peças à prova d'água.
- **Agenda:** vale a ocasião mais exigente do dia (festa, trabalho, esporte, casual).
- **Variedade:** evita repetir peças na semana, favorece as menos usadas e combina cores.

## Código

- `js/engine.js`: regras, sem interface
- `js/app.js`: telas; `js/store.js`: gravação; `js/weather.js`: previsão
- `js/art.js`: desenhos; `js/demo.js`: exemplos

Testes (Node 22 ou mais novo):

```bash
node --test
```
