import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

// Fotosfera com granulação, manchas e escurecimento do limbo. A coroa e as
// proeminências ocupam o espaço em volta, até a margem da imagem.
export function criarEstrela() {
  const malha = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    uniforms: {
      tempo: { value: 0 }, raio: { value: .25 }, forca: { value: 1 }, limite: { value: 1 },
      aspecto: { value: 1 }, centro: { value: new Vector2() }, corSol: { value: new Vector3(1, .82, .6) },
    },
    vertexShader: `
      varying vec2 plano;
      uniform float aspecto;
      void main() { plano = position.xy * vec2(aspecto,1.); gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 plano;
      uniform float tempo, raio, forca, limite;
      uniform vec2 centro;
      uniform vec3 corSol;
      ${ruidoGLSL}
      ${filmeGLSL}
      void main() {
        vec2 p = (plano - centro) / raio;
        float r = length(p);
        vec3 calor = pow(corSol, vec3(1.35));
        vec3 cor = vec3(0.);
        float cobre = 0.;
        float px = fwidth(r);
        if (r < 1.02) {
          float z = sqrt(max(0.,1.-r*r));
          float a = tempo*.045;
          vec3 n = vec3(cos(a)*p.x + sin(a)*z, p.y, cos(a)*z - sin(a)*p.x);
          float fluxo = fractal(n*3.1 + vec3(0.,tempo*.03,0.), 4);
          float celulas = fractal(n*15. + 2.4*fluxo + vec3(tempo*.10), 4);
          float grao2 = 1. - abs(2.*ruido(n*34. + 3.*celulas + tempo*.16) - 1.);
          float mancha = smoothstep(.315,.265,fractal(n*4.2 + 9.,5)) * smoothstep(.62,.30,abs(n.y));
          float limbo = 1. - .74*(1.-z) - .10*(1.-z)*(1.-z);
          float brilho = limbo * (.30 + 1.10*celulas + .34*(grao2-.5)) * (1.-.62*mancha);
          float faculas = smoothstep(.56,.76,fluxo) * (1.-z);
          // Do centro branco ao limbo alaranjado, como em fotografias filtradas.
          cor = mix(pow(corSol,vec3(4.6)), mix(corSol,vec3(1.),.20), smoothstep(.12,1.05,brilho)) * (.16 + 2.15*brilho*brilho + 1.1*faculas);
          cobre = 1. - smoothstep(1.-px,1.+px,r);
          cor *= cobre;
        }
        float d = max(r-1.,0.);
        vec2 dir = p / max(r,.001);
        // Os fios se curvam com a distância. Retos, pareceriam um borrão de zoom.
        float torce = .22*d + .5*(ruido(vec3(p*.9,tempo*.03))-.5)*d;
        vec2 dobra = mat2(cos(torce),sin(torce),-sin(torce),cos(torce))*dir;
        float fios = fractal(vec3(dobra*5.2, r*1.1 - tempo*.035), 5);
        float leques = fractal(vec3(dobra*1.5, tempo*.014 + 4.), 3);
        float coroa = .40*exp(-d*4.2) + .30*exp(-d*1.7)*smoothstep(.28,.74,leques) + .20*pow(fios,2.4)*exp(-d*1.6);
        coroa += .55*exp(-d*20.);
        // Arcos de plasma junto ao limbo.
        float arco = fractal(vec3(dir*6.5, d*5.5 - tempo*.05), 4);
        float jato = smoothstep(.60,.74,arco + .10*(leques-.5)) * exp(-d*9.);
        vec3 fora = mix(calor, vec3(1.), .16*exp(-d*7.)) * coroa + vec3(1.,.27,.09)*jato*1.5;
        float margem = 1. - smoothstep(.55*limite, limite, length(plano-centro));
        cor += fora * (1.-cobre) * margem;
        cor *= forca;
        vec3 tela = filme(cor);
        float alpha = max(cobre, max(tela.r,max(tela.g,tela.b))) * min(forca,1.);
        gl_FragColor = vec4(min(tela + grao(gl_FragCoord.xy)*step(.01,alpha), alpha), alpha);
      }`,
  }));
  malha.frustumCulled = false;
  return malha;
}
