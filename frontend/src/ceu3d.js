import { compilaEmParalelo, desenhoPorSoftware, partida, qualidadeFixa } from './aparelho.js';
import { ritmo } from './ritmo.js';
import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry,
  Points, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { criarEstrela } from './estrela.js';
import { criarFotos } from './fotos.js';
import { filmeGLSL, ruidoGLSL } from './luz.js';
import { criarPlaneta } from './planeta.js';

const telaCheia = 'varying vec2 uvTela; void main() { uvTela = uv; gl_Position = vec4(position.xy,0.,1.); }';

// O gás é calculado em baixa resolução e poucas vezes por segundo. Ele muda
// devagar e não tem detalhe fino, por isso a ampliação não aparece.
function criarNevoa() {
  return new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      razao: { value: new Vector2(1, 1) }, tempo: { value: 0 }, semente: { value: 0 },
      corA: { value: new Vector3() }, corB: { value: new Vector3() },
    },
    vertexShader: telaCheia,
    fragmentShader: `
      varying vec2 uvTela;
      uniform vec2 razao;
      uniform float tempo, semente;
      uniform vec3 corA, corB;
      ${ruidoGLSL}
      void main() {
        vec2 p = (uvTela-.5)*razao*2.1;
        vec3 q = vec3(p, tempo*.010 + semente*3.7);
        float dobra = fractal(q*.85 + 2., 4);
        vec3 s = q + vec3(1.7*dobra, -1.3*dobra, .4*dobra);
        float gas = fractal(s*1.25 + 4., 6);
        float poeira = fractal(s*1.9 + vec3(11.,7.,2.), 6);
        // As nuvens ocupam as margens e deixam o meio mais limpo para o texto.
        float margem = smoothstep(.10,.95,length(p*vec2(.72,1.)));
        float corpo = smoothstep(.42,.78,gas) * mix(.28,1.,margem);
        float nucleo = smoothstep(.58,.82,gas) * margem;
        vec3 cor = mix(corA, corB, smoothstep(.36,.60,fractal(q*.62 + 19., 3)));
        vec3 luz = cor*(.34*corpo + .55*corpo*corpo) + mix(cor,vec3(1.,.82,.74),.45)*nucleo*nucleo*.7;
        float sombra = smoothstep(.47,.70,poeira) * .84;
        gl_FragColor = vec4(sqrt(luz * (1.-.80*sombra)), sombra);
      }`,
  }));
}

