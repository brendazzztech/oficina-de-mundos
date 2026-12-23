import { compilaEmParalelo, partida, qualidadeFixa } from './aparelho.js';
import { ritmo } from './ritmo.js';
import { MathUtils, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { criarGalaxia } from './galaxia.js';
import { criarPlaneta } from './planeta.js';
import { estado, genoma } from './mundo.js';
import { criarRastros } from './cinema.js';
import { criarAbismo } from './abismo.js';
import { criarEstrela } from './estrela.js';
import { criarSupernova } from './supernova.js';
import { criarMeteoro, criarTunel } from './meteoro.js';
import { criarCenas } from './cenas.js';
import { criarFotos } from './fotos.js';
import { estrelas } from './luz.js';

const suave = (v, a, b) => MathUtils.smootherstep(v, a, b);
const frontal = new Vector3(-.70, .44, .50).normalize();
const largura = 420, altura = 282;
const corRGB = hex => new Vector3(...hex.slice(1).match(/../g).map(n => parseInt(n, 16) / 255));

// Um contexto WebGL para o mapa inteiro. As cópias nos botões preservam
// foco, captura do ponteiro, arrasto, lente e a absorção pelo Buraco Negro.
export function criarMapa3D({ sorte, reduzido, aoCarregar, aoFalhar, cores }) {
  const tela = document.createElement('canvas');
  const gl = tela.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const motor = new WebGLRenderer({ canvas: tela, context: gl, alpha: true });
  // Sem compilar algum shader, o mapa inteiro volta ao desenho 2D.
  let defeito = false;
  motor.debug.onShaderError = (contexto, programa, vertice, fragmento) => {
    defeito = true;
    console.warn('Shader recusado pelo aparelho.', contexto.getShaderInfoLog(fragmento) || contexto.getShaderInfoLog(vertice));
  };
  const camera = new PerspectiveCamera(22, largura / altura, .012, 30);
  const fotos = criarFotos(() => aoCarregar?.());
  const { grupo: galaxia, uniforms: luzGalaxia } = criarGalaxia(sorte, fotos);
  const planeta = criarPlaneta();
  const estrela = criarEstrela();
  const supernova = criarSupernova();
  const abismo = criarAbismo();
  const meteoro = criarMeteoro();
  const tunel = criarTunel();
  const rastros = criarRastros(sorte);
  const modelos = new WeakMap();
  const miniaturas = new Map();
  const eixo = new Vector3(), misturada = new Vector3(), brasa = new Vector3(1, .42, .16);
  let voo, quadro, corSol = estrelas[1], maiorW = 0, maiorH = 0;
  const tintas = cores.map(corRGB);

  // Em aparelhos lentos, as texturas perdem oitavas de detalhe e depois pixels,
  // antes que o movimento comece a engasgar. Por nível: oitavas de ruído, passos do
  // Buraco Negro, largura máxima de cada astro e fração da largura vista na tela.
  const niveis = [[6, 110, 630, 1], [5, 78, 420, 1], [4, 56, 315, .8], [3, 40, 210, .62]];
  ritmo.iniciar(partida(gl));
  const desligarRitmo = ritmo.aoMudar(() => qualidade());

  // Nenhum quadro espera todos os astros. A fila desenha o que couber no tempo
  // de um quadro e continua no próximo, sempre do pedido mais antigo ao mais novo.
  const orcamento = 7;
  const fila = new Set(), vistos = new Map();
  let ciclo = 0, lote = 0, descanso = 0;
  function agendar(canvas) {
    if (modelos.get(canvas)?.pronto) fila.add(canvas);
    else {
      const resto = [...fila].filter(c => modelos.get(c)?.pronto);
      for (const c of resto) fila.delete(c);
      fila.add(canvas);
      for (const c of resto) fila.add(c);
    }
    ciclo ||= requestAnimationFrame(esvaziar);
  }
  function esvaziar() {
    ciclo = 0;
    const inicio = performance.now();
    let feitos = 0;
    for (const canvas of fila) {
      // Astros ainda sem desenho passam na frente. Uma simples mudança de luz pode esperar.
      const novo = !modelos.get(canvas)?.pronto;
      if (voo || (!novo && inicio < descanso)) break;
      // Na GPU, o relógio não vê o custo. Poucos por quadro evitam que todos os
      // planetas pesem no mesmo instante e a tela dê um soluço.
      if (feitos++ >= (novo ? 4 : 2)) break;
      fila.delete(canvas);
      if (!canvas.isConnected) continue;
      if (!desenhar(canvas) && !voo) aoFalhar?.(canvas);
      const gasto = performance.now() - inicio;
      if (gasto <= orcamento) continue;
      descanso = performance.now() + gasto * 2;
      break;
    }
    if (fila.size) ciclo = requestAnimationFrame(esvaziar);
  }
  // Os primeiros pedidos de uma tela saem na hora. Os demais entram na fila.
  function cabeAgora() {
    if (!lote) requestAnimationFrame(() => { lote = 0; });
    return lote++ < 4;
  }

  // Compila os shaders enquanto a pessoa digita o PIN ou olha a visão geral. Sem
  // isso, a entrada e a primeira viagem param no meio à espera do driver.
  const paralelo = compilaEmParalelo(gl);
  async function aquecer() {
    for (const objeto of [...paralelo ? [galaxia, abismo] : [], planeta.grupo, estrela, rastros, meteoro, supernova, tunel]) {
      await new Promise(r => globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 120));
      if (encerrado || gl.isContextLost()) return;
      try {
        if (paralelo) await motor.compileAsync(objeto, camera);
        else motor.compile(objeto, camera);
      } catch { return; }
    }
  }
  let encerrado = false;

  function qualidade(cheia = false) {
    const [oitavas, passos] = niveis[cheia ? 0 : ritmo.nivel];
    planeta.uniforms.oitavas.value = oitavas;
    abismo.material.uniforms.passos.value = passos;
    supernova.material.uniforms.amostras.value = ritmo.nivel > 1 ? 9 : 24;
    maiorW = maiorH = 0;
  }

  function configurarGalaxia(modelo, tempo, viagem, escala) {
    const { tinta, cor, giro, vida = .5 } = modelo;
    const inclinacao = -1.06 - .13 * Math.sin(cor * 3.7) - giro * .2;
    galaxia.rotation.set(inclinacao + .62 * viagem, 0, -.42 + (cor % 3) * .40, 'ZXY');
    galaxia.rotateZ(giro - tempo * .055 - viagem * .5);
    galaxia.scale.setScalar(.92);
    const u = luzGalaxia;
    u.tinta.value = tinta;
    u.escala.value = escala;
    u.viagem.value = viagem;
    u.maturidade.value = vida;
    // Nenhum par de cores compartilha a mesma torção, sentido e fase.
    u.torcao.value = [0, .55, -.35, .85, -.6, .3][cor % 6];
    u.sentido.value = cor % 2 ? -1 : 1;
    u.fase.value = cor * 2.13;
  }

  function configurarAbismo(tempo, viagem) {
    abismo.rotation.z = .16 + .035 * Math.sin(tempo * .21) + viagem * .48;
    abismo.material.uniforms.tempo.value = tempo;
    abismo.material.uniforms.voo.value = viagem;
  }

  // O mundo junta o genoma (aparência fixa) e o estado (o que mudou no astro).
  function criarMundo(astro) {
    const g = genoma(astro);
    return { genoma: g, estado: estado(astro), tintas: g.cores.map(c => tintas[c] ?? tintas[0]) };
  }

  function configurarPlaneta({ mundo, cor, id, giro, tempo, luz, sol = corSol, distancia = 0 }, avancar, detalhe = 1) {
    const { grupo, esfera, anel, vapor, uniforms: u } = planeta;
    const { genoma: g, estado: e } = mundo;
    const t = tempo + avancar * 1.45;
    grupo.rotation.z = -.33 + .19 * (cor % 4) + avancar * .14;
    grupo.scale.setScalar(g.anel ? .50 : .46 + .024 * (id % 4));
    // Um mundo parado gira mais devagar.
    const volta = id * 1.8 + giro + t * (.10 + .018 * (id % 5)) * (1 - .6 * e.frio);
    esfera.rotation.set(.34, volta, 0);
    vapor.rotation.set(.34, volta + t * .03, 0);
    anel.rotation.set(-1.23 + .05 * (id % 3), 0, 0);
    grupo.updateMatrixWorld();
    planeta.configurar(g, e, mundo.tintas);
    planeta.orbitar(e.luas, id, t);
    u.vento.value = t * .03;
    u.tempo.value = t;
    u.oitavas.value = Math.max(3, niveis[ritmo.nivel][0] - (detalhe < .75 ? 1 : 0));
    u.sol.value.copy(luz ?? frontal);
    // A luz enfraquece nos astros do outro lado da estrela.
    u.corSol.value.set(...sol).multiplyScalar(1 - .30 * distancia);
    u.eixoAnel.value.copy(eixo.set(0, 0, 1).transformDirection(anel.matrixWorld));
  }

  function desenhar(canvas) {
    const modelo = modelos.get(canvas);
    if (!modelo || voo || defeito || gl.isContextLost()) return false;
    const { tipo } = modelo;
    dimensionar(canvas, modelo);
    const { width: w, height: h } = canvas;
    camera.clearViewOffset();
    camera.aspect = w / h;
    camera.position.set(0, 0, 4);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    // O buffer atende o maior desenho da cena e nada além disso, porque cada cópia
    // lê o buffer inteiro. Os demais usam só um canto dele, sem realocar memória.
    maiorW = Math.max(maiorW, w);
    maiorH = Math.max(maiorH, h);
    if (tela.width !== maiorW || tela.height !== maiorH) motor.setSize(maiorW, maiorH, false);
    motor.setViewport(0, 0, w, h);
    motor.setScissor(0, 0, w, h);
    motor.setScissorTest(true);
    if (tipo === 'abismo') {
      configurarAbismo(modelo.tempo, 0);
      motor.render(abismo, camera);
    } else if (tipo === 'estrela') {
      const u = estrela.material.uniforms;
      u.tempo.value = modelo.tempo;
      u.aspecto.value = 1;
      u.raio.value = .25;
      u.limite.value = 1;
      u.centro.value.set(0, 0);
      u.corSol.value.set(...modelo.sol);
      motor.render(estrela, camera);
    } else if (tipo === 'galaxia') {
      configurarGalaxia(modelo, modelo.tempo, 0, w / largura);
      motor.render(galaxia, camera);
    } else {
      configurarPlaneta(modelo, 0, h * (modelo.escala ?? 1) / altura);
      motor.render(planeta.grupo, camera);
    }
    motor.setScissorTest(false);
    if (defeito) return false;

    const c = canvas.getContext('2d');
    c.resetTransform();
    c.clearRect(0, 0, w, h);
    c.drawImage(tela, 0, tela.height - h, w, h, 0, 0, w, h);
    modelo.pronto = true;
    canvas.dataset.modelo = nomeDoModelo(tipo);
    return true;
  }
  const nomeDoModelo = tipo => ({ abismo: 'abismo', estrela: 'estrela', galaxia: 'espiral' })[tipo] ?? 'esfera';

  // Pixels que o astro ocupa de verdade. Os astros de um mapa têm a mesma largura:
  // medir um só, uma vez por segundo, evita refazer o layout para cada planeta.
  const medidas = new WeakMap();
  function larguraNaTela(canvas, tipo) {
    const campo = canvas.closest('.campo-orbitas'), dono = campo ?? canvas;
    let m = medidas.get(dono);
    if (!m || performance.now() - m.quando > 1000) medidas.set(dono, m = { quando: performance.now() });
    // Com a câmera do explorador, o mapa inteiro está ampliado.
    m.zoom ??= campo?.offsetWidth ? campo.getBoundingClientRect().width / campo.offsetWidth : 1;
    const parte = tipo === 'abismo' ? 'abismo' : 'astro';
    m[parte] ??= canvas.offsetWidth;
    // Em telas comuns, sobra folga para o planeta que passa na frente e cresce.
    return m[parte] * m.zoom * devicePixelRatio * (devicePixelRatio < 2 ? 1.4 : 1);
  }

  // Cada astro é desenhado do tamanho em que aparece. Num celular, desenhar maior
  // custava de quatro a sete vezes mais pixels para o navegador jogar fora.
  function dimensionar(canvas, { tipo, mini, lado }) {
    if (mini) return;
    const [, , teto, parte] = niveis[ritmo.nivel];
    const vista = tipo === 'estrela' ? 0 : larguraNaTela(canvas, tipo);
    const w = tipo === 'estrela' ? Math.round(lado * Math.min(1, teto / largura))
      : vista ? Math.min(teto, Math.max(96, Math.ceil(vista * parte / 16) * 16)) : teto;
    if (canvas.width === w) return;
    canvas.width = w;
    canvas.height = tipo === 'estrela' ? w : Math.round(w * altura / largura);
  }

  // A viagem ocupa a janela toda. Quando os quadros atrasam, a resolução cai na
  // hora e o movimento continua, em vez de esperar o próximo voo.
  // A próxima viagem já começa na resolução que este aparelho aguentou.
  let folego = 9;
  function telaDoVoo(w, h) {
    let d = Math.min(devicePixelRatio, [1.5, 1.2, .8, .5][ritmo.nivel], 1550 / Math.max(w, h), folego);
    let ultimo = 0, atrasos = 0;
    const aplicar = () => {
      motor.setSize(Math.round(w * d), Math.round(h * d), false);
      motor.setViewport(0, 0, tela.width, tela.height);
    };
    aplicar();
    return { acompanhar(agora) {
      const ms = ultimo ? agora - ultimo : 0;
      ultimo = agora;
      ritmo.zerar();
      atrasos = ms > 28 ? atrasos + 1 : Math.max(0, atrasos - 1);
      if (atrasos < 3 || d <= .34 || qualidadeFixa()) return;
      atrasos = 0;
      folego = d = Math.max(.34, d * .7);
      aplicar();
    } };
  }

  function finalizar(entrar) {
    if (!voo) return;
    const { origem, janela, destino } = voo;
    voo = null;
    cancelAnimationFrame(quadro);
    qualidade();
    if (origem) origem.style.visibility = '';
    janela.close();
    janela.remove();
    tela.remove();
    if (entrar) destino?.();
  }

  function poeira(modo, t, tinta, livre = 0, fase = 0) {
    const u = rastros.material.uniforms;
    const limpava = motor.autoClear;
    u.fase.value = fase;
    u.livre.value = livre;
    u.tempo.value = t;
    u.modo.value = modo;
    u.tinta.value = tinta;
    u.aspecto.value = camera.aspect;
    motor.autoClear = false;
    motor.render(rastros, camera);
    motor.autoClear = limpava;
  }

  function chegarNaEstrela(t, modelo) {
    const perto = suave(t, .56, 1);
    if (perto < .002) return;
    const u = estrela.material.uniforms;
    u.tempo.value = modelo.tempo;
    u.aspecto.value = camera.aspect;
    u.centro.value.set(0, -.15);
    u.raio.value = .004 + .134 * perto ** 2.4 * Math.min(1, camera.aspect / 1.2);
    u.limite.value = Math.min(1.2, u.raio.value * 5.5);
    u.forca.value = suave(t, .56, .70);
    u.corSol.value.set(...(estrelas[modelo.cor] ?? estrelas[1]));
    motor.autoClear = false;
    motor.render(estrela, camera);
    motor.autoClear = true;
    u.forca.value = 1;
  }

  const cenas = criarCenas({
    motor, camera, planeta, abismo, galaxia, supernova, meteoro, tunel, configurarPlaneta, configurarGalaxia, configurarAbismo,
    fogo: corRGB('#ff6e32'), tamanho: () => Math.min(tela.width, tela.height),
    brasa: (tinta, u) => misturada.copy(tinta).lerp(brasa, suave(u, .2, .8)),
    poeira,
  });

  // A alteração já foi salva. Pular a cena só encerra a apresentação.
  function evento(astros, nome, destino) {
    const cena = cenas[nome];
    if (voo || defeito || reduzido() || document.hidden || gl.isContextLost() || !astros.length) return destino?.();
    const janela = document.createElement('dialog');
    janela.className = 'voo-galaxia cena-astro cena-' + nome + (nome === 'meteoro' ? ' cena-nascimento' : '');
    janela.setAttribute('aria-label', cena.rotulo);
    const titulo = document.createElement('strong');
    titulo.textContent = nome === 'atalho' ? astros[1].nome :
      astros.length > 1 && !cena.soUmNome ? astros.length + ' astros' : astros[0].nome;
    if (cena.legenda) {
      const legenda = document.createElement('small');
      legenda.textContent = cena.legenda;
      titulo.prepend(legenda);
    }
    const pular = document.createElement('button');
    pular.textContent = 'Pular';
    pular.onclick = () => finalizar(true);
    janela.addEventListener('cancel', e => { e.preventDefault(); finalizar(true); });
    janela.append(tela, titulo, pular);
    document.body.append(janela);
    janela.showModal();
    voo = { janela, destino };
    const w = innerWidth, h = innerHeight;
    const tamanho = telaDoVoo(w, h);
    camera.clearViewOffset();
    camera.aspect = w/h;
    camera.position.set(0,0,4);
    camera.zoom = Math.min(1,w/h);
    camera.updateProjectionMatrix();
    const modelosCena = astros.map(a => ({ ...a, giro: 0, tempo: 0, tinta: corRGB(a.tom), mundo: a.mundo && criarMundo(a.mundo) }));
    const inicio = performance.now();
    function animar(agora) {
      if (!voo) return;
      tamanho.acompanhar(agora);
      const t = MathUtils.clamp((agora-inicio)/cena.duracao,0,1);
      if (t >= 1 || reduzido() || document.hidden || gl.isContextLost()) return finalizar(true);
      janela.style.opacity = suave(t,0,.1)*(cena.opaca ? 1 : 1-suave(t,.86,1));
      motor.clear();
      motor.autoClear = false;
      try { cena.desenhar(t, modelosCena, janela); }
      catch (erro) {
        // Um efeito com defeito não pode prender a pessoa em uma janela modal.
        console.warn('Cena interrompida.', erro);
        return finalizar(true);
      } finally { motor.autoClear = true; }
      quadro = requestAnimationFrame(animar);
    }
    animar(inicio);
  }

  function animarCamera(origem, volta, destino) {
    if (voo) return;
    document.querySelector('.fim-voo')?.remove();
    const modelo = modelos.get(origem);
    if (!modelo || defeito || gl.isContextLost() || reduzido()) return destino?.();
    const caixa = origem.getBoundingClientRect();
    if (!caixa.height) return destino?.();
    const janela = document.createElement('dialog');
    const espiral = modelo.tipo === 'galaxia';
    const buraco = modelo.tipo === 'abismo';
    janela.className = 'voo-galaxia' + (buraco ? ' voo-abismo' : espiral ? '' : ' voo-planeta');
    janela.classList.toggle('voo-volta', volta);
    janela.setAttribute('aria-label', volta
      ? (espiral || origem.closest('[data-abismo-home]') ? 'Voltando ao universo' : 'Voltando à galáxia')
      : (buraco ? 'Entrando no Buraco Negro' : espiral ? 'Entrando na galáxia' : 'Aproximando do planeta'));
    if (!espiral && !buraco) {
      janela.style.setProperty('--halo', modelo.tom + '58');
      janela.style.setProperty('--poeira-estelar', document.querySelector('#mapa').style.getPropertyValue('--poeira-estelar'));
    }
    janela.addEventListener('cancel', e => { e.preventDefault(); finalizar(false); });
    janela.append(tela);
    document.body.append(janela);
    janela.showModal();
    origem.style.visibility = 'hidden';
    voo = { origem, janela, destino };
    const w = innerWidth, h = innerHeight;
    const dx = w / 2 - (caixa.left + caixa.width / 2);
    const dy = h / 2 - (caixa.top + caixa.height / 2);
    const tamanho = telaDoVoo(w, h);
    const inicio = performance.now();
    const duracao = buraco ? 1460 : espiral ? 2070 : 2210;
    // Reserva espaço lateral para os anéis e as luas, mesmo no celular em pé.
    const enquadramento = modelo.mundo?.genoma.anel
      ? Math.min(.55, .32 * w / h)
      : Math.min(.65, .39 * w / h);

    // Um erro no meio da viagem leva direto ao destino, sem prender a pessoa.
    function animar(agora) {
      try { avancarVoo(agora); }
      catch (erro) {
        console.warn('Viagem interrompida.', erro);
        finalizar(true);
      }
    }
    function avancarVoo(agora) {
      if (!voo) return;
      tamanho.acompanhar(agora);
      const andamento = MathUtils.clamp((agora - inicio) / duracao, 0, 1);
      if (reduzido() || gl.isContextLost() || document.hidden) return finalizar(true);
      // Na volta, percorre a mesma trajetória até a posição atual do astro no mapa.
      const t = volta ? 1 - andamento : andamento;
      const centro = 1 - suave(t, 0, .66);
      camera.setViewOffset(w, h, dx * centro, dy * centro, w, h);
      const abertura = suave(t, 0, .7);
      camera.zoom = MathUtils.lerp(caixa.height / h, espiral || buraco ? 1 : enquadramento, abertura);
      if (buraco) {
        const mergulho = suave(t, .38, 1);
        camera.position.set(0, 0, 4 * Math.exp(-2.6 * mergulho));
        configurarAbismo(modelo.tempo + 3 * t, mergulho);
      } else if (espiral) {
        camera.position.y = .07 * Math.sin(t * Math.PI);
        camera.position.z = 4 * Math.exp(-4.03 * suave(t, .16, 1));
        camera.position.x = .035 * suave(t, .60, 1);
        configurarGalaxia(modelo, modelo.tempo, suave(t, .06, .92), Math.min(3, tela.height * camera.zoom / altura));
      } else {
        // Depois do enquadramento das luas, atravessa a camada de nuvens.
        const descida = suave(t,.64,1);
        const altitude = MathUtils.lerp(4, 2.23, suave(t, .08, .62));
        camera.position.set(.14 * Math.sin(t*Math.PI), 0, MathUtils.lerp(altitude,.61,descida));
        camera.zoom = MathUtils.lerp(camera.zoom,1,descida);
        janela.style.setProperty('--nevoa', suave(t,.81,1));
        configurarPlaneta(modelo, suave(t, 0, 1));
        janela.style.setProperty('--luz', abertura);
      }
      camera.updateProjectionMatrix();
      janela.style.backgroundColor = 'rgba(5,5,17,' + suave(t, 0, .43) + ')';
      motor.render(buraco ? abismo : espiral ? galaxia : planeta.grupo, camera);
      // As estrelas passam em volta do planeta, nunca por cima dele.
      if (!buraco) poeira(0,t,modelo.tinta,espiral ? 0 : 1);
      // No fim da viagem, um dos pontos vira a estrela do sistema visitado.
      if (espiral) chegarNaEstrela(t, modelo);
      if (andamento < 1) {
        quadro = requestAnimationFrame(animar);
      } else if (volta) {
        finalizar(true);
      } else {
        // Libera o contexto para a próxima tela enquanto o último quadro se dissipa.
        const fim = document.createElement('canvas');
        fim.width = tela.width;
        fim.height = tela.height;
        fim.className = 'fim-voo';
        if (!espiral && !buraco) fim.style.filter = 'blur(8px) brightness(.62) saturate(.8)';
        fim.getContext('2d').drawImage(tela, 0, 0);
        document.body.append(fim);
        finalizar(true);
        const limpar = () => fim.remove();
        fim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 330, easing: 'ease-out' })
          .finished.then(limpar, limpar);
      }
    }
    animar(inicio);
  }

  qualidade();
  aquecer();
  return {
    evento,
    // A viagem compartilha o contexto e os materiais do mapa com os dois astros.
    projetarPar(ctx, vista, corpos, largura, altura) {
      if (voo || defeito || gl.isContextLost() || corpos.some(o => !modelos.has(o.canvas))) return false;
      const { width, height } = ctx.canvas;
      if (tela.width !== width || tela.height !== height) motor.setSize(width, height, false);
      motor.setViewport(0, 0, width, height);
      motor.autoClear = false;
      try {
        motor.clear();
        for (const { canvas, x, y = 0, escala, giro } of corpos) {
          const modelo = modelos.get(canvas);
          configurarPlaneta({ ...modelo, giro: modelo.giro + giro }, 0);
          planeta.grupo.position.set(x, y, 0);
          planeta.grupo.scale.multiplyScalar(escala);
          motor.render(planeta.grupo, vista);
        }
        ctx.drawImage(tela, 0, 0, largura, altura);
      } finally {
        planeta.grupo.position.set(0, 0, 0);
        motor.autoClear = true;
      }
      return true;
    },
    // A cor do grupo escolhe a estrela. Fora de um sistema, a luz é neutra.
    sistema(cor) {
      corSol = estrelas[cor ?? 1] ?? estrelas[1];
      maiorW = maiorH = 0;
    },
    // O retrato do astro define o mundo. A vida, de 0 a 1, é a maturidade da galáxia.
    pintar(canvas, tom, { tempo = 0, vida = .5, retrato } = {}) {
      const { motivo, cor, astro } = canvas.dataset;
      // O tamanho original decide. Depois do primeiro desenho, a largura muda.
      const antes = modelos.get(canvas);
      const mini = antes?.mini ?? canvas.width < 200;
      const solido = !['galaxia', 'abismo', 'estrela'].includes(motivo);
      const mundo = solido ? criarMundo(retrato ?? { id: Number(astro), tipo: motivo, cor: Number(cor) }) : null;
      if (mini && solido) mundo.estado.progresso = 0;
      modelos.set(canvas, { tipo: motivo, id: Number(astro), cor: Number(cor), tinta: corRGB(tom),
        tom, giro: 0, tempo, vida, sol: corSol, mundo, mini, lado: antes?.lado ?? canvas.width });
      if (mini) {
        // As listas podem ter centenas de linhas. Cada astro é desenhado uma vez.
        if (ritmo.nivel > 1) return false;
        const e = mundo.estado;
        const chave = [motivo, cor, astro, canvas.width, mundo?.genoma.semente, e?.luas, e?.frio.toFixed(1), e?.aurora.toFixed(1)].join();
        const pronta = miniaturas.get(chave);
        if (pronta) {
          canvas.getContext('2d').drawImage(pronta, 0, 0);
          canvas.dataset.modelo = 'esfera';
          return true;
        }
        if (!desenhar(canvas)) return false;
        const copia = document.createElement('canvas');
        copia.width = canvas.width;
        copia.height = canvas.height;
        copia.getContext('2d').drawImage(canvas, 0, 0);
        miniaturas.set(chave, copia);
        return true;
      }
      if (defeito || gl.isContextLost()) return false;
      // Quando o mapa é refeito, o último desenho do astro cobre a espera na fila.
      const nome = motivo + astro + ':' + cor, anterior = vistos.get(nome);
      vistos.delete(nome);
      vistos.set(nome, canvas);
      if (vistos.size > 48) vistos.delete(vistos.keys().next().value);
      if (voo || cabeAgora() || !canvas.isConnected) return desenhar(canvas);
      dimensionar(canvas, modelos.get(canvas));
      if (anterior?.width) canvas.getContext('2d').drawImage(anterior, 0, 0, canvas.width, canvas.height);
      canvas.dataset.modelo = nomeDoModelo(motivo);
      agendar(canvas);
      return true;
    },
    // Profundidade negativa fica além da estrela, com a face toda iluminada.
    // Os astros próximos aparecem em contraluz, em fase crescente.
    iluminar(canvas, tempo, dx, dy, profundidade = 0) {
      const modelo = modelos.get(canvas);
      if (!modelo || voo) return;
      const longe = Math.hypot(dx, dy) || 1;
      (modelo.luz ??= new Vector3()).set(dx, dy, Math.max(30, longe * (.42 - .40 * profundidade))).normalize();
      modelo.distancia = Math.max(0, -profundidade);
      modelo.tempo = tempo;
      agendar(canvas);
    },
    girar(canvas, giro, tempo) {
      const modelo = modelos.get(canvas);
      if (!modelo || voo) return;
      modelo.giro = giro;
      // O giro sob o ponteiro responde na hora. O movimento contínuo espera a vez.
      if (tempo === undefined) return desenhar(canvas);
      modelo.tempo = tempo;
      agendar(canvas);
    },
    // Na pausa, os astros já desenhados ficam como estão. Só os novos seguem na fila.
    aquietar() { for (const canvas of [...fila]) if (modelos.get(canvas)?.pronto) fila.delete(canvas); },
    aproximar(origem, destino) { animarCamera(origem, false, destino); },
    afastar(astro) { animarCamera(astro, true); },
    cancelar() { if (!voo) return false; finalizar(false); return true; },
    concluir() { finalizar(true); },
    dispose() {
      encerrado = true;
      desligarRitmo();
      cancelAnimationFrame(ciclo);
      fila.clear();
      vistos.clear();
      finalizar(false);
      miniaturas.clear();
      fotos.descartar();
      for (const objeto of [...galaxia.children, abismo, estrela, supernova, meteoro, tunel, rastros, ...planeta.grupo.children]) {
        objeto.geometry.dispose();
        objeto.material.dispose();
      }
      motor.dispose();
      motor.forceContextLoss();
    },
  };
}
