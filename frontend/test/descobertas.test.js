import { constelacao } from '../src/constelacao.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sugerir } from '../src/sugestoes.js';

test('filtra arquivo, fontes, descartes e conexões invertidas sem repetir pares', () => {
  const itens = [1,2,3,4].map(id => ({id, title: 'Áudio de viagem', note: '', sources: []}));
  itens[3].archived = true;
  itens[0].sources = [2];
  const links = [{from: 3, to: 2}];
  assert.deepEqual(sugerir(itens, links, []).map(p => p.chave), ['1:3']);
  assert.deepEqual(sugerir(itens, links, ['1:3']), []);
  assert.deepEqual(sugerir([], [], []), []);
});

test('a constelação exige três astros ativos e não fecha o triângulo sem aprovação', () => {
  const astros = [1,2,3,4,5,6].map(id=>({id, archived:id===4}));
  const proposta = {a:astros[0], b:astros[1]};
  const links = [{from:1,to:2},{from:2,to:4},{from:4,to:5},{from:5,to:6}];
  assert.equal(constelacao(proposta,astros,links),null);
  links.push({from:3,to:2},{from:2,to:3});
  const tres = constelacao(proposta,astros,links);
  assert.deepEqual(tres.nos.map(o=>o.id),[1,2,3]);
  assert.deepEqual(tres.fios,[[0,1],[1,2]]);
  links.push({from:3,to:1},{from:3,to:6});
  const cinco = constelacao(proposta,astros,links);
  assert.equal(cinco.nos.length,5);
  assert.equal(cinco.fios.length,5);
  assert.equal(constelacao(proposta,astros,links.slice(1)),null);
});
