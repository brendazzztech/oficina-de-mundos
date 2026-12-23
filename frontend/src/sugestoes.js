// Demonstração local. Os temas só organizam a prévia, nunca gravam vínculos.
const temas = [
  ['Memórias sonoras', /^(audio|audios|som|sons|sonoras|podcast|entrevistas|gravacoes)$/, 'Os dois astros exploram som e memória. Que tal reunir os registros em uma narrativa de áudio?'],
  ['Caminhos verdes', /^(jardim|jardins|horta|hortas|plantas|parques|natureza)$/, 'Os dois astros falam de espaços verdes. Um roteiro ilustrado poderia aproximá-los.'],
  ['Histórias em imagens', /^(foto|fotos|fotografia|fotografias|retratos|imagens)$/, 'As duas ideias usam imagens. Uma coleção com legendas poderia contar essa história.'],
  ['Caderno de viagem', /^(viagem|viagens|rotas|roteiro|roteiros|trilhas)$/, 'Os dois astros tratam de viagens. Que tal combinar os lugares com os relatos de quem passou por eles?'],
];
const ignorar = new Set('para pelo pela pelos pelas como criar este esta esse essa entre sobre mais muito onde cada fazer quero uma minha minhas meus nosso nossa aqui ideia projeto quando ainda tambem'.split(' '));
export const par = (a,b) => Math.min(a,b) + ':' + Math.max(a,b);

function palavras(astro) {
  return new Set((astro.title + ' ' + astro.note).toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu, '').match(/[a-z]{3,}/g)?.filter(p => !ignorar.has(p)) ?? []);
}

export function sugerir(astros, links, descartes) {
  const excluir = new Set([...descartes, ...links.map(l => par(l.from,l.to))]);
  for (const a of astros) for (const id of a.sources) excluir.add(par(a.id,id));
  const registros = astros.filter(a => !a.archived).map(a => [a, palavras(a)]);
  const propostas = [];
  function buscar(grupo, nome, motivo) {
    for (let i = 1; i < grupo.length && propostas.length < 5; i++) {
      const b = grupo[i];
      for (let j = i-1; j >= 0 && j >= i-12; j--) {
        const a = grupo[j];
        const chave = par(a.id,b.id);
        if (excluir.has(chave)) continue;
        propostas.push({ a, b, chave, nome, motivo });
        excluir.add(chave);
        break;
      }
    }
  }
  for (const [nome, padrao, motivo] of temas) {
    buscar(registros.filter(([, termos]) => [...termos].some(p => padrao.test(p))).map(([a]) => a), nome, motivo);
  }
  if (propostas.length < 5) {
    const indice = new Map();
    for (const [a, termos] of registros) for (const termo of termos) {
      if (termo.length < 4) continue;
      if (!indice.has(termo)) indice.set(termo, []);
      indice.get(termo).push(a);
    }
    for (const [termo, grupo] of indice) {
      if (propostas.length === 5) break;
      if (grupo.length > 1) buscar(grupo, 'Tema em comum', 'A palavra “' + termo + '” aparece nas duas ideias. Elas fazem parte da mesma história?');
    }
  }
  return propostas;
}
