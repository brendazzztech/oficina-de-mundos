import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// Projeção estilizada do disco de acreção. As duas imagens curvadas simulam
// a luz que contorna a sombra por cima e por baixo.
const fragmentShader = `
  varying vec2 plano;
  uniform float tempo, voo;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
  }
  float disco(vec2 p, float abertura) {
    vec2 q = vec2(p.x, p.y / abertura);
    float r = max(length(q), .001);
    float fase = tempo * 1.7 / pow(max(r, 1.), 1.5) + r * 1.8;
    vec2 setor = mat2(cos(fase), -sin(fase), sin(fase), cos(fase)) * q / r;
    float gas = ruido(setor * 4. + r * 10.);
    float fios = mix(ruido(setor * 10. + r * 32. + gas * 3.), .5, smoothstep(.02, .12, fwidth(r)));
    float campo = smoothstep(.45, 1.35, r) * (1. - smoothstep(1.55, 4.8, r));
    return campo * (.26 + 1.25 * gas + .89 * fios) * (1. - .36 * q.x / r);
  }
  void main() {
    vec2 p = plano * vec2(5.2, 3.49);
    float r = length(p);
    float d = abs(r - 1.);
    float curva = exp(-.66 * p.x * p.x);
    float brilho = .84 + .15 * sin(tempo * 2.4) + .16 * voo;
    float abertura = .15 + .022 * sin(tempo * .68) + voo * .14;
    float luz = disco(vec2(p.x, p.y - .99 * curva), abertura);
    luz += .49 * disco(vec2(-p.x, p.y + .93 * curva), abertura * .65);
    luz += 1.2 * exp(-8. * abs(p.y)) * exp(-.21 * p.x * p.x);
    luz += .95 * exp(-5. * d) + 3.2 * exp(-55. * d);
    luz *= brilho;
    vec3 cor = vec3(1., .37, .08) * luz;
    cor += vec3(.27, .40, .73) * pow(luz * .49, 2.);
    cor += vec3(.8, .21, .09) * exp(-1.5 * d);
    cor += vec3(.14, .05, .24) * exp(-.35 * d);
    // Grãos luminosos em queda espiral, acelerando na aproximação.
    float a = atan(p.y, p.x) + tempo * .48 + r * 1.3;
    vec2 poeira = vec2(cos(a), sin(a)) * r * 6.;
    float ponto = max(0., 1. - 6. * length(fract(poeira) - .5));
    cor += vec3(1., .7, .32) * ponto * step(.85, hash(floor(poeira))) * smoothstep(1., 1.4, r);
    cor = 1.12 * (1. - exp(-cor));
    float borda = smoothstep(.968, 1.008, r);
    float fade = 1. - smoothstep(.82, 1., length(plano));
    float alpha = max(1. - borda, min(1., cor.r)) * fade;
    gl_FragColor = vec4(mix(vec3(.004,.002,.012), cor, borda), alpha);
  }`;

export function criarAbismo() {
  return new Mesh(new PlaneGeometry(2.31, 1.55), new ShaderMaterial({
    transparent: true,
    uniforms: { tempo: { value: 0 }, voo: { value: 0 } },
    vertexShader: `
      varying vec2 plano;
      void main() {
        plano = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader,
  }));
}
