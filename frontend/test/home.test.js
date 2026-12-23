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
  assert.equal(await disco.locator('canvas').getAttribute('data-modelo'), 'abismo');
  const caixa = await disco.boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.down();
  const dx = caixa.x < p.viewportSize().width / 2 ? 80 : -80;
  await p.mouse.move(caixa.x + caixa.width / 2 + dx, caixa.y + 60, { steps: 5 });
  await p.mouse.up();
  assert.ok(await disco.getAttribute('data-posicao-x'));
  assert.ok(Math.abs((await disco.boundingBox()).x - caixa.x - dx) < 3);
  assert.equal(await p.locator('.voo-abismo').count(), 0);
  await viagens.press('ArrowRight');
  const posicao = await viagens.getAttribute('data-posicao-x');
  assert.ok(Number(posicao) > 0);
  assert.equal(await viagens.locator('[data-modelo=espiral]').count(), 1);
  await viagens.click();
  await p.waitForSelector('dialog.voo-galaxia[open] canvas');
  await p.waitForSelector('.na-galaxia');
  assert.equal(await p.locator('.orbita [data-modelo=esfera]').count(), 4);
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  // O mesmo céu 3D continua dentro da galáxia, em um único contexto.
  assert.equal(await p.locator('.estrelas-3d').count(), 1);
  const planeta = p.locator('.orbita [data-motivo=project]').first();
  const antes = await planeta.evaluate(c => c.toDataURL());
  // O planeta está em órbita. Esperar que ele pare dependeria da sorte de dois quadros iguais.
  await planeta.hover({ position: { x: 60, y: 55 }, force: true });
  assert.notEqual(await planeta.evaluate(c => c.toDataURL()), antes);
  await p.click('.orbita:has([data-motivo=project])');
  await p.waitForSelector('dialog.voo-planeta[open] canvas');
  await p.waitForSelector('#detalhe [data-modelo=esfera]');
  assert.equal(await p.textContent('#detalhe-titulo'), 'Atlas de viagens');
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
  await p.waitForSelector('.voo-abismo[open]');
  await p.waitForSelector('#lista-titulo');
  assert.equal(await p.textContent('#lista-titulo'), 'Arquivo de astros');
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.waitForSelector('.voo-abismo.voo-volta[open]');
  await p.waitForSelector('.voo-abismo', { state: 'detached' });
  assert.ok(await disco.evaluate(el => el === document.activeElement));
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
  await p.getByText('Esboço', { exact: true }).click();
  assert.equal(await p.locator('.voo-planeta').count(), 0);
  assert.equal(await p.textContent('#detalhe-titulo'), 'Esboço');
  await p.tap('[data-cmd=backDetail]');
  assert.equal(await p.locator('.voo-volta').count(), 0);
  assert.ok(await p.locator('.orbita:has-text("Esboço")').isVisible());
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
  assert.ok(await p.locator('[data-cmd=pausarOrbitas]').isHidden());
  const fixas = await p.locator('.orbita').evaluateAll(lista => lista.map(o => o.style.transform));
  const buracoNegro = p.locator('[data-abismo-home]');
  const fixo = await buracoNegro.boundingBox();
  await p.waitForTimeout(200);
  assert.deepEqual(await buracoNegro.boundingBox(), fixo);
  assert.deepEqual(await p.locator('.orbita').evaluateAll(lista => lista.map(o => o.style.transform)), fixas);
  await p.tap('.orbita:has-text("Natureza")');
  assert.equal(await p.locator('.voo-galaxia').count(), 0);
  assert.equal(await p.locator('.orbita [data-modelo=esfera]').count(), 3);
  assert.ok(await p.locator('[data-cmd=pausarOrbitas]').isHidden());
  await p.tap('.orbita:has-text("Jardim urbano")');
  assert.equal(await p.locator('.voo-planeta').count(), 0);
  assert.equal(await p.textContent('#detalhe-titulo'), 'Jardim urbano');
  await p.tap('[data-cmd=backDetail]');
  assert.equal(await p.locator('.voo-volta').count(), 0);
  assert.equal(await p.textContent('#titulo'), 'Natureza');
  await p.tap('.titulo [data-cmd=mapa]');
  assert.equal(await p.locator('.voo-volta').count(), 0);
  assert.equal(await p.textContent('#titulo'), 'Meu universo');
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
  await p.locator('.orbita:has-text("Jardim urbano")').press('Enter');
  await p.waitForSelector('#detalhe-titulo');
  const voltar = () => p.evaluate(() => globalThis.voltarNaOficina());
  assert.equal(await voltar(), true);
  await p.waitForSelector('.voo-volta.voo-planeta[open]');
  // Durante o recuo, um novo Voltar só encerra a animação.
  assert.equal(await voltar(), true);
  assert.equal(await p.locator('.voo-volta').count(), 0);
  assert.equal(await p.textContent('#titulo'), 'Natureza');
  assert.equal(await voltar(), true);
  await p.waitForSelector('.voo-volta:not(.voo-planeta)[open]');
  await p.waitForSelector('.voo-volta', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Meu universo');
  await p.tap('#visualizacao [data-cmd=estudio]');
  await p.waitForSelector('#estudio-titulo');
  assert.deepEqual(externos, []);
});

