// O aparelho informa a preferência dele. A chave em Configurações vale mais e fica
// guardada neste aparelho, para valer também na tela do PIN.
const movimento = (() => {
  const raiz = document.documentElement, chave = 'oficina-movimento';
  let escolha = null, escolhendo = false;
  let aparelho = typeof globalThis.oficinaSemMovimento !== 'boolean' ? undefined :
    globalThis.oficinaSemMovimento ? 'reduzido' : 'normal';
  try { escolha = localStorage.getItem(chave); } catch { /* Sem armazenamento, vale até fechar. */ }
  if (!['reduzido', 'normal'].includes(escolha)) escolha = null;
  function aplicar() {
    const valor = escolha ?? aparelho;
    if (valor) raiz.dataset.movimento = valor;
    else delete raiz.dataset.movimento;
  }
  const reduzido = () => {
    const { movimento } = raiz.dataset;
    return movimento ? movimento === 'reduzido' : reduce.matches;
  };
  aplicar();
  // O Android grava o atributo e avisa. Este ouvinte é o primeiro a receber o aviso.
  window.addEventListener('oficina-movimento', () => {
    if (!escolhendo) aparelho = raiz.dataset.movimento;
    aplicar();
  });
  return {
    reduzido,
    escolher(reduzir) {
      const valor = reduzir ? 'reduzido' : 'normal';
      // Uma escolha igual à do aparelho volta a acompanhar o aparelho.
      escolha = valor === (aparelho ?? (reduce.matches ? 'reduzido' : 'normal')) ? null : valor;
      try {
        if (escolha) localStorage.setItem(chave, escolha);
        else localStorage.removeItem(chave);
      } catch { /* Sem armazenamento, vale até fechar. */ }
      escolhendo = true;
      window.dispatchEvent(new Event('oficina-movimento'));
      escolhendo = false;
    },
  };
})();
const movimentoReduzido = movimento.reduzido;