function criarQuadro(fotos, nevoa) {
  return new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      ofiuco: { value: fotos.ofiuco }, m74: { value: fotos.m74 }, temFoto: fotos.pronta, nevoa: { value: nevoa },
      tela: { value: new Vector2(1, 1) }, ponteiro: { value: new Vector2() }, tempo: { value: 0 },
      lente: { value: new Vector3() }, foco: { value: new Vector3(.56, .55, 1.12) }, exposicao: { value: .5 },
      espiral: { value: new Vector4() }, giro: { value: new Vector3() }, base: { value: 1 },
    },
    vertexShader: telaCheia,
    fragmentShader: `
      varying vec2 uvTela;
      uniform sampler2D ofiuco, m74, nevoa;
      uniform float temFoto, tempo, exposicao, base;
      uniform vec2 tela, ponteiro;
      uniform vec3 lente, foco, giro;
      uniform vec4 espiral;
      ${ruidoGLSL}
      ${filmeGLSL}
      vec3 galaxia(vec2 px) {
        vec2 q = (px - espiral.xy) / espiral.z;
        float s = sin(giro.x), c = cos(giro.x);
        q = vec2(c*q.x + s*q.y, (c*q.y - s*q.x)/giro.y);
        float r = length(q);
        if (r > 1. || temFoto < .5) return vec3(0.);
        s = sin(giro.z); c = cos(giro.z);
        q = vec2(c*q.x + s*q.y, c*q.y - s*q.x);
        vec3 cor = paraLinear(texture2D(m74, vec2(.439,.347) + vec2(q.x*.905,q.y)*.60).rgb);
        cor = max(cor - vec3(.012,.015,.020), 0.);
        cor *= mix(vec3(1.), vec3(.82,1.,1.32), smoothstep(.1,.6,r));
        float ralo = r + .22*(ruido(vec3(q*4.,3.))-.5);
        return cor * espiral.w * (1.-smoothstep(.34,.96,ralo)) * mix(1.4,3.4,smoothstep(.05,.6,r));
      }
      void main() {
        vec2 px = uvTela*tela;
        // Cada ponto do fundo é buscado onde a luz estava antes do desvio.
        if (lente.z > 0.) {
          vec2 d = px - lente.xy;
          float l = max(length(d),1.);
          float anel = lente.z*2.3;
          px -= d/l * (anel*anel/max(l,anel*.42)) * (1.-smoothstep(anel,5.*anel,l));
        }
        vec2 uv = px/tela;
        float forma = (tela.x/tela.y) / 1.3333;
        vec2 cobrir = forma > 1. ? vec2(1.,1./forma) : vec2(forma,1.);
        vec2 q = uv - .5;
        vec2 onda = vec2(ruido(vec3(uv*3.1,tempo*.05)), ruido(vec3(uv*3.1+9.,tempo*.05))) - .5;
        vec2 f = foco.xy + q*cobrir/foco.z + ponteiro*vec2(-.006,.005)
          + vec2(sin(tempo*.031),cos(tempo*.026))*.010 + onda*.011;
        vec3 foto = temFoto > .5 ? paraLinear(texture2D(ofiuco,f).rgb) : vec3(.010,.012,.022);
        vec4 gas = texture2D(nevoa, clamp(uv + ponteiro*vec2(-.016,.013),.002,.998));
        vec3 cor = foto * exposicao * (1.-.72*gas.a) + gas.rgb*gas.rgb;
        cor += galaxia(px + ponteiro*vec2(-26.,20.)) * (1.-.6*gas.a);
        vec2 v = (uvTela-.5)*vec2(1.05,1.15);
        cor *= 1. - .62*smoothstep(.12,.85,dot(v,v)*2.2);
        // Escurece a área dos comandos para preservar a leitura.
        cor *= mix(1., mix(.20,1.,smoothstep(.02,.32,uvTela.y)), base);
        gl_FragColor = vec4(filme(cor) + grao(gl_FragCoord.xy)*1.6, 1.);
      }`,
  }));
}

