import { qualidadeFixa } from './aparelho.js';

// Um freio só para o céu e o mapa. Numa placa de vídeo, o comando de desenho volta
// na hora e o atraso aparece apenas no intervalo entre os quadros. Por isso a
// qualidade segue o ritmo real da tela, e não o tempo de cada desenho.
const janela = 30, lento = 22, pior = 34, ultimoNivel = 3;

export function criarRitmo({ fixa = qualidadeFixa } = {}) {
  const ouvintes = new Set();
  let nivel = 0, iniciado = false;
  let ultimo = 0, soma = 0, quadros = 0, seguidas = 0, descanso = 0;
  let quedas = [];

  function zerar() { ultimo = soma = quadros = seguidas = 0; }
  function mudar(novo) {
    nivel = novo;
    zerar();
    for (const avisar of ouvintes) avisar(nivel);
  }
  function avaliar(media, agora) {
    // Se dois cortes seguidos não mudaram o ritmo, o limite é do sistema (economia
    // de bateria, por exemplo). A qualidade volta e o app tenta de novo mais tarde.
    if (quedas.length > 1 && media > quedas.at(-2) * .95) {
      const inicio = nivel - 2;
      quedas = [];
      descanso = agora + 30000;
      return mudar(inicio);
    }
    if (media <= lento) { seguidas = 0; quedas = []; return; }
    if (nivel === ultimoNivel || agora < descanso) return;
    if (++seguidas < 2 && media < pior) return;
    quedas.push(media);
    mudar(nivel + 1);
  }

  return {
    get nivel() { return nivel; },
    // O nível de partida vem do aparelho. Depois disso, só o ritmo decide.
    iniciar(partida) {
      if (iniciado) return;
      iniciado = true;
      if (partida !== nivel) mudar(partida);
    },
    marcar(agora) {
      if (fixa()) return;
      const intervalo = agora - ultimo;
      ultimo = agora;
      // Uma pausa longa é a tela que voltou ou um painel que abriu, não lentidão.
      if (intervalo > 250 || intervalo <= 0) return;
      soma += Math.min(100, intervalo);
      if (++quadros < janela) return;
      const media = soma / quadros;
      soma = quadros = 0;
      avaliar(media, agora);
    },
    zerar,
    aoMudar(avisar) { ouvintes.add(avisar); return () => ouvintes.delete(avisar); },
  };
}

export const ritmo = criarRitmo();
if (globalThis.document) ritmo.aoMudar(n => document.documentElement.toggleAttribute('data-leve', n > 1));
