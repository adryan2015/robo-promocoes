// De onde vêm os preços. Cada fonte devolve uma lista de ofertas ou lança erro.
import { identificar, loja, numero, texto, decodificar, cupomAmazon, versao, lerPost } from './filtros.mjs';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function baixar(url, valido = () => true) {
  let erro;
  for (let i = 0; i < 2; i++) {
    if (i) await espera(4000);
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'alerta-preco/1.0', 'Accept-Language': 'pt-BR,pt;q=0.9' },
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const h = await r.text();
      if (!valido(h)) throw new Error('página sem os dados esperados');
      return h;
    } catch (e) { erro = e; }
  }
  throw new Error(`${new URL(url).hostname}: ${erro.message}`);
}

const next = (h) => JSON.parse(h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
const temNext = (h) => h.includes('__NEXT_DATA__');

export function cartoesAmazon(h, minimoGb) {
  const p = h.split('data-component-type="s-search-result"');
  const vistos = new Set(), lista = [];
  for (let i = 1; i < p.length; i++) {
    const asin = [...p[i - 1].matchAll(/data-asin="(\w{10})"/g)].pop()?.[1];
    const titulo = decodificar(p[i].match(/<h2[^>]*aria-label="([^"]+)"/)?.[1] ?? '').replace(/^Anúncio patrocinado – /, '');
    const bruto = p[i].match(/a-offscreen">\s*R\$(?:\s|&nbsp;)*([\d.,]+)/)?.[1];
    const id = identificar(titulo, minimoGb);
    if (!asin || !bruto || !id || vistos.has(asin)) continue;
    const base = numero(bruto);
    if (base < 1500) continue;
    vistos.add(asin);
    const cupom = cupomAmazon(texto(p[i]), base);
    lista.push({ ...id, asin, titulo, preco: cupom?.preco ?? base, cupom: cupom?.descricao ?? null });
  }
  return lista;
}

export function vendedorAmazon(h) {
  const bloco = (id) => { const i = h.indexOf(`id="${id}"`); return i < 0 ? '' : texto(h.slice(h.indexOf('>', i) + 1, i + 6000)); };
  const tudo = `${bloco('fulfillerInfoFeature_feature_div')} ${bloco('merchantInfoFeature_feature_div')}`;
  const nome = tudo.match(/Vendido(?: por)?\s+(.+?)(?=\s+(?:Vendido|Enviado|Devolu|Pagamento|<)|$)/)?.[1] ?? null;
  const vendido = nome?.trim().replace(/^(.+) \1$/, '$1') ?? null; // a página repete o nome
  const junto = /Enviado (?:e|\/) vendido (?:por |pela )?Amazon(?:\.com\.br)?(?=\s|$)/i.test(tudo) && /^Amazon(\.com\.br)?$/.test(vendido ?? '');
  const envio = junto || /Enviado (?:por|pela)\s+Amazon/.test(tudo);
  return { vendedor: junto ? 'Amazon.com.br' : vendido, confiavel: junto || (envio && /^Amazon(\.com\.br)?$/.test(vendido ?? '')) };
}

async function amazon(cfg) {
  const ofertas = [];
  for (const n of [25, 24]) {
    const h = await baixar(`https://www.amazon.com.br/s?k=galaxy+s${n}+ultra+256gb`, (x) => x.includes('s-search-result'));
    const cartoes = cartoesAmazon(h, cfg.armazenamento_minimo_gb).filter((c) => c.modelo === `S${n} Ultra`).sort((a, b) => a.preco - b.preco);
    // Abre os anúncios do mais barato para o mais caro até achar um vendido pela própria Amazon.
    for (const c of cartoes.slice(0, 5)) {
      const link = `https://www.amazon.com.br/dp/${c.asin}`;
      await espera(1500);
      const pagina = await baixar(link, (x) => x.includes('productTitle'));
      const v = vendedorAmazon(pagina);
      if (!v.confiavel) { console.log(`  Amazon: ignorado ${c.preco} de "${v.vendedor ?? 'vendedor não identificado'}"`); continue; }
      ofertas.push({ ...c, loja: 'Amazon', vendedor: 'Amazon (vendido e entregue)', confirmado: true, versao: versao(texto(pagina)), link });
      break;
    }
    await espera(1500);
  }
  return ofertas;
}

export function produtosKabum(h, minimoGb) {
  const lista = next(h).props.pageProps.data.catalogServer.data;
  return lista.flatMap((p) => {
    const id = identificar(p.name, minimoGb);
    const vendedor = p.sellerName ?? '';
    const confiavel = !p.flags?.isMarketplace || /^(kabum!?|magalu|magazine luiza|samsung)$/i.test(vendedor.trim());
    if (!id || !p.available || p.flags?.isOpenbox || !confiavel) return [];
    const preco = p.priceWithDiscount || p.price;
    if (!(preco >= 1500)) return [];
    return [{ ...id, titulo: p.name, preco, cupom: null, loja: 'KaBuM!', vendedor: vendedor || 'KaBuM!', confirmado: true,
      versao: versao(`${p.name} ${p.description ?? ''}`), link: `https://www.kabum.com.br/produto/${p.code}` }];
  });
}

async function kabum(cfg) {
  const paginas = await Promise.all([25, 24].map((n) => baixar(`https://www.kabum.com.br/busca/galaxy-s${n}-ultra`, temNext)));
  return paginas.flatMap((h) => produtosKabum(h, cfg.armazenamento_minimo_gb));
}

async function comparador(site, cfg) {
  const min = cfg.armazenamento_minimo_gb, paginas = new Set(), ofertas = [];
  const incluir = (titulo, preco, nome, idOferta, terceiro) => {
    const id = identificar(titulo, min), l = loja(nome ?? '');
    if (id && l && !terceiro && preco >= 1500) ofertas.push({ ...id, titulo, preco, cupom: null, loja: l, vendedor: null, confirmado: false, link: `${site}/lead?oid=${idOferta}` });
  };
  for (const n of [25, 24]) {
    const { hits } = next(await baixar(`${site}/search?q=galaxy%20s${n}%20ultra%20256gb`, temNext)).props.initialReduxState.hits;
    for (const x of hits) {
      if (!identificar(x.name, min)) continue;
      if (x.type === 'product') paginas.add(x.url);
      else incluir(x.name, x.price, x.merchantName, x.sourceId, false);
    }
  }
  if (!paginas.size && !ofertas.length) throw new Error(`${new URL(site).hostname}: nenhum Galaxy encontrado (o site pode ter mudado)`);
  for (const p of [...paginas].slice(0, 6)) {
    await espera(800);
    const { offerList } = next(await baixar(site + p, temNext)).props.initialReduxState.offers;
    for (const o of offerList) incluir(o.name, o.price, o.sellerName, o.id, o.sellerIsMarketplace);
  }
  return ofertas;
}

// Buscapé e Zoom são do mesmo grupo: o Zoom só entra se o Buscapé falhar.
const comparadores = (cfg) => comparador('https://www.buscape.com.br', cfg).catch((e) => {
  console.log(`  Buscapé falhou (${e.message}), tentando o Zoom`);
  return comparador('https://www.zoom.com.br', cfg);
});

async function canal(nome, cfg, agora) {
  const ofertas = new Map();
  for (const n of [25, 24]) {
    const h = await baixar(`https://t.me/s/${nome}?q=s${n}+ultra`, (x) => x.includes('tgme_'));
    for (const bloco of h.split('tgme_widget_message_wrap').slice(1)) {
      const p = lerPost(bloco, cfg.armazenamento_minimo_gb);
      if (!p || agora - new Date(p.data) > cfg.idade_maxima_post_horas * 3600e3) continue;
      ofertas.set(p.id, { ...identificar(p.titulo, cfg.armazenamento_minimo_gb), ...p, vendedor: null, confirmado: false });
    }
  }
  return [...ofertas.values()];
}

export async function coletar(cfg, agora = new Date()) {
  const fontes = {
    Amazon: () => amazon(cfg), 'KaBuM!': () => kabum(cfg), 'Buscapé/Zoom': () => comparadores(cfg),
    ...Object.fromEntries(cfg.canais.map((c) => [`t.me/${c}`, () => canal(c, cfg, agora)])),
  };
  const nomes = Object.keys(fontes), falhas = {}, ofertas = [];
  const r = await Promise.allSettled(nomes.map((n) => fontes[n]()));
  r.forEach((x, i) => {
    if (x.status === 'rejected') { falhas[nomes[i]] = x.reason.message; return; }
    ofertas.push(...x.value.map((o) => ({ ...o, fonte: nomes[i] })));
  });
  // Amazon e KaBuM! lidas direto valem mais que o comparador, que não mostra o vendedor.
  return { falhas, nomes, ofertas: ofertas.filter((o) => !(o.fonte === 'Buscapé/Zoom' && ['Amazon', 'KaBuM!'].includes(o.loja) && !falhas[o.loja])) };
}
