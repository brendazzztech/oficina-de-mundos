import { MathUtils, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { criarGalaxia } from './galaxia.js';
import { criarPlaneta } from './planeta.js';
import { criarAbismo } from './abismo.js';

const suave = (v, a, b) => MathUtils.smootherstep(v, a, b);
const corRGB = hex => new Vector3(...hex.slice(1).match(/../g).map(n => parseInt(n, 16) / 255));

// Um contexto WebGL para o mapa inteiro. As cópias nos botões preservam
// foco, captura do ponteiro, arrasto, lente e a absorção pelo Buraco Negro.
export function criarMapa3D({ sorte, reduzido }) {
  const tela = document.createElement('canvas');
  const gl = tela.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const motor = new WebGLRenderer({ canvas: tela, context: gl, alpha: true });
  const camera = new PerspectiveCamera(22, 420 / 282, .012, 30);
  const galaxia = criarGalaxia(sorte);
  const planeta = criarPlaneta();
  const abismo = criarAbismo();
  const modelos = new WeakMap();
  let voo, quadro;

  function configurarGalaxia(modelo, tempo, viagem, escala) {
    const { tinta, cor, giro } = modelo;
    const inclinacao = .96 + .14 * Math.sin(cor * 3.7) + giro * .27;
    galaxia.rotation.set(inclinacao - .68 * viagem, 0, -.37 + (cor % 3) * .32, 'ZXY');
    galaxia.rotateZ(cor * 1.9 + giro + tempo * .075 + viagem * .5);
    const u = galaxia.material.uniforms;
    u.tinta.value = tinta;
    u.escala.value = escala;
    u.viagem.value = viagem;
  }

  function configurarAbismo(tempo, viagem) {
    abismo.rotation.z = .18 + .10 * Math.sin(tempo * .52) + viagem * .48;
    abismo.material.uniforms.tempo.value = tempo;
    abismo.material.uniforms.voo.value = viagem;
  }

  function configurarPlaneta({ tipo, cor, id, tinta, giro }, avancar) {
    const { grupo, esfera, anel } = planeta;
    const projeto = tipo === 'project';
    anel.visible = projeto;
    grupo.rotation.z = -.33 + .19 * (cor % 4) + avancar * .14;
    grupo.scale.setScalar(projeto ? .55 : .46 + .024 * (id % 4));
    esfera.rotation.set(.34, id * 1.8 + giro + avancar * .88, 0);
    const u = esfera.material.uniforms;
    u.tinta.value = tinta;
    u.gigante.value = projeto;
    u.semente.value = (id % 109) * .71 + cor;
  }

  function desenhar(canvas) {
    const modelo = modelos.get(canvas);
    if (!modelo || voo || gl.isContextLost()) return false;
    const { tipo, tom, progresso } = modelo;
    camera.clearViewOffset();
    camera.aspect = 420 / 282;
    camera.position.set(0, 0, 4);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    if (tela.width !== 420 || tela.height !== 282) motor.setSize(420, 282, false);
    const espiral = tipo === 'galaxia';
    if (tipo === 'abismo') {
      configurarAbismo(modelo.tempo, 0);
      motor.render(abismo, camera);
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, 420, 282);
      c.drawImage(tela, 0, 0);
      canvas.dataset.modelo = 'abismo';
      return true;
    } else if (espiral) {
      configurarGalaxia(modelo, modelo.tempo, 0, 1);
      motor.render(galaxia, camera);
    } else {
      configurarPlaneta(modelo, 0);
      motor.render(planeta.grupo, camera);
    }

    const c = canvas.getContext('2d');
    c.resetTransform();
    c.clearRect(0, 0, 420, 282);
    c.save();
    c.translate(210, 141);
    const halo = c.createRadialGradient(0, 0, 30, 0, 0, 141);
    halo.addColorStop(0, tom + '91');
    halo.addColorStop(.65, tom + '34');
    halo.addColorStop(1, tom + '00');
    c.fillStyle = halo;
    c.fillRect(-141, -141, 282, 282);
    c.drawImage(tela, -210, -141);
    if (progresso > 0) {
      c.beginPath();
      c.arc(0, 0, 117, -Math.PI / 2, (progresso * 2 - .5) * Math.PI);
      c.strokeStyle = tom;
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(117 * Math.sin(progresso * 2 * Math.PI), -117 * Math.cos(progresso * 2 * Math.PI), 4, 0, 2 * Math.PI);
      c.fillStyle = '#fff';
      c.fill();
    }
    c.restore();
    canvas.dataset.modelo = espiral ? 'espiral' : 'esfera';
    return true;
  }

  function finalizar(entrar) {
    if (!voo) return;
    const { origem, janela, destino } = voo;
    voo = null;
    cancelAnimationFrame(quadro);
    origem.style.visibility = '';
    janela.close();
    janela.remove();
    tela.remove();
    if (entrar) destino?.();
  }

  function animarCamera(origem, volta, destino) {
    if (voo) return;
    document.querySelector('.fim-voo')?.remove();
    const modelo = modelos.get(origem);
    if (!modelo || gl.isContextLost() || reduzido()) return destino?.();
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
    const d = Math.min(devicePixelRatio, 1.5, 1550 / Math.max(w, h));
    motor.setSize(Math.round(w * d), Math.round(h * d), false);
    const inicio = performance.now();
    const duracao = espiral ? 1370 : 1460;
    // Reserva espaço lateral para os anéis, mesmo no celular em pé.
    const enquadramento = modelo.tipo === 'project'
      ? Math.min(.55, .37 * w / h)
      : Math.min(.65, .66 * w / h);

    function animar(agora) {
      if (!voo) return;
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
        camera.position.z = 4 * Math.exp(-4.03 * suave(t, .16, 1));
        camera.position.x = .035 * suave(t, .60, 1);
        configurarGalaxia(modelo, modelo.tempo, suave(t, .06, .92), Math.min(1.6, h * d * camera.zoom / 282));
      } else {
        camera.position.set(0, 0, MathUtils.lerp(4, 2.23, suave(t, .12, .94)));
        configurarPlaneta(modelo, suave(t, 0, 1));
        janela.style.setProperty('--luz', abertura);
      }
      camera.updateProjectionMatrix();
      janela.style.backgroundColor = 'rgba(5,5,17,' + suave(t, 0, .43) + ')';
      motor.render(buraco ? abismo : espiral ? galaxia : planeta.grupo, camera);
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

  return {
    pintar(canvas, tom, progresso, tempo = 0) {
      const { motivo, cor, astro } = canvas.dataset;
      modelos.set(canvas, { tipo: motivo, id: Number(astro), cor: Number(cor), tinta: corRGB(tom),
        tom, progresso, giro: 0, tempo });
      return desenhar(canvas);
    },
    girar(canvas, giro, tempo) {
      const modelo = modelos.get(canvas);
      if (!modelo || voo) return;
      modelo.giro = giro;
      if (tempo !== undefined) modelo.tempo = tempo;
      desenhar(canvas);
    },
    aproximar(origem, destino) { animarCamera(origem, false, destino); },
    afastar(astro) { animarCamera(astro, true); },
    cancelar() { if (!voo) return false; finalizar(false); return true; },
    concluir() { finalizar(true); },
    dispose() {
      finalizar(false);
      for (const objeto of [galaxia, abismo, planeta.esfera, planeta.anel]) {
        objeto.geometry.dispose();
        objeto.material.dispose();
      }
      motor.dispose();
      motor.forceContextLoss();
    },
  };
}