test('galáxias se deslocam, pausam e voltam à mesma posição após o voo', async t => {
  const p = await abrir(t, { viewport: { width: 1024, height: 800 } });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.mouse.move(2, 2);
  const viagens = p.locator('.orbita:has-text("Viagens")');
  const campo = await p.locator('[data-sistema=universo]').boundingBox();
  const topo = await p.locator('#oficina > header').boundingBox();
  assert.ok(Math.abs(campo.y - topo.height) < 2);
  assert.equal(campo.width, 1024);
  assert.ok(campo.height > 800 * .75);
  const disco = p.locator('[data-abismo-home]');
  const antes = await disco.boundingBox();
  const brilho = () => disco.locator('canvas').evaluate(c => c.toDataURL());
  const inicial = await brilho();
  await p.waitForFunction(imagem => document.querySelector('[data-abismo-home] canvas').toDataURL() !== imagem, inicial);
  assert.notDeepEqual(await disco.boundingBox(), antes);
  const posicoes = () => p.locator('.orbita').evaluateAll(lista => lista.map(o => o.style.transform));
  const movimento = async () => {
    const antes = await posicoes();
    await p.waitForFunction(anterior => [...document.querySelectorAll('.orbita')]
      .every((o, i) => anterior[i] !== o.style.transform), antes);
  };
  await movimento();
  const alturas = await p.locator('.orbita[data-mapa-id]').evaluateAll(lista =>
    lista.map(o => o.getBoundingClientRect().y));
  assert.ok(Math.min(...alturas) < 800 * .33);
  assert.ok(Math.max(...alturas) > 800 * .50);
  await viagens.hover();
  const sobPonteiro = await posicoes();
  await p.waitForTimeout(220);
  assert.deepEqual(await posicoes(), sobPonteiro);
  await p.getByRole('button', { name: 'Pausar galáxias' }).click();
  const pausadas = await posicoes();
  const discoPausado = await disco.boundingBox();
  await p.waitForTimeout(220);
  assert.deepEqual(await posicoes(), pausadas);
  assert.deepEqual(await disco.boundingBox(), discoPausado);
  assert.equal(await p.locator('.orbita[data-posicao-x]').count(), 0);
  await viagens.click();
  await p.waitForSelector('.na-galaxia');
  await p.mouse.move(2, 2);
  await movimento();
  await p.click('.titulo [data-cmd=mapa]');
  await p.waitForSelector('.voo-volta[open]');
  await p.waitForSelector('.voo-volta', { state: 'detached' });
  assert.deepEqual(await posicoes(), pausadas);
  await p.getByRole('button', { name: 'Retomar galáxias' }).click();
  await movimento();
  await p.click('[data-cmd=moveMap]');
  const caixa = await viagens.boundingBox();
  const x = caixa.x + caixa.width / 2, y = caixa.y + 45;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 38, y, { steps: 6 });
  await p.mouse.up();
  assert.ok(Math.abs((await viagens.boundingBox()).x - caixa.x - 38) < 2);
  assert.ok(await viagens.getAttribute('data-posicao-x'));
  await p.click('[data-cmd=moveMap]');
  await movimento();
});

