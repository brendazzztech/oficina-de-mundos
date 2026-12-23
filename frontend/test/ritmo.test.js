import assert from 'node:assert/strict';
import { test } from 'node:test';
import { criarRitmo } from '../src/ritmo.js';

// Repete quadros com a duração que cada nível de qualidade custaria no aparelho.
function rodar(ritmo, custo, segundos, inicio = 1000) {
  let agora = inicio;
  while (agora < inicio + segundos * 1000) ritmo.marcar(agora += custo(ritmo.nivel));
  return agora;
}

test('a qualidade cai até a tela ficar fluida e para por aí', () => {
  const ritmo = criarRitmo();
  rodar(ritmo, n => [60, 34, 16.7, 16.7][n], 12);
  assert.equal(ritmo.nivel, 2);
});

test('um aparelho a 30 quadros por segundo também recebe menos carga', () => {
  const ritmo = criarRitmo();
  rodar(ritmo, n => [33, 16.7, 16.7, 16.7][n], 6);
  assert.equal(ritmo.nivel, 1);
});

test('uma tela fluida, um tropeço isolado e uma pausa longa não reduzem nada', () => {
  const ritmo = criarRitmo();
  let i = 0;
  rodar(ritmo, () => ++i % 90 ? 16.7 : 180, 12);
  rodar(ritmo, () => ++i % 40 ? 16.7 : 4000, 60, 100000);
  assert.equal(ritmo.nivel, 0);
});

test('quando reduzir não adianta, a qualidade volta', () => {
  // Economia de bateria: o sistema limita a tela a 30 quadros, com ou sem carga.
  const ritmo = criarRitmo();
  rodar(ritmo, () => 33.4, 14);
  assert.equal(ritmo.nivel, 0);
});

test('avisa quem desenha a cada mudança e respeita a qualidade fixa', () => {
  const niveis = [], ritmo = criarRitmo();
  const parar = ritmo.aoMudar(n => niveis.push(n));
  rodar(ritmo, n => [60, 40, 25, 16.7][n], 14);
  assert.deepEqual(niveis, [1, 2, 3]);
  parar();
  const fixo = criarRitmo({ fixa: () => true });
  rodar(fixo, () => 80, 10);
  assert.equal(fixo.nivel, 0);
});
