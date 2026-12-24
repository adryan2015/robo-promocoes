// Decide o que avisar e monta as mensagens do Telegram.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const reais = (v) => `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
const hora = (d) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
const gb = (o) => (!o.gb ? '256 GB ou mais' : o.gb >= 1024 ? `${o.gb / 1024} TB` : `${o.gb} GB`);
const chave = (o) => [o.modelo, o.gb ?? 256, o.loja, o.post ? 'canal' : 'loja'].join('|');

export function escolher(ofertas, estado, cfg, agora = new Date()) {
  const melhores = new Map();
  for (const o of ofertas) {
    if (o.preco >= cfg.avisar_abaixo_de) continue;
    const k = chave(o);
    if (!melhores.has(k) || o.preco < melhores.get(k).preco) melhores.set(k, o);
  }
  return [...melhores].filter(([k, o]) => {
    const a = estado.avisados[k];
    if (!a) return true;
    if (o.post && o.post === a.post) return false;
    return o.preco <= a.preco * 0.99 || agora - new Date(a.quando) > cfg.repetir_aviso_apos_dias * 864e5;
  }).map(([k, o]) => ({ k, o })).sort((a, b) => a.o.preco - b.o.preco);
}

const CONFERIR = {
  Amazon: 'vendido e entregue pela Amazon', Magalu: 'vendido pela Magalu ou loja oficial', 'Mercado Livre': 'loja oficial',
  Shopee: 'Shopee Mall oficial', 'KaBuM!': 'vendido pela KaBuM! ou Magalu', Samsung: 'site oficial samsung.com.br',
};

export function mensagem(o, cfg, agora = new Date()) {
  const l = [
    o.preco < cfg.oferta_muito_boa_abaixo_de ? '🔥🔥 <b>OFERTA MUITO BOA</b> 🔥🔥' : '📱 <b>Preço bom no Galaxy</b>',
    `<b>Galaxy ${o.modelo}</b> (${gb(o)})`, '',
    `💰 <b>${reais(o.preco)}</b>${o.post ? ' (preço do post, normalmente Pix e já com cupom)' : ' no Pix/à vista'}`,
    `🏷 Cupom: ${o.cupom ? `<code>${esc(o.cupom)}</code>` : 'nenhum informado'}`,
    `🏪 Loja: ${esc(o.loja)}`,
    `👤 Vendedor: ${o.confirmado ? `${esc(o.vendedor)} ✅` : `não confirmado. Confira se é ${CONFERIR[o.loja]}`}`,
    `🇧🇷 ${o.versao === 'nacional' ? 'Versão nacional (código ZTO) ✅' : o.versao === 'outra' ? '⚠️ O código do aparelho pode não ser o brasileiro. Confira antes' : 'Confira se é versão nacional, com garantia Samsung Brasil'}`,
  ];
  if (o.preco < cfg.desconfiar_abaixo_de) l.push('🚨 Muito abaixo do mercado: pode ser erro de preço ou golpe. Confira bem o vendedor.');
  l.push('', `👉 <a href="${esc(o.link)}">Abrir a oferta</a>`);
  if (o.post) l.push(`📣 <a href="${esc(o.post)}">Post original</a>, publicado em ${hora(o.data)}`);
  l.push(`<i>${esc(o.titulo.slice(0, 120))}</i>`, `🕒 Checado em ${hora(agora)} via ${esc(o.fonte)}`);
  return l.join('\n');
}

export function resumo(ofertas, falhas, cfg, titulo, agora = new Date()) {
  const l = [`📊 <b>${titulo}</b>`, ''];
  for (const m of ['S25 Ultra', 'S24 Ultra']) {
    l.push(`<b>Galaxy ${m}</b>`);
    const porLoja = new Map();
    for (const o of ofertas.filter((x) => x.modelo === m).sort((a, b) => a.preco - b.preco)) if (!porLoja.has(o.loja)) porLoja.set(o.loja, o);
    if (!porLoja.size) l.push('nenhuma oferta nova agora');
    for (const o of porLoja.values()) l.push(`• ${reais(o.preco)}: <a href="${esc(o.link)}">${esc(o.loja)}</a> (${gb(o)}${o.confirmado ? '' : ', vendedor a conferir'})`);
    l.push('');
  }
  l.push(`Aviso abaixo de ${reais(cfg.avisar_abaixo_de)}; destaque abaixo de ${reais(cfg.oferta_muito_boa_abaixo_de)}.`);
  const f = Object.keys(falhas);
  if (f.length) l.push(`⚠️ Sem leitura agora: ${esc(f.join(', '))}`);
  l.push(`🕒 ${hora(agora)}`);
  return l.join('\n');
}
