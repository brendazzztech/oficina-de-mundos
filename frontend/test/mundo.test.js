import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAS, agruparLuas, descrever, estado, genoma } from '../src/mundo.js';
import dominio from '../../outputs/oficina-v3/universo.js';

const dia = 86400000, agora = 1.8e12;
const { retratar, atalhosDaGalaxia, herancaDaFusao, fundirAstros, desfazerFusao, lerUniverso } = dominio;

const astro = (id, kind, color, tasks = []) => ({ id, title: 'Astro ' + id, note: '', kind, color, tasks, archived: false, sources: [] });
const universoExemplo = () => ({
  version: 1, nextId: 40, resumeId: null,
  items: [
    astro(1, 'project', 0, [{ id: 20, text: 'Rota', done: true }, { id: 21, text: 'Mala', done: false }]),
    astro(2, 'idea', 1), astro(3, 'project', 2), astro(4, 'idea', 3), astro(5, 'idea', 4), astro(6, 'idea', 5), astro(7, 'idea', 0),
  ],
  galaxies: [
    { id: 30, name: 'Viagens', color: 0, members: [1, 4, 5, 7] },
    { id: 31, name: 'Natureza', color: 1, members: [2, 4] },
    { id: 32, name: 'Criação', color: 2, members: [3, 5, 6] },
  ],
  links: [{ from: 1, to: 6 }, { from: 2, to: 7 }, { from: 2, to: 1 }],
});

test('o genoma é estável e os projetos incluem gigantes gasosos', () => {
  const astro = { id: 7, tipo: 'idea', cor: 2 };
  assert.deepEqual(genoma(astro), genoma({ ...astro }));
  const projetos = Array.from({ length: 40 }, (_, id) => genoma({ id: id + 1, tipo: 'project', cor: 0 }));
  const gasosos = projetos.filter(g => g.gasoso).length;
  assert.ok(gasosos > 8 && gasosos < 34, String(gasosos));
  const mares = new Set(Array.from({ length: 40 }, (_, id) => genoma({ id: id + 1, tipo: 'idea', cor: 0 }).clima.slice(1).join()));
  assert.ok(mares.size > 4);
  assert.equal(GAS, 4);
});

test('o filho mistura os climas e as cores dos dois mundos, com anel se um deles tiver', () => {
  const pais = [{ id: 2, tipo: 'idea', cor: 1 }, { id: 5, tipo: 'project', cor: 3 }];
  const filho = genoma({ id: 9, tipo: 'project', cor: 1, pais });
  assert.deepEqual(filho.cores, [1, 3]);
  assert.equal(filho.anel, true);
  assert.equal(filho.heranca, 2);
  const [a, b] = pais.map(genoma);
  filho.clima.forEach((n, i) => assert.ok(n >= Math.min(a.clima[i], b.clima[i]) - 1e-9 && n <= Math.max(a.clima[i], b.clima[i]) + 1e-9));
  assert.ok(descrever({ id: 9, tipo: 'project', cor: 1, pais }).superficie);
});

test('luas agrupam as tarefas concluídas sem perder nenhuma', () => {
  assert.deepEqual(agruparLuas(0), []);
  assert.deepEqual(agruparLuas(4), [1, 1, 1, 1]);
  for (const n of [7, 13, 40, 201]) {
    const luas = agruparLuas(n);
    assert.equal(luas.length, 6);
    assert.equal(luas.reduce((a, b) => a + b, 0), n);
  }
});

test('o estado lê o tempo sem punir: sem data nada esfria e projetos não congelam', () => {
  const ideia = dias => estado({ tipo: 'idea', editadoEm: agora - dias * dia }, agora);
  assert.equal(ideia(10).frio, 0);
  assert.ok(ideia(75).frio > .4 && ideia(75).frio < .6);
  assert.equal(ideia(400).frio, 1);
  assert.equal(estado({ tipo: 'idea' }, agora).frio, 0);
  const projeto = estado({ tipo: 'project', editadoEm: agora - 900 * dia }, agora);
  assert.equal(projeto.frio, 0);
  assert.equal(projeto.luzes, .30);
  const tarefas = [{ done: true }, { done: true }];
  assert.equal(estado({ tipo: 'project', tarefas, editadoEm: agora }, agora).aurora, 1);
  assert.equal(estado({ tipo: 'project', tarefas, editadoEm: agora - 8 * dia }, agora).aurora, 0);
  assert.equal(estado({ tipo: 'project', tarefas: [{ done: true }, { done: false }, { done: false }], editadoEm: agora }, agora).aurora, 0);
});

test('a fusão copia tarefas e conexões, guarda as fontes e some em um passo', () => {
  const data = universoExemplo();
  const projeto = data.items.find(o => o.kind === 'project' && o.tasks.length);
  const ideia = data.items.find(o => o.kind === 'idea');
  const antes = JSON.stringify(data);
  const heranca = herancaDaFusao(data, ideia, projeto);
  const nova = fundirAstros(data, ideia, projeto, { titulo: 'Filho', nota: 'x' });
  assert.equal(nova.kind, 'project');
  assert.deepEqual(nova.sources, [ideia.id, projeto.id]);
  assert.deepEqual(nova.tasks.map(t => t.text), heranca.tarefas.map(t => t.text));
  assert.ok(nova.tasks.every(t => !projeto.tasks.some(o => o.id === t.id)));
  assert.deepEqual(data.links.filter(l => l.from === nova.id).map(l => l.to), heranca.vizinhos);
  lerUniverso(JSON.stringify(data));
  assert.equal(retratar(data, nova).pais.length, 2);
  // Uma segunda fusão depende da primeira. O Desfazer da primeira recusa.
  const neta = fundirAstros(data, nova, ideia, { titulo: 'Neta', tarefas: false, conexoes: false });
  assert.deepEqual(neta.tasks, []);
  assert.equal(desfazerFusao(data, nova), false);
  assert.equal(desfazerFusao(data, neta), true);
  assert.equal(desfazerFusao(data, nova), true);
  const { nextId, ...depois } = data, { nextId: _, ...original } = JSON.parse(antes);
  assert.deepEqual(JSON.parse(JSON.stringify(depois)), original);
});

test('duas ideias geram uma ideia, sem tarefas', () => {
  const data = universoExemplo();
  const [a, b] = data.items.filter(o => o.kind === 'idea');
  const nova = fundirAstros(data, a, b, { titulo: 'Só ideias' });
  assert.equal(nova.kind, 'idea');
  assert.deepEqual(nova.tasks, []);
  lerUniverso(JSON.stringify(data));
});

test('atalhos só ligam galáxias com pontes ativas e nos dois sentidos', () => {
  const data = universoExemplo();
  const [viagens, natureza, criacao] = data.galaxies;
  const nomes = g => atalhosDaGalaxia(data, g).map(a => a.galaxia.name);
  // O astro 4 pertence a Viagens e Natureza. O 5, a Viagens e Criação.
  assert.ok(nomes(viagens).includes('Natureza') && nomes(natureza).includes('Viagens'));
  for (const g of data.galaxies) for (const { galaxia, pontes } of atalhosDaGalaxia(data, g)) {
    assert.equal(atalhosDaGalaxia(data, galaxia).find(a => a.galaxia === g).pontes, pontes);
  }
  data.links = [];
  for (const o of data.items) { o.sources = []; if ([4, 5].includes(o.id)) o.archived = true; }
  assert.deepEqual(nomes(viagens), []);
  assert.deepEqual(nomes(criacao), []);
});
