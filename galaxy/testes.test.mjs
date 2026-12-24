import test from 'node:test';
import assert from 'node:assert/strict';
import { identificar, lerPost, loja, cupomAmazon, versao, numero } from './filtros.mjs';
import { vendedorAmazon, produtosKabum } from './fontes.mjs';
import { escolher, mensagem, reais } from './avisos.mjs';

const cfg = { avisar_abaixo_de: 4000, oferta_muito_boa_abaixo_de: 3500, desconfiar_abaixo_de: 2500, repetir_aviso_apos_dias: 3 };

test('aceita aparelhos novos', () => {
  assert.deepEqual(identificar('Celular Samsung Galaxy S25 Ultra 5G, 256GB, 12GB RAM, Titânio Cinza'), { modelo: 'S25 Ultra', gb: 256 });
  assert.deepEqual(identificar('Smartphone Samsung Galaxy S24 Ultra, 1TB, 12GB RAM'), { modelo: 'S24 Ultra', gb: 1024 });
  assert.deepEqual(identificar('S24 Ultra + Watch8: Pacote Premium'), { modelo: 'S24 Ultra', gb: null });
  assert.ok(identificar('Celular Galaxy S25 Ultra 512GB + Capa'));
  assert.ok(identificar('Smartphone Samsung Galaxy S25 Ultra 256gb 5g - Titânio Prata, Com Caneta S Pen, Galaxy Ai'));
});

test('recusa usado, acessório, importado e outros modelos', () => {
  for (const t of [
    'Smartphone Samsung Galaxy S24 Ultra 256GB, 12GB RAM - Titânio Cinza (Seminovo)', 'Usado: Galaxy S25 Ultra 256GB Cinza Muito Bom - Trocafy',
    'Celular Samsung Galaxy S24 Ultra 512 Gb 12gb Ram Recondicionado', 'Galaxy S25 Ultra 256GB vitrine', 'Galaxy S25 Ultra 256GB caixa aberta',
    'Capa Protetora Galaxy S24 Ultra, Transparente', 'Película Para Samsung Galaxy S24 Ultra', 'JETech Protetor de Tela para Galaxy S25 Ultra',
    'Cabo Para Galaxy S25 Edge Galaxy S25 Ultra', 'Galaxy S25 Ultra 256GB Garantía Oficial Samsung Argentina', 'Galaxy S25 Ultra 256GB versão global',
    'Celular Samsung Galaxy S25 5G, 256GB', 'Samsung Galaxy S24 FE 256GB', 'Galaxy S26 Ultra 256GB', 'Capinha S24, S25 FE, Plus e Ultra', 'Galaxy S25 Ultra 128GB',
  ]) assert.equal(identificar(t), null, t);
});

const post = (corpo, data = '2026-12-23T12:00:00+00:00') => `<div data-post="canal/1"><div class="js-message_text" dir="auto">${corpo}</div><time datetime="${data}"></time></div>`;

test('lê os formatos reais dos canais', () => {
  const tb = lerPost(post('<b>📱</b> <b>Samsung </b><mark><b>S25</b></mark> <mark><b>Ultra</b></mark><b> 256GB</b><br/><br/>47% OFF<br/><s>De R&#036; 7.499,00</s><br/><b>R&#036; 3.999,00</b> no Pix<br/>Use o cupom <code>TEL200</code><br/><br/>👉 Aproveite a oferta na Magazine Luiza: <a href="https://tecno.click/zen">https://tecno.click/zen</a>'));
  assert.equal(tb.preco, 3999); assert.equal(tb.loja, 'Magalu'); assert.equal(tb.cupom, 'TEL200'); assert.equal(tb.link, 'https://tecno.click/zen');
  const pe = lerPost(post('<b>Celular Samsung Galaxy </b><mark>S25</mark> <mark>Ultra</mark><b> 5G 256GB</b><br/><br/><b>💰</b> R&#036; 4265,60<br/><i><b>📍</b></i> Magalu<br/>➡️ <a href="https://pelando.promo/OFI8a">x</a>'));
  assert.equal(pe.preco, 4265.6); assert.equal(pe.loja, 'Magalu');
  const pc = lerPost(post('➡️ Galaxy S24 Ultra 256GB<br/><br/>✅ 12x de R&#036; 3.000 ou R&#036; 3.450 😱<br/>🏷 Cupom: <code>MELIF8</code><br/>🛒 <a href="https://meli.la/1sg">https://meli.la/1sg</a>'));
  assert.equal(pc.preco, 3450); assert.equal(pc.loja, 'Mercado Livre'); assert.equal(pc.cupom, 'MELIF8');
});

test('ignora loja fora da lista, usado e post que só cita o modelo', () => {
  assert.equal(lerPost(post('S25 Ultra 256GB<br/>💰 R$ 3429,00<br/>📍 AliExpress<br/><a href="https://pelando.promo/K">x</a>')), null);
  assert.equal(lerPost(post('Galaxy S25 Ultra 256GB<br/>R$ 3.200<br/>Produto recondicionado<br/>📍 Amazon')), null);
  assert.equal(lerPost(post('Mais comprados<br/>iPhone 15<br/>R$ 2.950<br/>outro<br/>S25 Ultra R$ 3.900<br/>📍 Amazon')), null);
});

