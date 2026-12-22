if (typeof globalThis.oficinaSemMovimento === 'boolean') {
  document.documentElement.dataset.movimento = globalThis.oficinaSemMovimento ? 'reduzido' : 'normal';
}
const movimentoReduzido = () => {
  const nativo = document.documentElement.dataset.movimento;
  return nativo ? nativo === 'reduzido' : reduce.matches;
};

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
  let campo3D, comGalaxias = false;
  let ativo = false, pausado = false, frame = 0, largura = 0, altura = 0;
  let inicio = 0, ultimo = 0, ultimora = 0, lentos = 0, economizar = false;
  const leve = () => pequeno.matches || navigator.connection?.saveData ||
    (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  const nebulosa = carregar('ceu/ofiuco.webp');
  const foto = carregar('ceu/m74.webp');
  let espiral;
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
    const d = leve() || economizar ? 1 : Math.min(devicePixelRatio, 1.5);
    const px = Math.round(w * d), py = Math.round(h * d);
    if (canvas.width !== px) canvas.width = px;
    if (canvas.height !== py) canvas.height = py;
    campo3D?.ajustar(w, h, d, leve() || economizar);
    largura = w;
    altura = h;
    ctx.setTransform(px / w, 0, 0, py / h, 0, 0);
    desenhar(ultimora);
  }

  function nebulosidade(tempo) {
    ctx.fillStyle = '#040611';
    ctx.fillRect(0, 0, largura, altura);
    if (nebulosa.naturalWidth) {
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
    const quantidade = economizar ? 98 : leve() || reduzido ? 196 : estrelas.length;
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

  function bolhas(tempo) {
    if (economizar) return;
    const r = Math.min(largura * .062, 50);
    const x = largura * (pequeno.matches ? .78 : .91) + ponteiro.x * 24;
    const y = altura * .64 + ponteiro.y * 14;
    const distância = r * (1.28 + Math.sin(tempo * .76) * .54 - ponteiro.pressao * .72);
    const a = x - distância * .64, b = x + distância * .64;
    const gradiente = ctx.createLinearGradient(a - r, y - r, b + r, y + r);
    gradiente.addColorStop(0, '#bea2f74c');
    gradiente.addColorStop(.46, '#6c73c010');
    gradiente.addColorStop(1, '#91eed663');
    ctx.beginPath();
    if (distância < r * 1.42) {
      ctx.moveTo(a, y - r * .4);
      ctx.bezierCurveTo(a + r, y - r * .22, b - r, y - r * .22, b, y - r * .45);
      ctx.lineTo(b, y + r * .45);
      ctx.bezierCurveTo(b - r, y + r * .22, a + r, y + r * .22, a, y + r * .4);
      ctx.closePath();
    }
    ctx.moveTo(a + r, y);
    ctx.ellipse(a, y, r, r * (.91 + ponteiro.pressao * .16), -.28, 0, TAU);
    ctx.moveTo(b + r * .72, y + 5);
    ctx.ellipse(b, y + 5, r * .72, r * .81, .24, 0, TAU);
    ctx.fillStyle = gradiente;
    ctx.strokeStyle = '#d0c8fa51';
    ctx.lineWidth = .8;
    ctx.fill();
    ctx.stroke();
  }

  function desenhar(instante) {
    if (!largura || !altura) return;
    const reduzido = movimentoReduzido();
    const tempo = reduzido ? 0 : instante / 1000;
    const movel = pequeno.matches;
    const x = largura * (comGalaxias ? .78 : movel ? .52 : .73) + ponteiro.x * 26;
    const y = altura * (comGalaxias ? .13 : movel ? .25 : .37) + ponteiro.y * 20;
    nebulosidade(tempo);
    desenharEspiral(x, y, Math.min(largura * (movel ? .67 : .40), altura * .76),
      -.27, tempo * .051 + .38, movel ? .72 : .74, comGalaxias ? .57 : .95);
    if (!economizar) desenharEspiral(largura * (movel ? .13 : .12) - ponteiro.x * 16, altura * .16,
      Math.min(largura * .12, 136), -.64, -.055 * tempo, .41, .57);
    if (!campo3D?.desenhar(tempo, ponteiro)) desenharEstrelas(tempo, reduzido);
    if (!reduzido && !comGalaxias) bolhas(tempo);
    const t = (instante - inicio) / 960;
    if (!reduzido && inicio && t >= 0 && t < 1) {
      const limite = leve() || economizar ? 24 : particulas.length;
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
    if (ultimo && !economizar) {
      lentos = agora - ultimo > 28 ? lentos + 1 : Math.max(0, lentos - 1);
      if (lentos >= 14) { economizar = true; ajustar(); }
    }
    ultimo = agora;
    if (agora - ultimora >= (leve() || economizar ? 31 : 15)) {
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
    frame = ultimo = 0;
    const animado = ativo && !pausado && !document.hidden && !movimentoReduzido();
    if ((!ativo || movimentoReduzido()) && campo3D) {
      campo3D.remover();
      campo3D = null;
    }
    if (animado && !campo3D) {
      try {
        campo3D = OficinaHome.criarEstrelas(canvas, random(219));
      } catch (erro) {
        console.warn('Usando o céu 2D.', erro);
      }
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
  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('oficina-movimento', sincronizar);
  reduce.addEventListener('change', sincronizar);
  pequeno.addEventListener('change', sincronizar);

  return {
    mostrar(visivel, galaxias = false) {
      if (visivel === ativo && comGalaxias === galaxias) return;
      comGalaxias = galaxias;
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
