import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const index = new URL('../../outputs/oficina-v3/index.html', import.meta.url).href;

async function abrir(t, opcoes = {}) {
  const navegador = await chromium.launch({ channel: 'chrome' });
  t.after(() => navegador.close());
  const pagina = await navegador.newPage(opcoes);
  pagina.setDefaultTimeout(6000);
  const erros = [];
  pagina.on('pageerror', e => erros.push(e.message));
  pagina.on('console', m => { if (m.type() === 'error') erros.push([m.location().url, m.text()]); });
  t.after(() => assert.deepEqual(erros, []));
  return pagina;
}

async function entrar(pagina, criar = true) {
  await pagina.click(criar ? '[data-modo=criar]' : '[data-modo=entrar]');
  await pagina.fill('#nome-perfil', 'Teste da home');
  for (const numero of '1234') await pagina.click('[data-tecla="' + numero + '"]');
  await pagina.click('#entrar');
  await pagina.waitForSelector('.home-cabecalho');
}

test('home React, cena 3D, navegação e persistência de posições', async t => {
  const p = await abrir(t);
  await p.goto(process.env.OFICINA_TEST_URL || index);
  await entrar(p);
  await p.waitForSelector('.estrelas-3d');
  assert.equal(await p.locator('.estrelas-3d').evaluate(c => c.getContext('webgl2').isContextLost()), false);
  await p.click('[data-cmd=examples]');
  await p.locator('#aviso').waitFor({ state: 'hidden' });
  assert.equal(await p.locator('.home-resumo').textContent(), '9 objetos · 3 galáxias');
  for (const width of [320, 390, 670, 671, 842, 855, 1024, 1250, 1440]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : width === 1440 ? 1080 : 970 });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    if (process.env.CAPTURAS && [390, 842, 1440].includes(width)) {
      await p.screenshot({ path: join(process.env.CAPTURAS, 'home-' + width + '.jpg'), quality: 92 });
    }
  }
  const viagens = p.locator('.orbita').filter({ hasText: 'Viagens' });
  await p.click('[data-cmd=moveMap]');
  assert.equal(await p.getAttribute('[data-cmd=moveMap]', 'aria-pressed'), 'true');
  await p.click('[data-cmd=moveMap]');
  const disco = p.locator('[data-abismo-home]');
  const caixa = await disco.boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.down();
  await p.mouse.move(caixa.x, caixa.y + 60, { steps: 5 });
  await p.mouse.up();
  assert.match(await disco.getAttribute('style'), /--abismo-x/);
  await viagens.press('ArrowRight');
  const posicao = await viagens.getAttribute('data-posicao-x');
  assert.ok(Number(posicao) > 0);
  assert.equal(await viagens.locator('[data-modelo=espiral]').count(), 1);
  await viagens.click();
  await p.waitForSelector('dialog.voo-galaxia[open] canvas');
  await p.waitForSelector('.na-galaxia');
  assert.equal(await p.locator('.orbita [data-modelo=esfera]').count(), 4);
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  assert.equal(await p.locator('.estrelas-3d').count(), 0);
  const planeta = p.locator('.orbita [data-motivo=project]').first();
  const antes = await planeta.evaluate(c => c.toDataURL());
  await planeta.hover({ position: { x: 60, y: 55 } });
  assert.notEqual(await planeta.evaluate(c => c.toDataURL()), antes);
  await p.click('.orbita:has([data-motivo=project])');
  await p.waitForSelector('#detalhe [data-modelo=esfera]');
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.click('.retomar');
  await p.waitForSelector('#detalhe-titulo');
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.click('.home-acoes [data-cmd=estudio]');
  await p.waitForSelector('#estudio-titulo');
  await p.click('#visualizacao [data-cmd=lista]');
  await p.waitForSelector('#lista-titulo');
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.click('[data-abismo-home]');
  await p.waitForSelector('#lista-titulo');
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.click('[data-cmd=settings]');
  await p.click('[data-cmd=logout]');
  await entrar(p, false);
  assert.equal(await viagens.getAttribute('data-posicao-x'), posicao);
  assert.equal(await p.locator('.estrelas-3d').count(), 1);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForSelector('.estrelas-3d', { state: 'detached' });
  assert.equal(await p.locator('[data-ceu-ativo]').count(), 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForSelector('.estrelas-3d');
});

test('sem WebGL, a home offline continua aceitando ideias e galáxias', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 }, hasTouch: true, offline: true });
  await p.addInitScript(() => {
    const obter = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...args) {
      return tipo === 'webgl2' ? null : obter.call(this, tipo, ...args);
    };
  });
  await p.goto(index);
  await entrar(p);
  assert.equal(await p.locator('.estrelas-3d').count(), 0);
  assert.ok(await p.locator('#sky').isVisible());
  await p.tap('.home-acoes [data-cmd=capture]');
  await p.fill('input[name=title]', 'Esboço');
  await p.click('#painel [type=submit]');
  await p.tap('[data-cmd=newGalaxy]');
  await p.fill('input[name=name]', 'Coleção <A>');
  await p.click('#painel [type=submit]');
  await p.getByText('Coleção <A>', { exact: true }).waitFor();
  assert.equal(await p.locator('.home-resumo').textContent(), '1 objeto · 1 galáxia');
  await p.tap('.orbita[data-mapa-id]');
  await p.waitForSelector('.na-galaxia');
  assert.equal(await p.locator('.voo-galaxia').count(), 0);
  await p.tap('.titulo [data-cmd=mapa]');
  await p.tap('[data-cmd="scope:0"]');
  await p.getByText('Esboço', { exact: true }).waitFor();
});

test('simulação da origem offline e da preferência de movimento do Android', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  const base = 'https://appassets.androidplatform.net/assets/';
  const externos = [];
  await p.route('**/*', rota => {
    const url = rota.request().url();
    if (!url.startsWith(base)) {
      externos.push(url);
      return rota.abort();
    }
    const arquivo = new URL('../' + url.slice(base.length), index);
    return rota.fulfill({ path: decodeURIComponent(arquivo.pathname) });
  });
  await p.addInitScript(() => { globalThis.oficinaSemMovimento = true; });
  await p.goto(base + 'oficina-v3/index.html');
  await entrar(p);
  await p.tap('[data-cmd=examples]');
  assert.equal(await p.locator('.estrelas-3d').count(), 0);
  assert.equal(await p.locator('.orbita').count(), 4);
  await p.tap('.orbita:has-text("Natureza")');
  assert.equal(await p.locator('.voo-galaxia').count(), 0);
  assert.equal(await p.locator('.orbita [data-modelo=esfera]').count(), 3);
  await p.tap('.titulo [data-cmd=mapa]');
  await p.evaluate(() => {
    document.documentElement.dataset.movimento = 'normal';
    window.dispatchEvent(new Event('oficina-movimento'));
  });
  await p.waitForSelector('.estrelas-3d');
  await p.tap('.orbita:has-text("Criação")');
  await p.waitForSelector('dialog.voo-galaxia[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.voo-galaxia', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Meu universo');
  await p.tap('.orbita:has-text("Natureza")');
  await p.waitForSelector('.na-galaxia');
  assert.equal(await p.textContent('#titulo'), 'Natureza');
  await p.tap('#visualizacao [data-cmd=estudio]');
  await p.waitForSelector('#estudio-titulo');
  assert.deepEqual(externos, []);
});
