# 🤖 Robô de Promoções: milhas e Galaxy Ultra

Roda no GitHub Actions, sem precisar do PC, e avisa no Telegram quando aparece:

- **Milhas:** bônus de transferência de 90% ou mais, milheiro muito barato ou possível erro tarifário
- **Galaxy S25 Ultra e S24 Ultra novos:** preço abaixo de R$ 4.000, com destaque abaixo de R$ 3.500

## Arquivos

| Onde | O que é |
|---|---|
| `bot.py`, `config.py` | milhas: fontes e limites (`BONUS_TRANSFERENCIA_MINIMO`, `MILHEIRO_MAXIMO`) |
| `galaxy/` | alerta do Galaxy; os limites ficam em `galaxy/config.json` |
| `.github/workflows/robo.yml` | horário e execução das duas partes |
| `state.json`, `galaxy/estado.json` | memória do que já foi avisado (o robô atualiza sozinho) |

Segredos usados (Settings > Secrets and variables > Actions): `TELEGRAM_TOKEN` e `TELEGRAM_CHAT_ID`.

## Como o alerta do Galaxy decide

- Só aparelho novo, com 256 GB ou mais. Ignora usado, seminovo, recondicionado, vitrine, importado e acessório.
- Amazon: só passa se a página disser vendido e enviado pela Amazon. KaBuM!: só KaBuM!, Magalu ou Samsung.
- Magalu, Mercado Livre, Shopee e Samsung vêm do Buscapé/Zoom e de canais de ofertas. O vendedor não dá para
  confirmar automaticamente, então o aviso diz o que conferir antes de comprar.
- Avisa cada oferta uma vez. Repete se o preço cair mais 1% ou se continuar valendo depois de 3 dias.
- Às segundas manda um resumo silencioso. Avisa se uma fonte ficar mais de 24 h fora do ar.

## Testar

No GitHub: Actions > Robo de Promocoes > Run workflow, com `teste` em Galaxy. Os preços de agora chegam no Telegram.

No PC:
```bash
python bot.py --simular                  # milhas, sem enviar
node galaxy/monitor.mjs teste --mostrar  # Galaxy, sem enviar
python -m unittest discover tests        # testes das milhas
node --test galaxy/testes.test.mjs       # testes do Galaxy
```

O cron-job.org chama o robô a cada 15 minutos. O agendamento do próprio GitHub fica de reserva, mas atrasa e pula execuções.