function criarEstrelas(sorte, total) {
  const posicoes = [], sementes = [];
  for (let i = 0; i < total; i++) {
    const distancia = 1.4 + sorte() * 6;
    posicoes.push((sorte() - .5) * 1.4 * distancia, (sorte() - .5) * 1.4 * distancia, -distancia);
    sementes.push(sorte(), sorte(), sorte());
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('semente', new Float32BufferAttribute(sementes, 3));
  const estrelas = new Points(geometria, new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: {
      tela: { value: new Vector2(1, 1) }, lente: { value: new Vector3() }, tempo: { value: 0 }, escala: { value: 1 },
      largura: { value: 1 },
    },
    vertexShader: `
      attribute vec3 semente;
      uniform vec2 tela;
      uniform vec3 lente;
      uniform float tempo, escala, largura;
      varying vec3 cor;
      varying float brilho, pontas;
      void main() {
        vec4 p = modelViewMatrix * vec4(position.x*largura, position.yz, 1.);
        // A maioria é fraca. Poucas dominam o campo, como num céu fotografado.
        float magnitude = pow(semente.z, 14.);
        float cintila = 1. - .16*(.5+.5*sin(tempo*(.7+semente.y*1.6)+semente.x*6.28));
        brilho = cintila * (.20 + .34*semente.x + .80*magnitude) * smoothstep(-.15,-.8,p.z);
        // Sequência de temperaturas, de estrelas azuis a anãs alaranjadas.
        float k = semente.y;
        cor = k < .32 ? mix(vec3(.60,.74,1.),vec3(.86,.92,1.),k/.32)
          : k < .72 ? mix(vec3(.92,.95,1.),vec3(1.,.93,.80),(k-.32)/.40) : mix(vec3(1.,.86,.66),vec3(1.,.66,.42),(k-.72)/.28);
        pontas = smoothstep(.10,.55,magnitude);
        gl_PointSize = escala * (1.9 + 1.5*semente.x + 60.*magnitude/sqrt(abs(p.z)));
        gl_Position = projectionMatrix * p;
        if (lente.z > 0.) {
          vec2 delta = (.5 + .5*gl_Position.xy/gl_Position.w)*tela - lente.xy;
          float d = max(length(delta), .1);
          float raio = lente.z*2.3;
          float arco = .5*(sqrt(d*d + 4.*raio*raio) - d);
          float peso = 1. - smoothstep(raio, 5.*raio, d);
          gl_Position.xy += 2.*gl_Position.w*delta/d*arco*peso/tela;
          brilho *= 1. + peso;
        }
      }`,
    fragmentShader: `
      varying vec3 cor;
      varying float brilho, pontas;
      void main() {
        vec2 p = abs(gl_PointCoord-.5)*2.;
        float r = length(p);
        float disco = exp(-r*r*mix(5.,150.,pontas));
        float halo = pontas*(.10*exp(-r*r*16.) + .020*max(0.,1.-r));
        // Pontas finas de difração, só nas estrelas mais fortes.
        float cruz = pontas*.55*(exp(-p.x*95.)*exp(-p.y*5.2) + exp(-p.y*95.)*exp(-p.x*5.2))*max(0.,1.-r);
        gl_FragColor = vec4(mix(cor,vec3(1.),disco*.55), min(1.,brilho*(disco+halo+cruz)));
      }`,
  }));
  estrelas.frustumCulled = false;
  return estrelas;
}

// Núcleo, cauda de poeira curva e cauda de íons reta, como nos cometas reais.
function criarCometa() {
  const cometa = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      tela: { value: new Vector2(1, 1) }, ponto: { value: new Vector2() }, angulo: { value: 0 },
      tamanho: { value: 300 }, tempo: { value: 0 }, forca: { value: 1 },
    },
    vertexShader: `
      uniform vec2 tela, ponto;
      uniform float angulo, tamanho;
      varying vec2 q;
      void main() {
        q = vec2(uv.x*1.12-.06, (uv.y-.5)*.56);
        vec2 p = mat2(cos(angulo),sin(angulo),-sin(angulo),cos(angulo)) * q * tamanho;
        gl_Position = vec4((ponto+p)/tela*2.-1.,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 q;
      uniform float tempo, forca;
      ${ruidoGLSL}
      void main() {
        float x = max(q.x,0.);
        float fios = fractal(vec3(x*7.-tempo*.55, q.y*60./(1.+7.*x), 2.), 4);
        float curva = q.y - .17*x*x;
        float larguraPo = .006 + .115*x;
        float po = exp(-curva*curva/(larguraPo*larguraPo)) * exp(-x*3.0) * (.55+.75*fios);
        float larguraIon = .004 + .022*x;
        float ion = exp(-q.y*q.y/(larguraIon*larguraIon)) * exp(-x*2.1) * (.35+1.2*fios*fios*2.);
        float r = length(q);
        float coma = exp(-r*r*5200.)*1.7 + .42*exp(-r*42.);
        float inicio = smoothstep(-.012,.012,q.x);
        vec3 cor = vec3(1.,.86,.66)*po*.46*inicio + vec3(.42,.70,1.)*ion*.50*inicio + vec3(.86,1.,.95)*coma;
        cor *= smoothstep(1.06,.7,q.x) * smoothstep(.28,.20,abs(q.y));
        gl_FragColor = vec4(cor, forca);
      }`,
  }));
  cometa.frustumCulled = false;
  return cometa;
}

