import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

const tela = `
  varying vec2 plano;
  uniform float aspecto;
  void main() { plano = position.xy*vec2(max(aspecto,1.),max(1./aspecto,1.)); gl_Position = vec4(position.xy,0.,1.); }`;

function cobrirTela(uniforms, fragmentShader) {
  const malha = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    uniforms: { tempo: { value: 0 }, aspecto: { value: 1 }, tinta: { value: new Vector3() }, ...uniforms },
    vertexShader: tela, fragmentShader: `
      varying vec2 plano;
      uniform float tempo;
      uniform vec3 tinta;
      ${ruidoGLSL}
      ${filmeGLSL}
      ${fragmentShader}`,
  }));
  malha.frustumCulled = false;
  return malha;
}

// Corpo incandescente e esteira de plasma. O tempo vai de 0, fora da tela, a 1,
// no ponto de impacto. A curva da trajetória é uma parábola sobre o eixo.
export function criarMeteoro() {
  return cobrirTela({ chama: { value: 1 } }, `
      uniform float chama;
      void main() {
        const vec2 eixo = vec2(.838,.545);
        const float comprimento = 2.6;
        float x = dot(plano,eixo)/comprimento;
        float y = dot(plano,vec2(-eixo.y,eixo.x)) - .34*x*(1.-x);
        float cabeca = 1.-tempo;
        float d = (x-cabeca)*comprimento;
        float corpo = mix(.010,.040,tempo*tempo);
        vec3 cor = vec3(0.);
        if (d > -.3) {
          float atras = max(d,0.);
          float largura = corpo*(1.15 + 2.6*pow(atras,.75));
          float lado = y/largura;
          // A chama corre para trás mais depressa do que o corpo avança.
          float turbo = fractal(vec3(atras*7. - tempo*26., lado*1.4, tempo*5.), 5);
          float fios = fractal(vec3(atras*2.2 - tempo*15., lado*4.2, 7.), 4);
          float perfil = exp(-lado*lado*(1.5+2.2*turbo)) * smoothstep(-.02,.012,d);
          float calor = exp(-atras*2.0) * (.50+1.1*turbo);
          vec3 fogo = mix(vec3(.85,.10,.02), vec3(1.,.50,.12), smoothstep(.10,.48,calor));
          fogo = mix(fogo, vec3(1.,.93,.78), smoothstep(.42,.95,calor));
          cor += fogo * perfil * calor * (1.9+1.6*fios);
          cor += mix(vec3(.24,.10,.07),paraLinear(tinta)*.5,.4) * perfil * exp(-atras*.85) * .30 * fios;
          // Fagulhas arrancadas do corpo. Cada célula tem no máximo uma.
          vec2 g = vec2(atras*15. - tempo*9., y*42.);
          vec2 c = floor(g);
          vec3 s = hash3(vec3(c,3.));
          vec2 f = (fract(g)-.2-.6*s.xy)*vec2(.55,1.);
          float cone = exp(-pow(y/(.035+.17*atras),2.));
          cor += vec3(1.,.62,.24) * step(.66,s.z) * exp(-dot(f,f)*85.) * cone * exp(-atras*1.5) * 5. * step(0.,d);
        }
        float r = length(vec2(d,y));
        cor += vec3(1.,.90,.72) * exp(-pow(r/corpo,2.)*1.4) * 7.;
        cor += vec3(1.,.52,.20) * (.42*exp(-r*13.) + .075*exp(-r*3.4));
        cor *= chama * smoothstep(0.,.05,tempo);
        vec3 saida = filme(cor);
        gl_FragColor = vec4(saida, max(saida.r,max(saida.g,saida.b)));
      }`);
}

// Atalho entre duas galáxias: um túnel visto por dentro. As paredes guardam a
// luz de cada lado, e a cor do destino chega pelo fundo.
export function criarTunel() {
  return cobrirTela({ destino: { value: new Vector3() } }, `
      uniform vec3 destino;
      void main() {
        float t = tempo;
        vec2 p = plano - .16*vec2(sin(t*4.4),cos(t*3.6)-1.)*smoothstep(0.,.35,t)*(1.-smoothstep(.72,1.,t));
        float r = length(p) + 1e-4;
        float giro = atan(p.y,p.x) + .9*t + .32/r*.18;
        float fundo = .34/r;
        float corre = fundo + t*7.5;
        vec2 q = vec2(cos(giro),sin(giro));
        float gas = fractal(vec3(q*2.3, corre*.75), 5);
        float veios = pow(1.-abs(2.*fractal(vec3(q*4.1, corre*.42)+2.*gas, 5)-1.), 7.);
        float riscos = pow(ruido(vec3(q*34., corre*.55)), 9.)*8.;
        vec3 a = paraLinear(tinta), b = paraLinear(destino);
        vec3 cor = mix(a, b, smoothstep(.15,.85,t + .10*fundo - .10));
        vec3 parede = cor*(.012+.42*pow(gas,3.)) + mix(cor,vec3(.75,.88,1.),.35)*veios*.20 + vec3(.80,.90,1.)*riscos*.16;
        parede *= smoothstep(.015,.40,r) * (1.-.70*smoothstep(.7,1.7,r));
        // Aberturas nas duas pontas: a da saída cresce até tomar o quadro.
        float boca = .045 + 1.9*pow(smoothstep(.52,1.,t),3.);
        vec3 saida = mix(b,vec3(1.),.30)*exp(-pow(r/boca,2.))*.55;
        saida += mix(b,vec3(.7,.85,1.),.5)*.55*exp(-pow((r-boca)/(.018+.12*boca),2.));
        // O quadro escurece antes de abrir a outra galáxia, sem clarão no rosto.
        cor = (parede + saida) * smoothstep(0.,.10,t) * (1.-smoothstep(.80,.99,t));
        vec3 luz = filme(cor*1.25);
        gl_FragColor = vec4(luz + grao(gl_FragCoord.xy), 1.);
      }`);
}
