import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector3,
} from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

// A fotografia de M74 fornece braços, poeira e berçários de estrelas reais.
// Cada galáxia gira, espelha e reenrola essa imagem em espiral logarítmica.
const fotoGLSL = `
  uniform sampler2D foto;
  uniform float temFoto, torcao, sentido, fase, maturidade;
  vec3 amostrar(vec2 q, float nitidez) {
    float r = length(q);
    float a = atan(q.y,q.x)*sentido + fase + torcao*log(max(r,.03));
    if (temFoto < .5) {
      float braco = .5 + .5*cos(2.*atan(q.y,q.x) - 5.7*log1p2(r*1.55));
      return vec3(.62,.66,.74) * (.06 + .5*braco*braco) * exp(-1.6*r) + vec3(1.,.8,.55)*exp(-r*14.);
    }
    vec2 uv = vec2(.439,.347) + vec2(cos(a)*.905,sin(a)) * r * .44;
    vec3 c = pow(textureLod(foto, uv, nitidez).rgb, vec3(2.2));
    return max(c - vec3(.010,.013,.018), 0.);
  }
`.replace('log1p2(r*1.55)', 'log(1.+r*1.55)');

export function criarGalaxia(sorte, fotos) {
  const grupo = new Group();
  const uniforms = {
    foto: { value: fotos.m74 }, temFoto: fotos.pronta, tinta: { value: new Vector3() }, escala: { value: 1 },
    viagem: { value: 0 }, torcao: { value: 0 }, sentido: { value: 1 }, fase: { value: 0 }, maturidade: { value: .5 },
  };
  const disco = (z, camada) => {
    const malha = new Mesh(new PlaneGeometry(2.36, 2.36), new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, premultipliedAlpha: true,
      uniforms: { ...uniforms, camada: { value: camada } },
      vertexShader: `
        varying vec2 q;
        varying float distancia;
        void main() {
          q = position.xy;
          vec4 p = modelViewMatrix * vec4(position,1.);
          distancia = -p.z;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 q;
        varying float distancia;
        uniform vec3 tinta;
        uniform float viagem, camada;
        ${fotoGLSL}
        ${ruidoGLSL}
        ${filmeGLSL}
        void main() {
          float r = length(q);
          float borda = r + .16*(fractal(vec3(q*3.1,fase),4)-.5);
          float disco = 1. - smoothstep(.42,1.06,borda);
          disco *= disco;
          if (disco <= 0.) discard;
          float nitidez = max(0., log2(max(length(dFdx(q)),length(dFdy(q)))*394.));
          vec3 c = amostrar(q, nitidez);
          float lum = dot(c, vec3(.3,.5,.2));
          float rosa = clamp((c.r - max(c.g,c.b))*7., 0., 1.);
          vec3 base = pow(tinta, vec3(2.2));
          // A cor do grupo tinge os braços. O bojo e os berçários conservam a cor da foto.
          vec3 bracos = mix(c, lum * mix(base,vec3(1.),.10) * 2.1, .58*smoothstep(.05,.34,r));
          vec3 cor = mix(bracos, c*vec3(1.75,.62,.76), rosa*(.35+.5*maturidade));
          // Mais contraste entre a poeira e os braços, com a queda de luz do disco.
          cor *= pow(clamp(lum*7.,.02,2.2), .62);
          cor *= mix(3.1,5.6,smoothstep(.10,.55,r)) * exp(-1.15*r) * mix(.72,1.18,maturidade);
          float bojo = exp(-r*r*190.)*2.4 + exp(-r*13.)*.62;
          cor += vec3(1.,.80,.56) * bojo * (camada < .5 ? mix(.7,1.1,maturidade) : 0.);
          if (camada > .5) cor *= smoothstep(.06,.26,lum) * .55;
          // De perto, os pixels da foto cedem lugar às estrelas em 3D.
          float perto = smoothstep(.30,1.5,distancia);
          float forma = disco * perto;
          // A exposição da câmera cai na aproximação, como a de uma pupila.
          vec3 tela = filme(cor * forma * mix(1., mix(.05,1.,smoothstep(.6,3.9,distancia)), min(1.,viagem*4.)));
          float luz = max(tela.r,max(tela.g,tela.b));
          float poeira = camada > .5 ? 0. : .50 * forma * (1.-smoothstep(.0,.5,r)) ;
          float alpha = clamp(max(luz, poeira), 0., 1.);
          gl_FragColor = vec4(min(tela,alpha), alpha);
        }`,
    }));
    malha.position.z = z;
    malha.frustumCulled = false;
    return malha;
  };

  const posicoes = [], atributos = [];
  for (let i = 0; i < 26000; i++) {
    const nuvem = i % 9 === 0;
    const nucleo = sorte() < .10;
    const r = nucleo ? sorte() ** .9 * .20 : .05 + .97 * sorte() ** .72;
    const desvio = () => sorte() + sorte() + sorte() - 1.5;
    const angulo = sorte() * Math.PI * 2;
    const z = desvio() * (nucleo ? .17 * (1 - r * 3) : .022 + .035 * (1 - r));
    posicoes.push(Math.cos(angulo) * r, Math.sin(angulo) * r, z);
    atributos.push(r, sorte(), nuvem ? -1 : sorte() ** 9);
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('dados', new Float32BufferAttribute(atributos, 3));
  const pontos = new Points(geometria, new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, uniforms,
    vertexShader: `
      attribute vec3 dados;
      uniform vec3 tinta;
      uniform float escala, viagem;
      varying vec3 cor;
      varying float intensidade, gas;
      ${fotoGLSL}
      void main() {
        vec4 p = modelViewMatrix * vec4(position,1.);
        float r = dados.x;
        gas = step(dados.z,0.);
        float distancia = max(.02,-p.z);
        vec3 c = amostrar(position.xy, gas > .5 ? 5. : 2.);
        float lum = dot(c,vec3(.3,.5,.2));
        float tamanho = gas > .5 ? 30. + 44.*dados.y : 1.0 + 4.6*dados.z;
        // Na viagem as estrelas se afastam umas das outras, mas continuam pontos.
        gl_PointSize = clamp(tamanho * escala * pow(4./distancia, gas > .5 ? .62 : mix(.62,.12,viagem)), 1., gas > .5 ? 210. : 26.);
        gl_Position = projectionMatrix * p;
        // Estrelas quentes acompanham os braços claros. As demais ficam mais amarelas.
        vec3 base = pow(tinta,vec3(2.2));
        vec3 astro = mix(vec3(1.,.72,.46), mix(vec3(.62,.76,1.),base,.45), smoothstep(.10,.42,r + .4*(dados.y-.5)));
        cor = gas > .5 ? mix(c/(lum+.02)*.5, base, .5) : mix(astro, vec3(1.), .45*dados.z);
        float braco = smoothstep(.010,.15,lum);
        float presenca = step(dados.y, .40 + .60*maturidade);
        intensidade = (gas > .5 ? .030 : .20 + .70*dados.z) * (.10+braco) * presenca;
        intensidade *= 1. - smoothstep(.70,1.02,r);
        // Durante a viagem, o gás próximo ocupa a tela inteira e precisa ficar ralo.
        intensidade *= smoothstep(.02,.16,distancia) * (gas > .5 ? mix(1.,.10+.25*smoothstep(.6,3.,distancia),viagem) : mix(1.,1.35,viagem));
      }`,
    fragmentShader: `
      varying vec3 cor;
      varying float intensidade, gas;
      void main() {
        vec2 uv = gl_PointCoord*2.-1.;
        float d = dot(uv,uv);
        float luz = gas > .5 ? exp(-d*3.6)-.027 : exp(-d*9.) + .13*max(0.,exp(-d*2.4)-.09);
        gl_FragColor = vec4(cor, max(0.,intensidade*luz));
      }`,
  }));
  pontos.frustumCulled = false;
  grupo.add(disco(0, 0), disco(.034, 1), pontos);
  return { grupo, uniforms };
}
