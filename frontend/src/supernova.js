import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

// Clarão, onda de choque e casca de gás em expansão. O raio atravessa a casca
// em alguns passos, para os filamentos da frente encobrirem os de trás.
export function criarSupernova() {
  const malha = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    uniforms: { tempo: { value: 0 }, aspecto: { value: 1 }, tinta: { value: new Vector3() }, amostras: { value: 20 } },
    vertexShader: `
      varying vec2 plano;
      uniform float aspecto;
      void main() { plano = position.xy*vec2(max(aspecto,1.),max(1./aspecto,1.)); gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 plano;
      uniform float tempo;
      uniform vec3 tinta;
      uniform int amostras;
      ${ruidoGLSL}
      ${filmeGLSL}
      void main() {
        float t = max(0.,tempo-.17);
        float raio = 1.22*(1.-exp(-3.1*t));
        float r = length(plano);
        vec3 cor = vec3(0.);
        float livre = 1.;
        if (raio > .01 && r < raio*1.25) {
          float meia = sqrt(max(0.,raio*raio*1.5-r*r));
          float dt = 2.*meia/float(amostras);
          vec3 base = paraLinear(tinta);
          float jitter = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          for (int i = 0; i < 24; i++) {
            if (i >= amostras) break;
            vec3 p = vec3(plano, meia-dt*(float(i)+.2+.6*jitter));
            float d = length(p)/raio;
            vec3 q = p/raio;
            float fios = fractal(q*2.3 + 3., 5);
            float veias = 1.-abs(2.*fractal(q*4.4 + 1.5*fios + 5., 5)-1.);
            float casca = exp(-pow((d-.80-.75*(fios-.5))*5.,2.));
            // Filamentos finos e brilhantes sobre um véu quase transparente.
            float gas = casca*(2.2*pow(veias,14.)*smoothstep(.34,.60,fios) + .05*fios);
            float calor = exp(-2.4*t);
            // Hidrogênio por dentro, oxigênio por fora e um pouco da cor do grupo.
            vec3 tom = mix(mix(vec3(1.,.13,.07),base,.22), mix(vec3(.08,.62,.95),base,.25), smoothstep(.66,.96,d));
            tom = mix(tom, vec3(1.,.72,.42), calor*.85);
            float a = 1.-exp(-gas*dt*4./raio);
            cor += livre*tom*a*(.21+.62*calor);
            livre *= 1.-a*.62;
          }
        }
        vec3 rumo = vec3(normalize(plano+1e-4)*1.9,t*1.2);
        float onda = r - raio*(1.30 + .13*(fractal(rumo,3)-.44));
        // A frente de choque é fina e irregular, mais nítida no lado externo.
        float falha = .45 + .9*fractal(rumo*1.6+4., 4);
        cor += vec3(.55,.76,1.)*(exp(-pow(onda*120.,2.))*.22 + exp(-pow(min(onda,0.)*11.,2.))*step(onda,0.)*.045)*falha*exp(-2.2*t)*step(.001,t);
        float clarao = exp(-pow((tempo-.19)/.050,2.));
        float brasa = exp(-3.4*t)*step(.12,tempo);
        cor += mix(vec3(1.,.66,.34),vec3(1.,.95,.88),exp(-r*2.4))*(clarao*(3.*exp(-r*4.2) + .20*exp(-r*1.3)) + brasa*.30*exp(-r*7.));
        // Antes da explosão, a luz converge para o núcleo.
        cor += vec3(1.,.76,.50)*smoothstep(0.,.16,tempo)*(1.-step(.17,tempo))*exp(-r*9.)*1.8;
        cor *= 1.-smoothstep(.80,1.,tempo);
        vec3 tela = filme(cor);
        float a = max(tela.r,max(tela.g,tela.b));
        gl_FragColor = vec4(tela,a);
      }`,
  }));
  malha.frustumCulled = false;
  return malha;
}
