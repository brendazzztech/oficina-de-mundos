import { par } from './sugestoes.js';

// Explora somente o componente da conexão confirmada. Fontes de fusão e
// sugestões pendentes não são autorizações para desenhar novas arestas.
export function constelacao({ a, b }, astros, links) {
  const ativos = new Map(astros.filter(o => !o.archived).map(o => [o.id,o]));
  const adj = new Map();
  function ligar(x,y) {
    if (!adj.has(x)) adj.set(x,new Set());
    adj.get(x).add(y);
  }
  for (const {from,to} of links) {
    if (from === to || !ativos.has(from) || !ativos.has(to)) continue;
    ligar(from,to);
    ligar(to,from);
  }
  if (!adj.get(a.id)?.has(b.id)) return null;
  const ids = [a.id,b.id];
  const indice = new Map([[a.id,0],[b.id,1]]);
  const fios = [[0,1]];
  const vistos = new Set([par(a.id,b.id)]);
  for (const x of ids) {
    for (const y of adj.get(x)) {
      const chave = par(x,y);
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      if (!indice.has(y)) {
        indice.set(y,ids.length);
        ids.push(y);
      }
      fios.push([indice.get(x),indice.get(y)]);
    }
  }
  if (ids.length < 3) return null;
  return { nos:ids.map(id => ativos.get(id)), fios };
}

// Coordenadas normalizadas. A primeira linha é sempre a recém-aprovada.
export function posicoes({ nos, fios }) {
  const n = nos.length;
  if (n === 3) return [[.22,.49],[.78,.49],[.5,.19]];
  if (n === 4) {
    const caminho = fios.some(([i,j]) => i === 2 && j === 3);
    return caminho ? [[.6,.49],[.85,.26],[.35,.20],[.13,.46]] :
      [[.34,.32],[.66,.45],[.12,.53],[.86,.19]];
  }
  const colunas = Math.ceil(Math.sqrt(n*1.7));
  const linhas = Math.ceil(n/colunas);
  return nos.map((_,i) => {
    const linha = Math.floor(i/colunas);
    const total = Math.min(colunas,n-linha*colunas);
    const x = ((i%colunas)+.5)/total;
    return [linha%2 ? 1-x : x, .12 + .53*(linha+.5+.18*Math.sin(i*4))/linhas];
  });
}