function criarFundo(renderer, sorte, fotos, total = 2600) {
  const alvo = new WebGLRenderTarget(320, 200, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const nevoa = criarNevoa(), quadro = criarQuadro(fotos, alvo.texture);
  const estrelas = criarEstrelas(sorte, total), cometa = criarCometa();
  const camera = new PerspectiveCamera(60, 1, .1, 12);
  let ultimaNevoa = -1, cenaAtual, leve = false;
  const tela = quadro.material.uniforms.tela.value;
  return {
    ajustar(w, h, d, economico) {
      leve = economico;
      tela.set(w, h);
      estrelas.material.uniforms.tela.value.copy(tela);
      cometa.material.uniforms.tela.value.copy(tela);
      estrelas.material.uniforms.escala.value = d;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      estrelas.material.uniforms.largura.value = Math.max(1, camera.aspect);
      estrelas.geometry.setDrawRange(0, leve ? 900 : total);
      const altura = leve ? 150 : 230;
      alvo.setSize(Math.round(altura * Math.min(2.2, Math.max(.5, w / h))), altura);
      nevoa.material.uniforms.razao.value.set(w / h, 1);
      ultimaNevoa = -1;
    },
    // A cena define o enquadramento da fotografia e a cor do gás.
    desenhar({ tempo = 0, curso = tempo, ponteiro, lente, cena, chegada = 1, tom }) {
      const n = nevoa.material.uniforms, q = quadro.material.uniforms, e = estrelas.material.uniforms;
      const chave = cena + tom;
      if (chave !== cenaAtual) {
        cenaAtual = chave;
        ultimaNevoa = -1;
        const sistema = cena === 'sistema';
        if (sistema) {
          const c = new Color(tom);
          n.corA.value.set(c.r, c.g, c.b).multiplyScalar(.20);
          n.corB.value.set(.05, .10, .20);
          n.semente.value = c.r * 3 + c.b * 7;
          q.foco.value.set(.30 + .34 * c.g, .30 + .40 * c.b, 1.6);
        } else {
          n.corA.value.set(.24, .075, .125);
          n.corB.value.set(.035, .115, .23);
          n.semente.value = cena === 'capa' ? 5.2 : 1.4;
          if (cena === 'capa') q.foco.value.set(.60, .66, 1.25);
          else q.foco.value.set(.545, .55, 1.10);
        }
        q.exposicao.value = sistema ? .30 : cena === 'capa' ? .42 : .60;
        q.base.value = sistema ? .35 : cena === 'capa' ? 0 : 1;
      }
      if (ultimaNevoa < 0 || Math.abs(tempo - ultimaNevoa) > (leve ? .5 : .12)) {
        ultimaNevoa = tempo;
        n.tempo.value = tempo;
        renderer.setRenderTarget(alvo);
        renderer.render(nevoa, camera);
        renderer.setRenderTarget(null);
      }
      const { x: w, y: h } = tela;
      const movel = w < 671;
      q.tempo.value = tempo;
      q.ponteiro.value.set(ponteiro.x, ponteiro.y);
      if (lente) q.lente.value.set(lente.x, h - lente.y, lente.r);
      else q.lente.value.set(0, 0, 0);
      e.lente.value.copy(q.lente.value);
      e.tempo.value = tempo;
      if (cena === 'vazio') {
        q.espiral.value.set(w * (movel ? .52 : .73), h * (movel ? .70 : .60), Math.min(w * (movel ? .80 : .52), h * .92), .62);
        q.giro.value.set(-.27, .74, tempo * .012 + .4);
      } else if (cena === 'home') {
        // Uma galáxia vizinha, bem ao longe, dá escala ao universo.
        q.espiral.value.set(w * .115, h * .83, Math.min(w * .15, 150), .42);
        q.giro.value.set(.64, .38, -.012 * tempo);
      } else q.espiral.value.set(0, 0, 1, 0);
      const entrada = (1 - chegada) ** 3;
      camera.position.set(ponteiro.x * .13, -ponteiro.y * .10,
        Math.sin(tempo * .1) * .05 - (ponteiro.pressao ?? 0) * .14 + entrada * 2.4);
      const limpo = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(quadro, camera);
      renderer.render(estrelas, camera);
      const ciclo = curso / 31, fase = (ciclo % 1) * 31 / 11;
      if (curso && fase < 1 && !leve && cena !== 'capa') {
        const vez = Math.floor(ciclo), sentido = vez % 2 ? -1 : 1;
        const c = cometa.material.uniforms;
        const dx = sentido * w * 1.5, dy = -h * [.30, -.26, .22, .34][vez % 4];
        c.ponto.value.set(w * .5 - dx * (.55 - fase * 1.1), h * [.86, .30, .66, .90][vez % 4] + dy * fase);
        c.angulo.value = Math.atan2(-dy, -dx);
        c.tamanho.value = Math.min(620, w * .55);
        c.tempo.value = tempo;
        c.forca.value = Math.sin(Math.PI * fase) ** .5 * .9;
        renderer.render(cometa, camera);
      }
      renderer.autoClear = limpo;
    },
    dispose() {
      alvo.dispose();
      for (const o of [nevoa, quadro, estrelas, cometa]) { o.geometry.dispose(); o.material.dispose(); }
    },
  };
}

function criarTela(depois, classe) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: classe === 'capa-3d', powerPreference: 'high-performance' });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl });
  canvas.className = classe;
  canvas.setAttribute('aria-hidden', 'true');
  depois.after(canvas);
  return { canvas, gl, renderer, encerrar() {
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  } };
}

