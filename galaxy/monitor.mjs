// Uso: node monitor.mjs [normal|teste] [--mostrar]   (--mostrar só imprime, não envia nada)
import { readFile, writeFile } from 'node:fs/promises';
import { coletar } from './fontes.mjs';
import { escolher, mensagem, resumo } from './avisos.mjs';

const modo = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'normal';
const mostrar = process.argv.includes('--mostrar');
const arquivo = (n) => new URL(n, import.meta.url);
const token = process.env.TELEGRAM_TOKEN?.trim();
const chat = process.env.TELEGRAM_CHAT_ID?.trim();

async function telegram(metodo, corpo) {
  if (!token) throw new Error('Falta o segredo TELEGRAM_TOKEN');
  const r = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30000),
  }).then((x) => x.json(), () => { throw new Error('Não consegui falar com o Telegram'); });
  if (!r.ok) throw new Error(`Telegram recusou ${metodo}: ${r.description}`);
  return r.result;
}

async function enviar(text, silencioso = false) {
  if (mostrar) { console.log(`\n----- mensagem${silencioso ? ' (silenciosa)' : ''} -----\n${text}`); return; }
  if (!chat) throw new Error('Falta o segredo TELEGRAM_CHAT_ID');
  await telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_notification: silencioso, link_preview_options: { is_disabled: true } });
}

const cfg = JSON.parse(await readFile(arquivo('config.json'), 'utf8'));
const estado = JSON.parse(await readFile(arquivo('estado.json'), 'utf8'));
const antes = JSON.stringify(estado);
const agora = new Date();
const { ofertas, falhas, nomes } = await coletar(cfg, agora);

for (const o of [...ofertas].sort((a, b) => a.preco - b.preco)) console.log(`${o.preco.toFixed(2).padStart(9)}  ${o.modelo} ${o.gb ?? '?'}GB  ${o.loja}  [${o.fonte}]`);
for (const [n, e] of Object.entries(falhas)) console.log(`FALHA ${n}: ${e}`);

if (modo === 'teste') {
  await enviar(resumo(ofertas, falhas, cfg, 'Teste: o monitor está funcionando', agora));
  process.exit(0);
}

const salvar = async () => { if (!mostrar && JSON.stringify(estado) !== antes) await writeFile(arquivo('estado.json'), `${JSON.stringify(estado, null, 2)}\n`); };
try {
  for (const { k, o } of escolher(ofertas, estado, cfg, agora)) {
    await enviar(mensagem(o, cfg, agora));
    estado.avisados[k] = { preco: o.preco, quando: agora.toISOString(), ...(o.post && { post: o.post }) };
  }
  for (const [k, a] of Object.entries(estado.avisados)) if (agora - new Date(a.quando) > 30 * 864e5) delete estado.avisados[k];

  // Fonte fora do ar por mais de 24 h: avisa uma vez.
  for (const n of nomes) {
    const f = estado.falhas[n];
    if (!falhas[n]) { delete estado.falhas[n]; continue; }
    if (!f) estado.falhas[n] = { desde: agora.toISOString(), avisado: false };
    else if (!f.avisado && agora - new Date(f.desde) > 864e5) {
      await enviar(`⚠️ Não consigo ler <b>${n}</b> há mais de 24 h. As outras fontes continuam sendo checadas.`, true);
      f.avisado = true;
    }
  }

  // Resumo silencioso às segundas, a partir das 9h: mostra que o monitor está vivo.
  const br = new Date(agora - 3 * 3600e3), dia = br.toISOString().slice(0, 10);
  if (br.getUTCDay() === 1 && br.getUTCHours() >= 9 && estado.resumo !== dia) {
    await enviar(resumo(ofertas, falhas, cfg, 'Resumo da semana', agora), true);
    estado.resumo = dia;
  }
} finally { await salvar(); }
if (Object.keys(falhas).length === nomes.length) throw new Error('Nenhuma fonte respondeu');