test('a posição salva do Buraco Negro tem espaço livre ao reabrir o universo', async t => {
  const p = await abrir(t, { viewport: { width: 842, height: 828 }, reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  const disco = p.locator('[data-abismo-home]');
  const alvo = await p.locator('.orbita:has-text("Criação") canvas').boundingBox();
  const caixa = await disco.boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.down();
  await p.mouse.move(alvo.x + alvo.width / 2, alvo.y + alvo.height / 2, { steps: 10 });
  await p.mouse.up();
  const salvo = await disco.boundingBox();
  await p.click('[data-cmd=settings]');
  await p.click('[data-cmd=logout]');
  await entrar(p, false);
  assert.deepEqual(await disco.boundingBox(), salvo);
  const centro = { x: salvo.x + salvo.width / 2, y: salvo.y + salvo.height / 2 };
  assert.ok(await p.locator('.orbita').evaluateAll((lista, { x, y }) => lista.every(o => {
    const r = o.getBoundingClientRect();
    return x < r.left || x > r.right || y < r.top || y > r.bottom;
  }), centro));
});

test('Buraco Negro em uma galáxia, volta do Arquivo e absorção só por arrasto', async t => {
  const p = await abrir(t, { viewport: { width: 842, height: 828 } });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.locator('.orbita:has-text("Criação")').press('Enter');
  await p.waitForSelector('.na-galaxia');
  await p.mouse.move(2, 2);
  const disco = p.locator('[data-destino-arquivo]');
  assert.equal(await disco.locator('canvas').getAttribute('data-modelo'), 'abismo');
  const inicio = await disco.boundingBox();
  await p.waitForFunction(({ x, y }) => {
    const atual = document.querySelector('[data-destino-arquivo]').getBoundingClientRect();
    return Math.hypot(atual.x - x, atual.y - y) > 4;
  }, inicio);
  await disco.click();
  await p.waitForSelector('.voo-abismo[open]');
  await p.waitForSelector('#lista-titulo');
  assert.ok(await p.getByText('Nenhum astro arquivado.').isVisible());
  await p.click('[data-cmd=voltarArquivo]');
  await p.waitForSelector('.voo-volta.voo-abismo[open]');
  await p.waitForSelector('.voo-volta', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Criação');
  assert.equal(await p.locator('.orbita').count(), 3);
  await p.click('[data-cmd=pausarOrbitas]');
  const caixa = await disco.boundingBox();
  const alvo = await p.locator('.orbita:has-text("Fotografia") canvas').boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.down();
  await p.mouse.move(alvo.x + alvo.width / 2, alvo.y + alvo.height / 2, { steps: 9 });
  await p.mouse.up();
  await p.waitForSelector('[data-cmd=undo]');
  assert.equal(await p.locator('.orbita').count(), 2);
  await p.click('[data-cmd=undo]');
  assert.equal(await p.locator('.orbita').count(), 3);
});

test('órbitas, pausa, arrasto e câmera a partir de uma ideia em movimento', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.tap('.orbita:has-text("Viagens")');
  await p.waitForSelector('.na-galaxia');
  const astro = p.locator('.orbita').filter({ hasText: 'Rotas verdes' });
  const ponto = () => astro.boundingBox();
  const esperarMovimento = async () => {
    const inicio = await ponto();
    await p.waitForFunction(({ x, y }) => {
      const atual = document.querySelector('.orbita:has([data-astro="4"])').getBoundingClientRect();
      return Math.hypot(atual.x - x, atual.y - y) > 5;
    }, inicio);
  };
  await esperarMovimento();
  await p.tap('[data-cmd=pausarOrbitas]');
  const parado = await ponto();
  assert.ok(await p.locator('.sol-central').isVisible());
  const imagem = () => astro.locator('canvas').evaluate(c => c.toDataURL());
  const congelada = await imagem();
  await p.waitForTimeout(220);
  assert.deepEqual(await ponto(), parado);
  assert.equal(await imagem(), congelada);
  const x = parado.x + parado.width / 2, y = parado.y + 40;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x - 44, y + 20, { steps: 6 });
  await p.mouse.up();
  assert.ok(Math.abs((await ponto()).x - parado.x + 44) < 2);
  assert.ok(await astro.getAttribute('data-posicao-x'));
  assert.equal(await p.locator('.voo-planeta').count(), 0);
  await p.mouse.move(0, 0);
  await p.tap('[data-cmd=pausarOrbitas]');
  await esperarMovimento();
  const atual = await ponto();
  const anterior = await imagem();
  await p.waitForFunction(antes => document.querySelector('.orbita canvas[data-astro="4"]').toDataURL() !== antes, anterior);
  await p.touchscreen.tap(atual.x + atual.width / 2, atual.y + 40);
  await p.waitForSelector('.voo-planeta[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.voo-planeta', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  await astro.press('Enter');
  await p.waitForSelector('.voo-planeta[open]');
  await p.waitForSelector('#detalhe-titulo');
  assert.equal(await p.textContent('#detalhe-titulo'), 'Rotas verdes');
  await p.tap('[data-cmd=backDetail]');
  await p.waitForSelector('.voo-volta.voo-planeta[open] canvas');
  await p.waitForSelector('.voo-volta', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  assert.ok(await astro.locator('canvas').isVisible());
  assert.ok(await astro.evaluate(el => el === document.activeElement));
  await esperarMovimento();
  await p.tap('.titulo [data-cmd=mapa]');
  await p.waitForSelector('.voo-volta:not(.voo-planeta)[open] canvas');
  await p.waitForSelector('.voo-volta', { state: 'detached' });
  assert.equal(await p.textContent('#titulo'), 'Meu universo');
  const viagens = p.locator('.orbita:has-text("Viagens")');
  assert.ok(await viagens.evaluate(el => el === document.activeElement));
  const disco = await viagens.locator('canvas').boundingBox();
  assert.ok(disco.y >= 0 && disco.y + disco.height <= (await p.locator('#visualizacao').boundingBox()).y);
});

test('nascimento e absorção podem ser pulados sem perder a criação ou o Desfazer', async t => {
  const p = await abrir(t);
  await p.goto(index);
  await entrar(p);
  for (const [acao, nome] of [['newGalaxy', 'Andrômeda'], ['capture', 'Jardim de estrelas']]) {
    await p.click('.home-acoes [data-cmd=' + acao + ']');
    await p.fill('#painel input', nome);
    await p.click('#painel [type=submit]');
    await p.waitForSelector('.cena-nascimento[open] canvas');
    assert.equal(await p.textContent('.cena-nascimento strong'), nome);
    await p.click('.cena-nascimento button');
  }
  await p.click('[data-cmd="scope:0"]');
  await p.locator('.orbita:has-text("Jardim de estrelas")').press('Enter');
  await p.click('#detalhe [data-cmd^="archive:"]');
  await p.waitForSelector('.cena-absorcao[open] canvas');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.cena-absorcao', { state: 'detached' });
  assert.ok(await p.locator('#lista').getByText('Jardim de estrelas').isVisible());
  await p.click('[data-cmd=undo]');
  assert.equal(await p.textContent('#detalhe-titulo'), 'Jardim de estrelas');
  assert.ok(await p.locator('#detalhe [data-cmd^="archive:"]').isVisible());
});

test('conteúdo, brilho e constelações persistem sem contar a leitura como edição', async t => {
  const p = await abrir(t, { reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  const abrirMapa = () => p.click('.orbita:has-text("Viagens")');
  await abrirMapa();
  const rotas = p.locator('.orbita:has-text("Rotas verdes")');
  const arte = rotas.locator('canvas');
  const escala = () => arte.evaluate(c => new DOMMatrix(getComputedStyle(c).transform).a);
  const brilho = () => arte.evaluate(c => Number(c.style.getPropertyValue('--atividade')));
  const tamanho = await escala();
  assert.equal(await p.locator('.constelacao').count(), 2);
  await rotas.click();
  await p.click('[data-cmd=backDetail]');
  assert.equal(await brilho(), 0);
  await rotas.click();
  await p.click('#detalhe [data-cmd^="edit:"]');
  await p.fill('#painel textarea', 'Uma nova trilha pela floresta. '.repeat(50));
  await p.click('#painel [type=submit]');
  await p.click('[data-cmd=backDetail]');
  assert.ok(await escala() > tamanho);
  assert.ok(await brilho() > .99);
  await p.click('[data-cmd=linkMode]');
  await rotas.click();
  await p.locator('.orbita:has-text("Diário de bordo")').click();
  assert.equal(await p.locator('.constelacao').count(), 3);
  await p.click('[data-cmd=settings]');
  await p.click('[data-cmd=logout]');
  await entrar(p, false);
  await abrirMapa();
  assert.equal(await p.locator('.constelacao').count(), 3);
  assert.ok(await brilho() > .99);
  assert.ok(await escala() > tamanho);
  await rotas.click();
  await p.click('#detalhe [data-cmd^="archive:"]');
  await p.click('[data-cmd=undo]');
  await p.click('#detalhe [data-cmd^="locate:"]');
  assert.ok(await rotas.isVisible());
  assert.equal(await p.locator('.constelacao').count(), 3);
});

test('Descobertas só grava o par aprovado e preserva o descarte no perfil', async t => {
  const p = await abrir(t, { reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  const abrirRevisao = () => p.click('[data-cmd=discover]');
  const clicar = nome => p.getByRole('button', { name: nome, exact: true }).click();
  const conexoes = () => p.locator('.constelacao').count();
  const par = () => p.locator('.dc-fontes strong').allTextContents();
  await abrirRevisao();
  assert.equal(await p.innerText('.dc-selo'), 'IA simulada');
  assert.equal(await p.locator('.dc-rever, .dc-mapa[data-cena]').count(), 0);
  await p.keyboard.press('Escape');
  await p.click('.orbita:has-text("Viagens")');
  await abrirRevisao();
  const primeiro = await par();
  await clicar('Próxima sugestão');
  const segundo = await par();
  assert.notDeepEqual(segundo, primeiro);
  await clicar('Sugestão anterior');
  assert.equal(await conexoes(), 2);
  await clicar('Aprovar conexão');
  assert.equal(await conexoes(), 3);
  await clicar('Desfazer');
  assert.equal(await conexoes(), 2);
  await clicar('Aprovar conexão');
  await clicar('Ver próxima pendente');
  assert.deepEqual(await par(), segundo);
  await clicar('Descartar');
  assert.equal(await p.locator('.dc-par').count(), 0);
  await clicar('Desfazer');
  assert.equal(await p.locator('.dc-par').count(), 1);
  await clicar('Descartar');
  await clicar('Fechar Descobertas');
  assert.equal(await conexoes(), 3);
  await p.click('[data-cmd=settings]');
  await p.click('[data-cmd=logout]');
  await entrar(p, false);
  await p.click('.orbita:has-text("Viagens")');
  assert.equal(await conexoes(), 3);
  await abrirRevisao();
  for (;;) {
    const atual = await par();
    assert.notDeepEqual(atual, primeiro);
    assert.notDeepEqual(atual, segundo);
    if (await p.isDisabled('[aria-label="Próxima sugestão"]')) break;
    await clicar('Próxima sugestão');
  }
});

test('viagem entre astros permite pular, rever e interromper a união e a dispersão', async t => {
  const p = await abrir(t, { reducedMotion: 'no-preference' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('[data-cmd=discover]');
  const cena = nome => p.waitForSelector('.dc-mapa[data-cena="'+nome+'"]');
  const clicar = nome => p.getByRole('button', { name: nome, exact: true }).click();
  await cena('viagem');
  await clicar('Pular viagem');
  await cena('fluxo');
  await clicar('↻ Rever viagem');
  await cena('viagem');
  await clicar('Aprovar conexão');
  await cena('aprovada');
  await clicar('Pular animação');
  await p.waitForSelector('.nc-cena[data-fim=true]');
  assert.match(await p.innerText('.nc-titulo'),/Simulação local/);
  await clicar('↻ Rever nascimento');
  await p.waitForSelector('.nc-cena[data-fim=false]');
  await clicar('Desfazer');
  assert.equal(await p.locator('.nc-cena').count(),0);
  await cena('fluxo');
  await clicar('Descartar');
  await cena('descartada');
  assert.equal(await p.locator('.dc-par').count(),0);
  await clicar('Ver próxima pendente');
  await cena('viagem');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#descobertas',{ state:'detached' });
  await p.click('[data-cmd=discover]');
  await cena('viagem');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForSelector('.dc-mapa:not([data-cena])');
  await clicar('Descartar');
  assert.equal(await p.locator('.dc-par, .dc-mapa[data-cena]').count(),0);
});

test('a fusão mostra a prévia do filho, leva a herança e se desfaz em um passo', async t => {
  const p = await abrir(t, { reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('.orbita:has-text("Viagens")');
  await p.click('.orbita:has([data-motivo=idea])');
  const origem = await p.textContent('#detalhe-titulo');
  await p.click('#detalhe [data-cmd^="fusion:"]');
  assert.equal(await p.locator('#dna canvas[data-modelo=esfera]').count(), 3);
  const filho = () => p.locator('#dna canvas').nth(1).evaluate(c => c.toDataURL());
  await p.selectOption('#origem-fusao', { index: 1 });
  const primeiro = await filho();
  // Trocar o par muda o mundo da prévia e a lista do que ele herda.
  const projeto = await p.locator('#origem-fusao option').evaluateAll(l => l.find(o => o.textContent.includes('projeto')).value);
  await p.selectOption('#origem-fusao', projeto);
  assert.notEqual(await filho(), primeiro);
  assert.match(await p.innerText('#dna-heranca'), /Novo mundo/);
  assert.ok((await p.innerText('#dna-heranca')).includes(origem));
  assert.ok(await p.isChecked('[name=tarefas]'));
  await p.fill('input[name=titulo]', 'Mundo filho');
  await p.click('#painel [type=submit]');
  assert.equal(await p.textContent('#detalhe-titulo'), 'Mundo filho');
  assert.ok(await p.locator('#detalhe .tarefa').count() > 0);
  assert.ok((await p.innerText('#detalhe')).includes(origem));
  await p.click('#aviso [data-cmd=undo]');
  assert.equal(await p.textContent('#detalhe-titulo'), origem);
  await p.click('#visualizacao [data-cmd=mapa]');
  await p.click('.titulo [data-cmd=mapa], #visualizacao [data-cmd=mapa]');
  assert.equal(await p.locator('.home-resumo').textContent(), '9 objetos · 3 galáxias');
});

test('o explorador aprova, desfaz e descarta sem sair do mapa, pelo teclado', async t => {
  const p = await abrir(t, { reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('.orbita:has-text("Viagens")');
  const conexoes = () => p.locator('.constelacao').count();
  const antes = await conexoes();
  await p.focus('[data-cmd=explorar]');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#explorador');
  assert.equal(await p.innerText('.lx-selo'), 'Regras locais');
  assert.ok(await p.evaluate(() => document.activeElement.id === 'explorador' && document.querySelector('#mapa-conteudo').inert));
  assert.ok((await p.innerText('.lx-motivo')).length > 20);
  assert.equal(await p.locator('.em-destaque').count(), 2);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  // A faixa de atalhos rola sozinha e não alarga o mapa.
  assert.ok(await p.locator('.campo-orbitas').evaluate(c => c.offsetWidth) <= 390);
  // Os dois astros ficam visíveis acima do painel.
  const painel = await p.locator('#explorador').boundingBox();
  for (const c of await p.locator('.em-destaque canvas').all()) {
    const caixa = await c.boundingBox();
    assert.ok(caixa.y + caixa.height / 2 < painel.y, JSON.stringify([caixa, painel]));
  }
  for (const b of await p.locator('#explorador button:visible').all()) assert.ok((await b.boundingBox()).height >= 44);
  await p.focus('[data-lx=aprovar]');
  await p.keyboard.press('Enter');
  assert.equal(await conexoes(), antes + 1);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.lx), 'seguir');
  await p.click('[data-lx=desfazer]');
  assert.equal(await conexoes(), antes);
  await p.click('[data-lx=descartar]');
  assert.equal(await conexoes(), antes);
  await p.keyboard.press('Escape');
  await p.waitForSelector('#explorador', { state: 'detached' });
  assert.equal(await p.locator('.campo-orbitas').evaluate(c => c.style.transform), '');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.cmd), 'explorar');
  assert.equal(await p.evaluate(() => document.querySelector('#mapa-conteudo').inert), false);
});

test('o explorador comanda a câmera, segue a viagem e termina ao navegar', async t => {
  const p = await abrir(t, { reducedMotion: 'no-preference' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('.orbita:has-text("Viagens")');
  await p.waitForSelector('.na-galaxia');
  await p.click('[data-cmd=explorar]');
  const camera = () => p.locator('.campo-orbitas').evaluate(c => c.style.transform);
  await p.waitForFunction(() => /scale\(1\.\d/.test(document.querySelector('.campo-orbitas').style.transform));
  const primeira = await camera();
  await p.waitForFunction(anterior => document.querySelector('.campo-orbitas').style.transform !== anterior, primeira);
  await p.click('[data-lx=aprovar]');
  assert.equal(await p.getAttribute('#explorador', 'data-estado'), 'aprovada');
  assert.notEqual(await camera(), '');
  await p.click('[data-lx=seguir]');
  assert.equal(await p.getAttribute('#explorador', 'data-estado'), 'pendente');
  assert.equal(await p.evaluate(() => globalThis.voltarNaOficina()), true);
  assert.equal(await p.locator('#explorador').count(), 0);
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  await p.click('[data-cmd=explorar]');
  await p.click('#visualizacao [data-cmd=lista]');
  assert.equal(await p.locator('#explorador').count(), 0);
  assert.equal(await p.evaluate(() => document.querySelector('#mapa-conteudo').inert), false);
});

test('o buraco de minhoca leva a outra galáxia e oferece o caminho de volta', async t => {
  const p = await abrir(t, { reducedMotion: 'no-preference' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('.orbita:has-text("Viagens")');
  await p.waitForSelector('.na-galaxia');
  await p.locator('.atalhos [data-cmd^="atalho:"]').first().press('Enter');
  await p.waitForSelector('dialog.cena-atalho[open]');
  await p.getByRole('button', { name: 'Pular' }).click();
  await p.waitForSelector('dialog.cena-atalho', { state: 'detached' });
  assert.notEqual(await p.textContent('#titulo'), 'Viagens');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'titulo');
  const volta = p.locator('.atalhos [data-cmd^="atalho:"]').first();
  assert.match(await volta.textContent(), /^Voltar a Viagens/);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await volta.click();
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  assert.equal(await p.locator('.voo-galaxia').count(), 0);
});

test('uma cena com defeito não prende a pessoa nem perde a ideia', async t => {
  const p = await abrir(t, { reducedMotion: 'no-preference' });
  await p.goto(index);
  await entrar(p);
  await p.click('.home-acoes [data-cmd=capture], .home-vazio [data-cmd=capture]');
  await p.fill('input[name=title]', 'Meteoro');
  await p.evaluate(() => { WebGL2RenderingContext.prototype.drawArrays = WebGL2RenderingContext.prototype.drawElements = function () {
    if (this.canvas.closest('dialog')) throw new Error('defeito simulado');
  }; });
  await p.click('#painel [type=submit]');
  await p.waitForSelector('dialog.cena-astro', { state: 'detached' });
  assert.match(await p.textContent('.home-resumo'), /^1 objeto/);
});

test('sem WebGL, a fusão, os atalhos e o explorador usam a versão 2D', async t => {
  const p = await abrir(t, { reducedMotion: 'no-preference' });
  await p.addInitScript(() => {
    const obter = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...args) {
      return tipo === 'webgl2' ? null : obter.call(this, tipo, ...args);
    };
  });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.locator('.orbita:has-text("Viagens")').press('Enter');
  await p.waitForSelector('.na-galaxia');
  await p.click('.atalhos [data-cmd^="atalho:"]');
  assert.notEqual(await p.textContent('#titulo'), 'Viagens');
  await p.getByRole('button', { name: /^Voltar a Viagens/ }).click();
  assert.equal(await p.textContent('#titulo'), 'Viagens');
  await p.click('[data-cmd=explorar]');
  await p.click('[data-lx=aprovar]');
  assert.equal(await p.getAttribute('#explorador', 'data-estado'), 'aprovada');
  await p.keyboard.press('Escape');
  await p.locator('.orbita:has([data-motivo=idea])').first().press('Enter');
  await p.click('#detalhe [data-cmd^="fusion:"]');
  // O desenho 2D não mostra relevo nem luas, então a prévia não promete esses detalhes.
  assert.doesNotMatch(await p.innerText('#dna-heranca'), /Novo mundo/);
  assert.match(await p.innerText('#dna-heranca'), /Fontes/);
  await p.fill('input[name=titulo]', 'Mundo 2D');
  await p.click('#painel [type=submit]');
  assert.equal(await p.textContent('#detalhe-titulo'), 'Mundo 2D');
  await p.click('#aviso [data-cmd=undo]');
  assert.notEqual(await p.textContent('#detalhe-titulo'), 'Mundo 2D');
});

test('concluir a última tarefa mostra a supernova uma vez e mantém o projeto', async t => {
  const p = await abrir(t, { reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.click('.orbita:has-text("Viagens")');
  await p.click('.orbita:has([data-motivo=project])');
  const abertas = () => p.locator('#detalhe [data-task]:not(:checked)');
  while (await abertas().count() > 1) await abertas().first().click();
  assert.equal(await p.locator('dialog.cena-supernova').count(), 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await abertas().first().click();
  await p.waitForSelector('dialog.cena-supernova[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog.cena-supernova', { state: 'detached' });
  assert.equal(await p.textContent('#detalhe-titulo'), 'Atlas de viagens');
  assert.equal(await abertas().count(), 0);
  // Com movimento reduzido, a conclusão é gravada sem cena.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.locator('#detalhe [data-task]').first().uncheck();
  await p.locator('#detalhe [data-task]').first().check();
  assert.equal(await p.locator('dialog.cena-supernova').count(), 0);
});

test('reduzir movimentos nas configurações para o mapa e continua valendo depois', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.waitForSelector('.estrelas-3d');
  const abrirAjustes = async () => {
    await p.tap('.menu-movel');
    await p.tap('#painel [data-cmd=settings]');
  };
  await abrirAjustes();
  const chave = p.getByRole('switch', { name: 'Reduzir movimentos' });
  assert.equal(await chave.isChecked(), false);
  assert.ok((await p.locator('.chave-ajuste').boundingBox()).height >= 44);
  await chave.press('Space');
  assert.equal(await p.locator('html').getAttribute('data-movimento'), 'reduzido');
  await p.waitForSelector('.estrelas-3d', { state: 'detached' });
  await p.keyboard.press('Escape');
  // Sem viagem: a galáxia abre direto.
  await p.locator('.orbita').first().tap();
  await p.waitForSelector('.na-galaxia');
  assert.equal(await p.locator('.voo-galaxia').count(), 0);
  const lugar = () => p.locator('.orbita').first().evaluate(e => e.style.transform);
  const antes = await lugar();
  await p.waitForTimeout(400);
  assert.equal(await lugar(), antes);

  // A escolha vale para o aparelho todo, inclusive antes do PIN e mesmo que o Android avise outra coisa.
  await p.reload();
  assert.equal(await p.locator('html').getAttribute('data-movimento'), 'reduzido');
  await p.evaluate(() => {
    document.documentElement.dataset.movimento = 'normal';
    dispatchEvent(new Event('oficina-movimento'));
  });
  assert.equal(await p.locator('html').getAttribute('data-movimento'), 'reduzido');
  await entrar(p, false);
  await abrirAjustes();
  assert.equal(await chave.isChecked(), true);
  await chave.press('Space');
  assert.equal(await p.locator('html').getAttribute('data-movimento'), 'normal');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.estrelas-3d');
  await p.evaluate(() => {
    document.documentElement.dataset.movimento = 'reduzido';
    dispatchEvent(new Event('oficina-movimento'));
  });
  assert.equal(await p.locator('html').getAttribute('data-movimento'), 'reduzido');
});

test('no celular, cada astro é desenhado do tamanho em que aparece', async t => {
  const p = await abrir(t, { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, hasTouch: true, reducedMotion: 'reduce' });
  await p.addInitScript(() => { globalThis.oficinaQualidade = 'cheia'; });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  const sobra = () => p.locator('.orbita canvas, .atalho-abismo canvas').evaluateAll(telas =>
    Math.max(...telas.map(c => c.width / (c.offsetWidth * devicePixelRatio))));
  await p.waitForSelector('.orbita canvas[data-modelo]');
  assert.ok(await sobra() < 1.2, 'universo: ' + await sobra());
  await p.locator('.orbita').first().press('Enter');
  await p.waitForSelector('.na-galaxia .orbita canvas[data-modelo]');
  assert.ok(await sobra() < 1.2, 'galáxia: ' + await sobra());
  const minimo = await p.locator('.orbita canvas').evaluateAll(telas =>
    Math.min(...telas.map(c => c.width / (c.offsetWidth * devicePixelRatio))));
  assert.ok(minimo > .95, 'nitidez: ' + minimo);
});

test('num aparelho lento, tirar o vidro fosco não desloca nem vaza nada', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await p.goto(index);
  await entrar(p);
  await p.click('[data-cmd=examples]');
  await p.locator('.orbita:has-text("Viagens")').press('Enter');
  await p.waitForSelector('.na-galaxia .atalhos');
  const medir = leve => p.evaluate(leve => {
    document.documentElement.toggleAttribute('data-leve', leve);
    const botao = document.querySelector('.atalhos button');
    return { largura: document.documentElement.scrollWidth, vidro: getComputedStyle(botao).backdropFilter,
      botoes: [...document.querySelectorAll('button')].map(b => JSON.stringify(b.getBoundingClientRect())).join() };
  }, leve);
  const com = await medir(false), sem = await medir(true);
  assert.notEqual(com.vidro, 'none');
  assert.equal(sem.vidro, 'none');
  assert.equal(sem.largura, 390);
  assert.equal(sem.botoes, com.botoes);
});