test('formatos achados no histórico', () => {
  const s = lerPost(post('🌡️ 227° - Vip Galaxy S24 Ultra 256GB 12GB RAM + 1 Ano Garantia Samsung Care<br/>💰 R$ 3999,00<br/>🏪 Samsung<br/>➡️ <a href="https://promo.ninja/a">x</a>'));
  assert.equal(s.loja, 'Samsung');
  const a = lerPost(post('📱 Samsung Galaxy S24 Ultra (256 GB)<br/>Por R$ 3.949 no Pix (Amazon): <a href="https://tecno.click/yhs">https://tecno.click/yhs</a><br/>🏷 Cupom BLACK150'));
  assert.equal(a.loja, 'Amazon'); assert.equal(a.cupom, 'BLACK150');
  assert.equal(lerPost(post('📱 Samsung Galaxy S24 Ultra (256 GB)<br/>Por R$ 3.449 no Pix (Magalu no Aliexpress): <a href="https://tecno.click/q">https://tecno.click/q</a>')), null);
});

test('vendedor da Amazon', () => {
  const h = (e, v) => `<div id="fulfillerInfoFeature_feature_div" class="x"> Enviado por ${e} ${e} Vendido por ${v}</div>`.padEnd(7000) + `<div id="merchantInfoFeature_feature_div" class="x"> Vendido por ${v} Devolução </div>`;
  assert.equal(vendedorAmazon(h('Amazon', 'Amazon.com.br')).confiavel, true);
  assert.equal(vendedorAmazon(h('Amazon', 'EVOX FITNESS')).confiavel, false);
  assert.equal(vendedorAmazon(h('EVOX FITNESS', 'EVOX FITNESS')).confiavel, false);
  const j = (v) => `<div id="fulfillerInfoFeature_feature_div" class="x"> Enviado / Vendido ${v} ${v} </div>`;
  assert.deepEqual(vendedorAmazon(j('Vsr ecom')), { vendedor: 'Vsr ecom', confiavel: false });
  assert.equal(vendedorAmazon(j('Amazon.com.br')).confiavel, true);
  assert.equal(vendedorAmazon(j('Amazon Revenda')).confiavel, false);
  assert.equal(vendedorAmazon('<div></div>').confiavel, false);
});

test('KaBuM: preço no Pix e só vendedor conhecido', () => {
  const p = (x) => ({ code: 1, name: 'Galaxy S25 Ultra 256gb', available: true, price: 4000, priceWithDiscount: 3600, flags: { isMarketplace: true }, sellerName: 'Magalu', description: 'sm-s938bzsrzto', ...x });
  const h = (d) => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { data: { catalogServer: { data: d } } } } })}</script>`;
  const r = produtosKabum(h([p(), p({ sellerName: 'LOJA X' }), p({ available: false }), p({ flags: { isOpenbox: true } })]));
  assert.equal(r.length, 1); assert.equal(r[0].preco, 3600); assert.equal(r[0].versao, 'nacional');
});

test('cupom, versão, loja e números', () => {
  assert.equal(cupomAmazon('Economize 10% com cupom', 4000).preco, 3600);
  assert.equal(cupomAmazon('R$ 200,00 de desconto com cupom', 4000).preco, 3800);
  assert.equal(cupomAmazon('à vista no Pix 5% off', 4000), null);
  assert.equal(versao('SM-S938BZKUARO'), 'outra'); assert.equal(versao('nada'), null);
  assert.equal(loja('Samsung Galaxy'), null); assert.equal(loja('Samsung'), 'Samsung');
  assert.equal(numero('4.265,60'), 4265.6); assert.equal(numero('4.319'), 4319); assert.equal(reais(3999.9), 'R$ 3.999,90');
});

test('avisa uma vez, repete se cair ou depois de 3 dias', () => {
  const o = { modelo: 'S25 Ultra', gb: 256, loja: 'Amazon', preco: 3900, titulo: 'x', link: 'https://a', fonte: 'Amazon', confirmado: true, vendedor: 'Amazon' };
  const t0 = new Date('2026-12-23T12:00:00Z'), e = { avisados: {} };
  const [a] = escolher([o, { ...o, preco: 4000 }], e, cfg, t0);
  assert.equal(a.o.preco, 3900);
  e.avisados[a.k] = { preco: 3900, quando: t0.toISOString() };
  assert.equal(escolher([o], e, cfg, new Date(+t0 + 36e5)).length, 0);
  assert.equal(escolher([{ ...o, preco: 3799 }], e, cfg, new Date(+t0 + 36e5)).length, 1);
  assert.equal(escolher([o], e, cfg, new Date(+t0 + 4 * 864e5)).length, 1);
  assert.match(mensagem({ ...o, preco: 3499 }, cfg), /OFERTA MUITO BOA/);
  assert.doesNotMatch(mensagem(o, cfg), /MUITO BOA/);
  assert.match(mensagem({ ...o, preco: 2000 }, cfg), /golpe/);
});
