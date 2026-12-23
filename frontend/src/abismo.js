import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

// Traça cada raio de luz ao contrário, da câmera até o disco, com a curvatura
// de um buraco negro sem rotação. O arco por cima da sombra e o anel fino de
// fótons resultam da trajetória. Unidades em raios de Schwarzschild.
const fragmentShader = `
  varying vec2 plano;
  uniform float tempo, voo;
  uniform int passos;
  ${ruidoGLSL}
  ${filmeGLSL}
  const float interno = 2.9, externo = 9.4;

  // Duas camadas de gás se alternam. Assim a rotação diferencial não enrola
  // a textura até virar ruído depois de alguns minutos.
  float gas(vec3 x, float r) {
    float n = 0.;
    float ritmo = 5.4 / pow(r,1.5);
    for (int k = 0; k < 2; k++) {
      float f = fract(tempo/19. + .5*float(k));
      float a = (f-.5)*19.*ritmo;
      vec2 q = mat2(cos(a),-sin(a),sin(a),cos(a)) * x.xz / r;
      vec3 s = vec3(q*2.3, r*1.55 + 7.*float(k));
      float largo = fractal(s, 4);
      float fio = fractal(vec3(q*5.2, r*5.6) + 2.1*largo, 4);
      n += (1.-abs(2.*f-1.)) * (.55*largo + .62*fio);
    }
    return n;
  }
  // Grãos quentes em espiral. A grade gira e desliza para dentro, então cada
  // grão percorre o caminho até a borda interna e outro aparece por fora.
  float graos(vec3 x, float r) {
    float soma = 0.;
    for (int k = 0; k < 2; k++) {
      float setores = 26. + 15.*float(k);
      float raio = log(r)*(7.5+2.5*float(k)) + tempo*(.34+.10*float(k));
      float volta = atan(x.z,x.x)/6.2831853 + .62*log(r) + tempo*(.050+.016*float(k));
      vec2 g = vec2(fract(volta)*setores, raio);
      vec2 c = floor(g);
      vec3 s = hash3(vec3(c, 5.+float(k)));
      vec2 f = fract(g) - .28 - .44*s.xy;
      soma += step(.52,s.z)*exp(-dot(f*vec2(2.6,7.),f*vec2(2.6,7.))*3.2)*(.35+s.z);
    }
    return soma;
  }
  vec4 disco(vec3 x, vec3 d, float direto) {
    float r = length(x.xz);
    if (r < interno || r > 12.) return vec4(0.);
    float grao3 = direto * graos(x, r) * smoothstep(interno,interno+.7,r) * (1.-smoothstep(8.6,12.,r));
    vec4 pontos = vec4(mix(vec3(1.,.36,.10),vec3(1.,.83,.58),smoothstep(9.,4.,r))*2.6, clamp(grao3*.85,0.,1.));
    if (r > externo) return pontos;
    float n = gas(x, r);
    float borda = smoothstep(interno,interno+.55,r) * (1.-smoothstep(5.4,externo,r));
    float opaco = borda * smoothstep(.22,.74,n);
    // O gás se aproxima de um lado e se afasta do outro, com brilho e cor diferentes.
    vec3 giro = normalize(vec3(-x.z,0.,x.x));
    float desvio = sqrt(1.-1.5/r) / (1. + sqrt(.5/r)*dot(giro,d));
    float calor = pow(interno/r,.62) * desvio * (.80+.42*n);
    vec3 cor = pow(vec3(1.,.60,.31), vec3(1.55/max(calor,.12))) * pow(calor,2.6) * 8.6;
    vec4 disco = vec4(cor * (.30+1.25*n), clamp(opaco*1.15,0.,1.));
    return vec4(mix(disco.rgb, pontos.rgb*max(desvio,.5), pontos.a*(1.-.55*disco.a)), max(disco.a,pontos.a));
  }
  void main() {
    vec2 p = plano * vec2(5.2,3.49) * 2.598;
    float inclina = .155 + .010*sin(tempo*.31) + .10*voo;
    float c = cos(inclina), s = sin(inclina);
    vec3 o = vec3(p.x, c*p.y + s*13., c*13. - s*p.y);
    vec3 d = vec3(0., -s, -c);
    vec3 h = cross(o,d);
    float h2 = dot(h,h);
    vec3 cor = vec3(0.);
    float livre = 1., perto = 1e3;
    bool preso = false;
    for (int i = 0; i < 160; i++) {
      if (i >= passos) break;
      float r2 = dot(o,o), r = sqrt(r2);
      perto = min(perto, r);
      if (r < 1.02) { preso = true; break; }
      if (r > 15. && dot(o,d) > 0.) break;
      float dt = clamp(.125*(r-.55), .035, 1.1);
      d += -1.5*h2*o/(r2*r2*r) * dt;
      vec3 seguinte = o + d*dt;
      if (o.y*seguinte.y < 0.) {
        vec3 toque = mix(o, seguinte, o.y/(o.y-seguinte.y));
        vec4 luz = disco(toque, normalize(d), livre == 1. ? 1. : .0);
        cor += livre * luz.rgb * luz.a;
        livre *= 1. - luz.a;
        if (livre < .02) break;
      }
      // Um véu quente em torno do plano dá espessura ao disco.
      float plana = length(seguinte.xz);
      cor += livre * vec3(1.,.42,.15) * .020 * dt * exp(-abs(seguinte.y)*3.4)
        * smoothstep(2.6,4.,plana) * (1.-smoothstep(5.,10.5,plana));
      o = seguinte;
    }
    float fora = length(plano);
    float margem = 1. - smoothstep(.74,1.,fora);
    cor *= .94 + .06*sin(tempo*1.1) + .35*voo;
    // Difusão da lente da câmera perto do anel de fótons.
    cor += vec3(1.,.50,.22) * .075 * exp(-abs(length(p)-2.7)*.85);
    vec3 tela = filme(cor);
    float luzMax = max(tela.r,max(tela.g,tela.b));
    float alpha = max(preso ? 1. : 1.-livre, luzMax) * margem;
    gl_FragColor = vec4(min(tela*margem + grao(gl_FragCoord.xy)*step(.01,alpha), alpha), alpha);
  }`;

export function criarAbismo() {
  return new Mesh(new PlaneGeometry(2.31, 1.55), new ShaderMaterial({
    transparent: true, premultipliedAlpha: true,
    uniforms: { tempo: { value: 0 }, voo: { value: 0 }, passos: { value: 110 } },
    vertexShader: `
      varying vec2 plano;
      void main() {
        plano = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader,
  }));
}
