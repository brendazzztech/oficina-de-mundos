import assert from 'node:assert/strict';
import { test } from 'node:test';
import dominio from '../../outputs/oficina-v3/universo.js';

const { escalaConteudo, brilhoRecente, capturar, lerUniverso, novoUniverso } = dominio;

test('descrição, tarefa e texto aumentam o planeta com limite de tamanho', () => {
  const astro = capturar(novoUniverso(), 'Jardim');
  const vazio = escalaConteudo(astro);
  astro.note = 'Horta comunitária';
  const nota = escalaConteudo(astro);
  astro.kind = 'project';
  astro.tasks.push({ text: 'Trocar sementes' });
  const tarefa = escalaConteudo(astro);
  astro.textos = [{ title: 'Planejamento', body: 'a'.repeat(32000) }];
  assert.ok(vazio < nota && nota < tarefa && tarefa < escalaConteudo(astro));
  assert.ok(escalaConteudo(astro) <= 1.2);
  astro.textos = [];
  assert.equal(escalaConteudo(astro), tarefa);
});

test('data opcional sobrevive à exportação e o brilho cai até o sétimo dia', () => {
  const universo = novoUniverso();
  const astro = capturar(universo, 'Roteiro');
  const ler = () => lerUniverso(JSON.stringify(universo)).items[0];
  const dia = 86400000;
  assert.equal(brilhoRecente(ler(), astro.editadoEm), 1);
  assert.equal(brilhoRecente(ler(), astro.editadoEm + 3.5 * dia), .25);
  assert.equal(brilhoRecente(ler(), astro.editadoEm + 7 * dia), 0);
  delete astro.editadoEm;
  assert.equal(brilhoRecente(ler()), 0);
  astro.editadoEm = 'ontem';
  assert.throws(ler, /data de edição/);
});