function ceuDaHome(mapa, canvas, girarGalaxias) {
  const ctx = canvas.getContext('2d');
  const pequeno = matchMedia('(max-width: 670px)');
  const sorte = random(219);
  const cores = ['#d4ccff', '#afd9ff', '#ffe5bf', '#b9f9e4'];
  const estrelas = Array.from({ length: 356 }, (_, i) => ({
    x: sorte(), y: sorte(), distancia: sorte(), fase: sorte() * TAU, velocidade: .4 + sorte() * 1.6,
    cor: cores[i % cores.length], brilhante: i < 26,
  }));
  const particulas = Array.from({ length: 92 }, () => [sorte() * TAU, .34 + sorte(), sorte()]);
  const ponteiro = { x: 0, y: 0, alvoX: 0, alvoY: 0, pressao: 0, tocando: false };
  let tempoCosmos = 0, anteriorCosmos = 0;
  let campo3D, cena = 'vazio', tom = '', semWebGL = false;
  let ativo = false, pausado = false, frame = 0, largura = 0, altura = 0;
  let inicio = 0, ultimora = 0;
  // O céu cede depois dos astros. Ele é o fundo, mas ocupa a tela toda.
  const { ritmo } = OficinaHome;
  const economia = () => Math.max(0, ritmo.nivel - 1);
  const leve = () => pequeno.matches || navigator.connection?.saveData ||
    (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  // As fotos do céu 2D só são baixadas nos aparelhos sem WebGL.
  let espiral, nebulosa;
  function carregarFotos() {
    nebulosa = carregar('ceu/ofiuco.webp');
    const foto = carregar('ceu/m74.webp');
    foto.addEventListener('load', () => {
      const tamanho = Math.min(foto.width, foto.height);
      const camada = surface(tamanho, tamanho);
      camada.drawImage(foto, (tamanho - foto.width) / 2, (tamanho - foto.height) / 2);
      camada.globalCompositeOperation = 'destination-in';
      const alpha = camada.createRadialGradient(tamanho / 2, tamanho / 2, tamanho * .26,
        tamanho / 2, tamanho / 2, tamanho / 2);
      alpha.addColorStop(0, '#fff');
      alpha.addColorStop(1, '#fff0');
      camada.fillStyle = alpha;
      camada.fillRect(0, 0, tamanho, tamanho);
      espiral = camada.canvas;
      if (ativo) desenhar(ultimora);
    });
  }

  function carregar(src) {
    const imagem = new Image();
    imagem.src = src;
    imagem.addEventListener('load', () => { if (ativo && largura) desenhar(ultimora); });
    return imagem;
  }

  function ajustar() {
    if (!ativo || document.hidden) return;
    const w = mapa.clientWidth;
    const h = Math.min(mapa.clientHeight, innerHeight);
    if (!w || !h) return;
    const d = economia() > 1 ? .5 : economia() ? .75 : leve() || ritmo.nivel ? 1 : Math.min(devicePixelRatio, 1.5);
    const px = Math.round(w * d), py = Math.round(h * d);
    if (canvas.width !== px) canvas.width = px;
    if (canvas.height !== py) canvas.height = py;
    campo3D?.ajustar(w, h, d, leve() || Boolean(economia()));
    largura = w;
    altura = h;
    ctx.setTransform(px / w, 0, 0, py / h, 0, 0);
    desenhar(ultimora);
  }

  function nebulosidade(tempo) {
    ctx.fillStyle = '#040611';
    ctx.fillRect(0, 0, largura, altura);
    if (nebulosa?.naturalWidth) {
      const zoom = 1.13 * Math.max(largura / nebulosa.width, altura / nebulosa.height);
      const w = nebulosa.width * zoom, h = nebulosa.height * zoom;
      const x = (largura - w) * .58 + Math.sin(tempo * .105) * 24 + ponteiro.x * 18;
      const y = (altura - h) * .68 + Math.cos(tempo * .09) * 17 + ponteiro.y * 12;
      ctx.globalAlpha = .56;
      ctx.drawImage(nebulosa, x, y, w, h);
      ctx.globalAlpha = 1;
    }
    const sombra = ctx.createLinearGradient(0, 0, largura, altura * .34);
    sombra.addColorStop(0, '#030510e0');
    sombra.addColorStop(.38, '#080b1b70');
    sombra.addColorStop(1, '#0608131b');
    ctx.fillStyle = sombra;
    ctx.fillRect(0, 0, largura, altura);
    const base = ctx.createLinearGradient(0, altura * .46, 0, altura);
    base.addColorStop(0, '#05061000');
    base.addColorStop(1, '#080911f7');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, largura, altura);
  }

  function desenharEspiral(x, y, raio, inclinacao, fase, escala, opacidade) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(inclinacao);
    ctx.scale(1, escala);
    ctx.rotate(fase);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = opacidade;
    if (espiral) ctx.drawImage(espiral, -raio, -raio, raio * 2, raio * 2);
    else glow(ctx, 0, 0, raio * .7, raio * .43, '#8d76bcaa');
    ctx.restore();
  }

  function desenharEstrelas(tempo, reduzido) {
    const quantidade = economia() ? 98 : leve() || reduzido ? 196 : estrelas.length;
    for (let i = 0; i < quantidade; i++) {
      const { x, y, distancia, fase, velocidade, cor, brilhante } = estrelas[i];
      const fator = .45 + distancia * distancia * 1.3;
      const left = x * largura + ponteiro.x * fator * 24 + Math.sin(tempo * .16 + fase) * fator * 7;
      const top = y * altura + ponteiro.y * fator * 22 + Math.cos(tempo * .12 + fase) * fator * 6;
      const brilho = .46 + .48 * Math.sin(tempo * velocidade + fase) ** 2;
      ctx.globalAlpha = brilho * (.37 + distancia * .64);
      const r = .3 + distancia ** 2 * (brilhante ? 2.1 : 1.23);
      dot(ctx, left, top, r, cor);
      if (!brilhante || distancia < .24) continue;
      ctx.globalAlpha = brilho * .74;
      glow(ctx, left, top, r * 5.5, r * 5.5, cor + '70');
      ctx.strokeStyle = cor + '8c';
      ctx.lineWidth = .6;
      ctx.beginPath();
      ctx.moveTo(left - r * 4.4, top);
      ctx.lineTo(left + r * 4.4, top);
      ctx.moveTo(left, top - r * 5.8);
      ctx.lineTo(left, top + r * 5.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function desenhar(instante) {
    if (!largura || !altura) return;
    const reduzido = movimentoReduzido();
    const tempo = reduzido ? 0 : instante / 1000;
    const movel = pequeno.matches;
    const vazio = cena === 'vazio';
    const x = largura * (vazio ? movel ? .52 : .73 : .12) + ponteiro.x * 26;
    const y = altura * (vazio ? movel ? .25 : .37 : .16) + ponteiro.y * 20;
    const parado = mapa.querySelector('[data-cmd=pausarOrbitas][aria-pressed=true]');
    if (!reduzido && !parado && !pausado && anteriorCosmos)
      tempoCosmos += Math.min(100, Math.max(0, instante - anteriorCosmos)) / 1000;
    anteriorCosmos = instante;
    const disco = mapa.querySelector('.atalho-abismo canvas')?.getBoundingClientRect();
    const origem = canvas.getBoundingClientRect();
    const lente = disco?.width ? {
      x: disco.left + disco.width/2 - origem.left,
      y: disco.top + disco.height/2 - origem.top,
      r: disco.width / 10.4,
    } : null;
    const chegada = inicio && !reduzido ? clamp((instante - inicio) / 1900, 0, 1) : 1;
    if (campo3D?.desenhar({ tempo, curso: tempoCosmos, ponteiro, lente, cena, tom, chegada })) return;
    // Daqui em diante, só o céu 2D dos aparelhos sem WebGL.
    if (!nebulosa) carregarFotos();
    nebulosidade(tempo);
    if (vazio) desenharEspiral(x, y, Math.min(largura * (movel ? .67 : .40), altura * .76),
      -.27, tempo * .051 + .38, movel ? .72 : .74, .95);
    else if (cena === 'home' && !economia()) desenharEspiral(x, y, Math.min(largura * .12, 136), -.64, -.055 * tempo, .41, .57);
    desenharEstrelas(tempo, reduzido);
    const t = (instante - inicio) / 960;
    if (!reduzido && inicio && t >= 0 && t < 1) {
      const limite = leve() || economia() ? 24 : particulas.length;
      for (let i = 0; i < limite; i++) {
        const [angulo, velocidade, brilho] = particulas[i];
        const distancia = (18 + t * Math.min(largura * .54, 680)) * velocidade;
        ctx.globalAlpha = (1 - t) * brilho;
        dot(ctx, x + Math.cos(angulo) * distancia, y + Math.sin(angulo) * distancia, 1 + brilho * 2.2, cores[i % cores.length]);
      }
      ctx.globalAlpha = 1;
    }
  }

  function animar(agora) {
    frame = 0;
    if (!ativo || pausado || document.hidden || movimentoReduzido()) return;
    ritmo.marcar(agora);
    if (agora - ultimora >= (economia() > 1 ? 90 : leve() || economia() ? 31 : 15)) {
      ultimora = agora;
      ponteiro.x += (ponteiro.alvoX - ponteiro.x) * .12;
      ponteiro.y += (ponteiro.alvoY - ponteiro.y) * .12;
      ponteiro.pressao += (Number(ponteiro.tocando) - ponteiro.pressao) * .18;
      desenhar(agora);
      girarGalaxias(ponteiro);
    }
    frame = requestAnimationFrame(animar);
  }

  function sincronizar() {
    cancelAnimationFrame(frame);
    frame = 0;
    ritmo.zerar();
    const animado = ativo && !pausado && !document.hidden && !movimentoReduzido();
    if (campo3D && (!ativo || movimentoReduzido())) {
      campo3D.remover();
      campo3D = null;
    }
    // Com movimento reduzido, o céu 2D é desenhado uma vez e não abre outro contexto.
    if (animado && !campo3D && !semWebGL) {
      try {
        campo3D = OficinaHome.criarCeu3D(canvas, random(219), () => { if (ativo && largura) desenhar(ultimora); });
      } catch (erro) {
        console.warn('Usando o céu 2D.', erro);
      }
      semWebGL = !campo3D;
    }
    mapa.toggleAttribute('data-ceu-ativo', animado);
    if (!ativo || document.hidden) return;
    if (movimentoReduzido()) Object.assign(ponteiro, { x: 0, y: 0, alvoX: 0, alvoY: 0, pressao: 0, tocando: false });
    ajustar();
    if (animado) frame = requestAnimationFrame(animar);
  }

  function acompanhar(evento) {
    if (!ativo || movimentoReduzido()) return;
    const box = canvas.getBoundingClientRect();
    ponteiro.alvoX = clamp((evento.clientX - box.left) / box.width * 2 - 1, -1, 1);
    ponteiro.alvoY = clamp((evento.clientY - box.top) / box.height * 2 - 1, -1, 1);
  }

  mapa.addEventListener('pointermove', acompanhar, { passive: true });
  mapa.addEventListener('pointerdown', (evento) => {
    if (!ativo || movimentoReduzido()) return;
    acompanhar(evento);
    ponteiro.tocando = true;
  }, { passive: true });
  const soltar = () => { ponteiro.tocando = false; };
  window.addEventListener('pointerup', soltar, { passive: true });
  window.addEventListener('pointercancel', soltar, { passive: true });
  mapa.addEventListener('pointerleave', () => {
    ponteiro.alvoX = ponteiro.alvoY = 0;
    soltar();
  });
  new ResizeObserver(ajustar).observe(mapa);
  ritmo.aoMudar(ajustar);
  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('oficina-movimento', sincronizar);
  reduce.addEventListener('change', sincronizar);
  pequeno.addEventListener('change', sincronizar);

  return {
    mostrar(visivel, novaCena = 'vazio', novoTom = '') {
      if (visivel === ativo && cena === novaCena && tom === novoTom) return;
      cena = novaCena;
      tom = novoTom;
      ativo = visivel;
      canvas.hidden = !visivel;
      sincronizar();
    },
    pausar(pausa) {
      if (pausa === pausado) return;
      pausado = pausa;
      sincronizar();
    },
    chegada() {
      if (movimentoReduzido()) return;
      inicio = performance.now();
      mapa.classList.add('chegada');
    },
  };
}