export function criarCeu3D(fundo, sorte, aoCarregar) {
  const base = criarTela(fundo, 'estrelas-3d');
  if (!base) return null;
  ritmo.iniciar(partida(base.gl));
  const fotos = criarFotos(aoCarregar);
  const ceu = criarFundo(base.renderer, sorte, fotos);
  return {
    ajustar(w, h, d, leve) {
      base.renderer.setSize(Math.round(w * d), Math.round(h * d), false);
      ceu.ajustar(w, h, d, leve);
    },
    desenhar(dados) {
      const perdido = base.gl.isContextLost();
      base.canvas.hidden = perdido;
      if (perdido) return false;
      ceu.desenhar(dados);
      return true;
    },
    remover() { fotos.descartar(); ceu.dispose(); base.encerrar(); },
  };
}

// Tela de entrada: nascer do sol visto da órbita de um mundo.
export function criarCapa(ancora, sorte, reduzido) {
  const base = criarTela(ancora, 'capa-3d');
  if (!base) return null;
  const { canvas, gl, renderer } = base;
  renderer.autoClear = false;
  const fotos = criarFotos(() => desenhar(ultimo));
  const ceu = criarFundo(renderer, sorte, fotos, 1500);
  const planeta = criarPlaneta();
  const estrela = criarEstrela();
  const camera = new PerspectiveCamera(30, 1, .1, 40);
  const u = planeta.uniforms;
  const ponteiro = { x: 0, y: 0 };
  let alvoX = 0, alvoY = 0, quadro, ultimo = 0, inicio, anterior, lentos = 0;
  // Resolução e detalhe do relevo. No último nível, a paisagem vira uma imagem
  // parada, porque digitar o PIN importa mais do que o amanhecer.
  const niveis = [[1, 7], [.7, 5], [.5, 4]];
  let nivel = !qualidadeFixa() && desenhoPorSoftware(gl) ? 2 : 0;
  const azul = new Vector3(.36, .56, .92);
  planeta.configurar({ gasoso: false, clima: [.47, .22, .30, 0, 1, .34], semente: 58.8, cores: [0, 0], heranca: 0, anel: false },
    { luzes: 1.25, frio: 0, aurora: 0, progresso: 0 }, [azul, azul]);
  planeta.luas.forEach((l, i) => { l.visible = !i; });
  u.trama.value = 4.4;
  u.corSol.value.set(1, .90, .76);

  function ajustar() {
    const w = innerWidth, h = innerHeight;
    const d = Math.min(devicePixelRatio, w < 671 ? 1.5 : 1.35) * niveis[nivel][0];
    u.oitavas.value = niveis[nivel][1];
    renderer.setSize(Math.round(w * d), Math.round(h * d), false);
    ceu.ajustar(w, h, d, w < 671);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    desenhar(ultimo);
  }
  function desenhar(tempo) {
    if (gl.isContextLost()) return;
    ultimo = tempo;
    const estreito = camera.aspect < 1;
    renderer.clear();
    ceu.desenhar({ tempo, ponteiro, cena: 'capa' });
    const meia = 6 * Math.tan(Math.PI / 12), largura = meia * camera.aspect;
    camera.position.set(ponteiro.x * .05, -ponteiro.y * .04, 6);
    const raio = estreito ? 1.55 : 1.62;
    const x = estreito ? -largura * .1 : -largura * .44, y = -meia - raio * (estreito ? .52 : .30);
    const ang = estreito ? 1.02 : 1.08;
    const sx = x + raio * 1.035 * Math.cos(ang), sy = y + raio * 1.035 * Math.sin(ang);
    const s = estrela.material.uniforms;
    s.tempo.value = tempo;
    s.aspecto.value = camera.aspect;
    s.raio.value = .026;
    s.limite.value = 1.1;
    s.forca.value = 3.2;
    s.centro.value.set(sx / meia, sy / meia);
    renderer.render(estrela, camera);
    renderer.clearDepth();
    const { grupo, esfera, vapor, luas: [lua] } = planeta;
    grupo.position.set(x, y, 0);
    grupo.scale.setScalar(raio);
    // O eixo fica deitado. Em pé, a câmera só veria a calota polar.
    esfera.rotation.set(0, tempo * .012 + 2.7, 1.28, 'ZYX');
    vapor.rotation.set(0, tempo * .012 + 2.7 + tempo * .004, 1.28, 'ZYX');
    u.vento.value = tempo * .004;
    u.tempo.value = tempo;
    // O sol está atrás do horizonte. Sobram um fio de luz e as cidades acesas.
    u.sol.value.set(Math.cos(ang), Math.sin(ang), -1.45).normalize();
    lua.scale.setScalar(.055);
    lua.position.set(estreito ? .62 : -.62, estreito ? 1.72 : 1.42, .1);
    lua.rotation.y = 1 + tempo * .01;
    renderer.render(grupo, camera);
  }
  function animar(agora) {
    inicio ??= agora;
    if (nivel === 2) return;
    quadro = requestAnimationFrame(animar);
    const intervalo = agora - (anterior ?? agora);
    anterior = agora;
    if (document.hidden || agora - inicio - ultimo * 1000 < 30) return;
    // Uma pausa longa é a aba que voltou ou a compilação inicial, não lentidão.
    if (!qualidadeFixa() && intervalo < 900) lentos = intervalo > 48 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 5) { lentos = 0; nivel++; return ajustar(); }
    ponteiro.x += (alvoX - ponteiro.x) * .06;
    ponteiro.y += (alvoY - ponteiro.y) * .06;
    desenhar((agora - inicio) / 1000);
  }
  const mover = e => { alvoX = e.clientX / innerWidth * 2 - 1; alvoY = e.clientY / innerHeight * 2 - 1; };
  addEventListener('resize', ajustar);
  ajustar();
  if (!reduzido()) {
    addEventListener('pointermove', mover, { passive: true });
    quadro = requestAnimationFrame(animar);
  }
  canvas.dataset.pronta = '';
  return {
    paralelo: compilaEmParalelo(gl),
    remover() {
      cancelAnimationFrame(quadro);
      removeEventListener('resize', ajustar);
      removeEventListener('pointermove', mover);
      fotos.descartar();
      ceu.dispose();
      for (const o of [estrela, ...planeta.grupo.children]) { o.geometry.dispose(); o.material.dispose(); }
      base.encerrar();
    },
  };
}
