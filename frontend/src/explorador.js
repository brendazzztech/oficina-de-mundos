import { MathUtils } from 'three';
import './explorador.css';

const suave = MathUtils.smootherstep;
const tau = Math.PI * 2;

// O explorador conduz a câmera pelo mapa real. O painel fica fora do mapa, então o
// desenho pode ser refeito a cada aprovação sem perder o foco nem a viagem.
// Durante o passeio o mapa fica inerte: nenhum gesto disputa a câmera.
export function criarExplorador({ palco, conteudo, topo, reduzido, icones, marcador, decidir, abrir, aoMudar }) {
  let itens, indice, decisoes, origem, painel, tela, ctx, sair;
  let camera = { x: 0, y: 0, k: 1 }, passos = [], quadro, efeito, foco = null;
  const nuvem = Array.from({ length: 190 }, (_, i) => ({ u: i / 190, v: Math.random(), k: Math.random(), f: Math.random() * tau }));
  const campo = () => conteudo.querySelector('.campo-orbitas');
  const icone = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const atual = () => itens[indice];
  const alvos = () => atual() ? [marcador(atual().a), marcador(atual().b)] : [];

  function centro(elemento) {
    const c = (elemento.querySelector('canvas') ?? elemento).getBoundingClientRect();
    return [c.left + c.width / 2, c.top + c.height / 2, c.width];
  }
  // Posição sem a câmera, mesmo no meio de uma transição.
  function noCampo(elemento) {
    const area = campo(), caixa = area.getBoundingClientRect();
    const k = caixa.width / area.offsetWidth || 1;
    const [x, y, w] = centro(elemento);
    return [(x - caixa.left) / k, (y - caixa.top) / k, w / k];
  }
  function aplicar(ms = 0) {
    const area = campo();
    if (!area) return;
    area.style.transformOrigin = '0 0';
    area.style.transition = ms && !reduzido() ? 'transform ' + ms + 'ms cubic-bezier(.45,.02,.2,1)' : 'none';
    area.style.transform = camera.k === 1 && !camera.x && !camera.y ? '' :
      'translate(' + camera.x.toFixed(1) + 'px,' + camera.y.toFixed(1) + 'px) scale(' + camera.k.toFixed(3) + ')';
  }
  function enquadrar(elementos, ms, aproximar = 1.75) {
    const area = campo();
    const vistos = elementos.filter(Boolean);
    if (!area || !vistos.length) return;
    const pontos = vistos.map(noCampo);
    const xs = pontos.map(p => p[0]), ys = pontos.map(p => p[1]);
    const alto = topo(), baixo = painel.getBoundingClientRect().top;
    const w = innerWidth, h = Math.max(120, baixo - alto);
    const largura = Math.max(...xs) - Math.min(...xs) + pontos[0][2], altura = Math.max(...ys) - Math.min(...ys) + pontos[0][2] * .9;
    const k = Math.min(aproximar, w * .94 / largura, h * .96 / altura);
    const pai = area.offsetParent.getBoundingClientRect();
    camera = {
      k: Math.max(.45, k),
      x: 0, y: 0,
    };
    camera.x = w / 2 - pai.left - area.offsetLeft - (Math.max(...xs) + Math.min(...xs)) / 2 * camera.k;
    camera.y = (alto + baixo) / 2 - pai.top - area.offsetTop - (Math.max(...ys) + Math.min(...ys)) / 2 * camera.k;
    aplicar(ms);
  }
  function destacar(elementos) {
    foco = elementos;
    conteudo.querySelectorAll('.em-destaque').forEach(e => e.classList.remove('em-destaque'));
    for (const e of elementos) e?.classList.add('em-destaque');
  }
  function parar() { passos.forEach(clearTimeout); passos = []; }

  function viajar() {
    parar();
    const [a, b] = alvos();
    efeito = { nome: 'fluxo', inicio: performance.now() };
    if (reduzido() || a === b) {
      destacar([a, b]);
      enquadrar([a, b], 900, a === b ? 1.5 : 1.75);
      return desenharUmaVez();
    }
    // Primeiro um astro, depois o outro. No fim, os dois no mesmo quadro.
    destacar([a]);
    enquadrar([a], 1000);
    passos.push(setTimeout(() => { const [, y] = alvos(); destacar([y]); enquadrar([y], 1350); }, 1350));
    passos.push(setTimeout(() => { const par = alvos(); destacar(par); enquadrar(par, 1150); }, 3150));
  }

  function luz(x, y, r, cor, alfa) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = MathUtils.clamp(alfa, 0, 1);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function ajustarTela() {
    const d = Math.min(devicePixelRatio, 1.5);
    const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  function desenhar(agora) {
    ajustarTela();
    const [a, b] = alvos();
    if (!efeito || !a || !b || a === b) return;
    const [ax, ay] = centro(a), [bx, by] = centro(b);
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d, curva = Math.min(70, d * .14);
    const ponto = u => { const c = Math.sin(Math.PI * u) * curva; return [ax + dx * u + nx * c, ay + dy * u + ny * c]; };
    const ms = agora - efeito.inicio;
    const { nome } = efeito;
    const t = Math.min(1, ms / (nome === 'aprovada' ? 1500 : 1350));
    ctx.globalCompositeOperation = 'lighter';
    if (reduzido()) {
      if (nome === 'descartada') return;
      ctx.globalAlpha = .9;
      ctx.strokeStyle = '#a9eaff';
      ctx.lineWidth = 2;
      ctx.setLineDash(nome === 'aprovada' ? [] : [5, 7]);
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) ctx.lineTo(...ponto(i / 24));
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    const entrada = nome === 'fluxo' ? suave(ms, 700, 2600) : 1;
    const unir = nome === 'aprovada' ? suave(t, 0, .55) : 0;
    const soltar = nome === 'descartada' ? t : 0;
    const fim = nome === 'fluxo' ? 1 : 1 - suave(t, nome === 'aprovada' ? .62 : .35, 1);
    if (unir) {
      // A linha cresce dos dois astros e se encontra no meio.
      ctx.globalAlpha = fim;
      ctx.strokeStyle = '#d9fbff';
      ctx.shadowColor = '#4ddfff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.6;
      for (const lado of [0, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) { const u = i / 16 * .5 * unir; ctx.lineTo(...ponto(lado ? 1 - u : u)); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      luz(...ponto(.5), 80, '#aef3ff', .9 * suave(t, .42, .56) * fim);
    }
    for (const { u, v, k, f } of nuvem) {
      const s = (u + ms * (v > .5 ? .00016 : -.00013) + 10) % 1;
      if (nome === 'fluxo' && s > entrada) continue;
      let [x, y] = ponto(s);
      const onda = Math.sin(Math.PI * s) * (4 + 15 * k) * (1 - unir) * Math.sin(s * 11 + f + ms * .0022);
      const longe = (1 - Math.exp(-2.6 * soltar)) * (40 + 170 * v);
      x += nx * onda + Math.cos(f) * longe;
      y += ny * onda + Math.sin(f) * longe + soltar * soltar * 26;
      const alfa = (.25 + .75 * k) * Math.sin(Math.PI * Math.min(1, s * 1.02)) ** .5 * fim;
      const cor = k > .66 ? '#a5eaff' : k > .33 ? '#d4a2ff' : '#fff2e5';
      if (k > .7) luz(x, y, 9, cor, alfa * .5);
      ctx.globalAlpha = alfa;
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.arc(x, y, .7 + 1.3 * k * k, 0, tau);
      ctx.fill();
    }
    if (nome !== 'fluxo' && t === 1) efeito = null;
  }
  function desenharUmaVez() { requestAnimationFrame(agora => { if (painel) desenhar(agora); }); }
  function animar(agora) {
    if (!painel) return;
    quadro = requestAnimationFrame(animar);
    if (document.hidden || reduzido() || agora - (animar.ultimo ?? 0) < 24) return;
    animar.ultimo = agora;
    desenhar(agora);
  }

  function escrever() {
    const p = atual(), decisao = decisoes[indice];
    const q = s => painel.querySelector(s);
    q('.lx-contador').textContent = (indice + 1) + ' de ' + itens.length;
    q('h3').textContent = p.nome;
    q('.lx-motivo').textContent = p.motivo;
    const nomes = [...painel.querySelectorAll('.lx-par button')];
    // Os nomes seguem a ordem em que os astros aparecem na tela.
    const [ma, mb] = alvos();
    painel.querySelector('.lx-par').classList.toggle('lx-invertido', Boolean(ma && mb) && centro(ma)[0] > centro(mb)[0]);
    nomes.forEach((botao, i) => {
      const o = i ? p.b : p.a;
      botao.querySelector('span').textContent = o.title;
      botao.setAttribute('aria-label', 'Abrir ' + o.title);
      botao.title = p.trechos?.[i] ? '“' + p.trechos[i] + '”' : o.title;
    });
    q('[data-lx=anterior]').disabled = !indice;
    q('[data-lx=proxima]').disabled = indice === itens.length - 1;
    q('.lx-decidir').hidden = Boolean(decisao);
    q('.lx-feito').hidden = !decisao;
    q('.lx-feito span').textContent = decisao === 'aprovada' ? 'Conexão aprovada' : 'Sugestão descartada';
    q('[data-lx=seguir]').textContent = decisoes.every(Boolean) ? 'Encerrar passeio' : 'Seguir viagem';
    painel.dataset.estado = decisao || 'pendente';
  }
  function irPara(i) { indice = i; escrever(); viajar(); }
  function agir(acao) {
    if (!decidir(atual(), acao)) {
      painel.querySelector('.lx-erro').textContent = 'O mapa mudou. Encerre o passeio e abra de novo para rever as sugestões.';
      return;
    }
    decisoes[indice] = acao === 'desfazer' ? undefined : acao;
    parar();
    efeito = { nome: acao === 'desfazer' ? 'fluxo' : acao, inicio: performance.now() - (acao === 'desfazer' ? 2600 : 0) };
    escrever();
    // O mapa foi refeito. A câmera volta ao mesmo lugar, sem transição.
    api.reaplicar();
    const par = alvos();
    destacar(par);
    enquadrar(par, 700);
    painel.querySelector(acao === 'desfazer' ? '[data-lx=aprovar]' : '[data-lx=seguir]').focus({ preventScroll: true });
    if (reduzido()) desenharUmaVez();
  }
  const comandos = {
    aprovar: () => agir('aprovada'), descartar: () => agir('descartada'), desfazer: () => agir('desfazer'),
    anterior: () => irPara(indice - 1), proxima: () => irPara(indice + 1), rever: viajar,
    seguir() {
      const depois = decisoes.findIndex((d, i) => !d && i > indice);
      const resta = depois < 0 ? decisoes.findIndex(d => !d) : depois;
      if (resta < 0) return api.encerrar();
      irPara(resta);
      painel.querySelector('[data-lx=aprovar]').focus({ preventScroll: true });
    },
    abrirA: () => abrir(atual().a), abrirB: () => abrir(atual().b), sair: () => api.encerrar(),
  };
  function aoClicar(e) { const botao = e.target.closest('[data-lx]'); if (botao) comandos[botao.dataset.lx](); }
  function aoTeclar(e) {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); api.encerrar(); }
  }
  function aoRedimensionar() { if (foco) enquadrar(alvos(), 0); if (reduzido()) desenharUmaVez(); }

  const api = {
    get ativo() { return Boolean(painel); },
    iniciar(propostas, { agente, aoSair }) {
      api.encerrar({ devolverFoco: false });
      itens = propostas;
      indice = 0;
      decisoes = Array(itens.length).fill(undefined);
      sair = aoSair;
      origem = scrollY;
      painel = document.createElement('section');
      painel.id = 'explorador';
      painel.tabIndex = -1;
      painel.setAttribute('aria-labelledby', 'lx-titulo');
      painel.innerHTML = '<header><strong id="lx-titulo"></strong><span class="lx-contador"></span>' +
        '<button type="button" data-lx="anterior" aria-label="Sugestão anterior">' + icone('M15 6l-6 6 6 6') + '</button>' +
        '<button type="button" data-lx="proxima" aria-label="Próxima sugestão">' + icone('M9 6l6 6-6 6') + '</button>' +
        '<button type="button" data-lx="sair" aria-label="Encerrar passeio">' + icone('M6 6l12 12M6 18L18 6') + '</button></header>' +
        '<div class="lx-par"><button type="button" data-lx="abrirA"><span></span></button><i aria-hidden="true"></i><button type="button" data-lx="abrirB"><span></span></button></div>' +
        '<div aria-live="polite"><div class="lx-tema"><h3></h3><span class="lx-selo"></span></div><p class="lx-motivo"></p></div><p class="erro lx-erro" role="alert"></p>' +
        '<div class="lx-acoes lx-decidir"><button type="button" class="primario" data-lx="aprovar">' + icone('M4 12l5 5L20 6') + 'Aprovar conexão</button>' +
        '<button type="button" data-lx="descartar">Descartar</button>' +
        '<button type="button" data-lx="rever" class="lx-rever">' + icone(icones.undo) + '<span>Rever viagem</span></button></div>' +
        '<div class="lx-acoes lx-feito" hidden><span role="status"></span><button type="button" data-lx="desfazer">Desfazer</button>' +
        '<button type="button" class="primario" data-lx="seguir">Seguir viagem</button></div>';
      painel.querySelector('#lx-titulo').textContent = agente ? agente + ' explorador' : 'Explorador';
      painel.querySelector('.lx-selo').textContent = agente ? 'Seu agente' : 'Regras locais';
      tela = document.createElement('canvas');
      tela.className = 'lx-luz';
      tela.setAttribute('aria-hidden', 'true');
      ctx = tela.getContext('2d');
      palco.append(tela, painel);
      painel.classList.toggle('lx-parado', reduzido());
      conteudo.inert = true;
      document.documentElement.classList.add('explorando');
      painel.addEventListener('click', aoClicar);
      document.addEventListener('keydown', aoTeclar);
      addEventListener('resize', aoRedimensionar);
      aoMudar(true);
      escrever();
      painel.focus({ preventScroll: true });
      viajar();
      quadro = requestAnimationFrame(animar);
    },
    // O mapa em JS é recriado a cada gravação. A câmera continua onde estava.
    reaplicar() { if (painel) { aplicar(); destacar(alvos()); } },
    encerrar({ devolverFoco = true } = {}) {
      if (!painel) return false;
      parar();
      cancelAnimationFrame(quadro);
      document.removeEventListener('keydown', aoTeclar);
      removeEventListener('resize', aoRedimensionar);
      painel.remove();
      tela.remove();
      painel = tela = efeito = foco = null;
      destacar([]);
      conteudo.inert = false;
      document.documentElement.classList.remove('explorando');
      camera = { x: 0, y: 0, k: 1 };
      aplicar(devolverFoco ? 700 : 0);
      aoMudar(false);
      if (devolverFoco) { scrollTo(0, origem); sair?.(); }
      return true;
    },
  };
  return api;
}
