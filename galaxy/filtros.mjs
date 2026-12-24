// Regras: o que é um S24/S25 Ultra novo, de loja confiável, e como ler preço e cupom.
const ENT = { amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ', apos: "'" };
export const decodificar = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);

export const texto = (html) => decodificar(html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// "4.265,60" -> 4265.6 | "4265,60" | "4.319" | "3999"
export const numero = (s) => Number(s.replace(/\./g, '').replace(',', '.'));

const NAO_NOVO = /semi\s*-?\s*nov|\busad[oa]s?\b|recondicionad|refurbished|renewed|reembalad|vitrine|mostruario|caixa aberta|open ?box|de segunda mao|trocafy|trocafone/;
const IMPORTADO = /argentin|importad|internacional|international|(versao|version) global|global version|garantia oficial samsung (?!brasil)/;
const ACESSORIO = /\bcapas?\b|capinha|\bcase\b|pelicula|protetor|\bcabo\b|\bsuporte\b|pulseira|compativel|\bpara\b.{0,40}s2[45] ?ultra/;

// Devolve { modelo, gb } ou null se não for um aparelho novo que interessa.
export function identificar(titulo, minimoGb = 256) {
  const t = semAcento(titulo);
  const modelos = new Set([...t.matchAll(/\bs(2[45])\s*ultra\b/g)].map((m) => m[1]));
  if (modelos.size !== 1) return null;
  // Em kits ("Celular + capa"), só a parte antes do "+" decide se é acessório.
  if (NAO_NOVO.test(t) || IMPORTADO.test(t) || ACESSORIO.test(t.split(/\s\+\s/)[0])) return null;
  const tamanhos = [...t.matchAll(/(\d+)\s*(gb|tb)\b/g)].map((m) => +m[1] * (m[2] === 'tb' ? 1024 : 1));
  const maior = Math.max(0, ...tamanhos);
  // Até 16 GB é memória RAM. Os dois modelos só existem a partir de 256 GB.
  const gb = maior > 16 ? maior : null;
  if (gb && gb < minimoGb) return null;
  return { modelo: `S${[...modelos][0]} Ultra`, gb };
}

export function loja(s) {
  const t = semAcento(s);
  if (/ali ?express/.test(t)) return null; // inclui "Magalu no AliExpress"
  if (/amazon|amzn/.test(t)) return 'Amazon';
  if (/magalu|magazine ?luiza|magazine ?voce/.test(t)) return 'Magalu';
  if (/mercado ?livre|meli\.la/.test(t)) return 'Mercado Livre';
  if (/shopee/.test(t)) return 'Shopee';
  if (/kabum/.test(t)) return 'KaBuM!';
  if (/^samsung$|loja samsung|samsung\.com|(na|da|pela|site) samsung\b/.test(t)) return 'Samsung';
  return null;
}

// Cupom mostrado no cartão da Amazon: "R$ 200 de desconto com cupom" / "10% off com cupom".
export function cupomAmazon(t, preco) {
  const m = t.match(/(?:(R\$\s?[\d.,]*\d)|(\d{1,2})\s?%)[^R%]{0,40}?cupom/i)
    ?? t.match(/cupom\s+(?:de\s+)?(?:(R\$\s?[\d.,]*\d)|(\d{1,2})\s?%)/i);
  if (!m) return null;
  const desconto = m[1] ? numero(m[1].replace(/R\$\s?/, '')) : preco * m[2] / 100;
  if (!(desconto > 0 && desconto < preco * 0.5)) return null;
  return { descricao: m[0].trim(), preco: Math.round((preco - desconto) * 100) / 100 };
}

// Código do aparelho: final ZTO é o da versão vendida no Brasil.
export function versao(t) {
  const c = [...t.matchAll(/\bSM-S9[23]8B[A-Z0-9]{3}([A-Z]{3})\b/gi)].map((m) => m[1].toUpperCase());
  if (!c.length) return null;
  return c.every((x) => x === 'ZTO') ? 'nacional' : 'outra';
}

// Um post de canal de ofertas (HTML do t.me/s/...) vira uma oferta ou null.
export function lerPost(html, minimoGb) {
  const corpo = html.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/)?.[1];
  const id = html.match(/data-post="([^"]+)"/)?.[1];
  const data = html.match(/<time[^>]*datetime="([^"]+)"/)?.[1] ?? html.match(/datetime="([^"]+)"/)?.[1];
  if (!corpo || !id || !data) return null;
  const linhas = corpo.replace(/<s>[\s\S]*?<\/s>/g, ' ').split(/<br\s*\/?>/).map(texto).filter((l) => /[a-z0-9]/i.test(l));
  const titulo = linhas.slice(0, 3).find((l) => identificar(l, minimoGb));
  if (!titulo) return null;
  const tudo = linhas.join('\n');
  if (/semi\s*-?\s*nov|recondicionad|caixa aberta|vitrine/.test(semAcento(tudo))) return null;
  let preco = null;
  for (const m of tudo.matchAll(/R\s?\$\s?(\d[\d.]*(?:,\d{1,2})?)/g)) {
    const antes = tudo.slice(Math.max(0, m.index - 8), m.index);
    const depois = tudo.slice(m.index + m[0].length, m.index + m[0].length + 20);
    if (/\d\s?x\s*(de\s*)?$/i.test(antes) || /\bde\s*:?\s*$/i.test(antes) || /^\s*(off|de (desconto|cashback))/i.test(depois)) continue;
    const v = numero(m[1]);
    if (v >= 1500) { preco = v; break; }
  }
  const resto = linhas.filter((l) => l !== titulo);
  const links = [...corpo.matchAll(/href="([^"]+)"/g)].map((m) => decodificar(m[1]));
  const linhaLoja = resto.find((l) => /oferta n[ao] |📍|🏪/.test(l))?.replace(/.*(oferta n[ao] |📍|🏪)/, '').replace(/:?\s*https?:.*/, '').trim()
    ?? resto.join('\n').match(/R\$[^\n(]*\(([^)]+)\):?\s*http/)?.[1];
  const nomeLoja = linhaLoja ? loja(linhaLoja) : loja(links.join(' ')) ?? loja(resto.join(' '));
  if (!preco || !nomeLoja) return null;
  const cupom = corpo.match(/cupo(?:m|ns)[^<]{0,20}<code>([^<]+)/i)?.[1] ?? tudo.match(/[Cc]upo(?:m|ns):?\s+([A-Z0-9]{4,})\b/)?.[1] ?? null;
  return { id, data, titulo, preco, loja: nomeLoja, cupom, link: links.find((l) => !/t\.me\//.test(l)) ?? `https://t.me/${id}`, post: `https://t.me/${id}` };
}
