// GLSL comum às cenas. Todas calculam em luz linear e passam pela mesma curva
// de filme, para que o brilho sature como numa fotografia em vez de estourar.
export const ruidoGLSL = `
  float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  vec3 hash3(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float ruido(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    vec2 a = vec2(0.,1.);
    return mix(
      mix(mix(hash(i), hash(i+a.yxx), f.x), mix(hash(i+a.xyx), hash(i+a.yyx), f.x), f.y),
      mix(mix(hash(i+a.xxy), hash(i+a.yxy), f.x), mix(hash(i+a.xyy), hash(i+1.), f.x), f.y), f.z);
  }
  // A rotação entre as oitavas esconde a grade do ruído.
  const mat3 torcer = mat3(0.,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
  float fractal(vec3 p, int oitavas) {
    float a = 0., peso = .5;
    for (int i = 0; i < 8; i++) {
      if (i >= oitavas) break;
      a += peso * ruido(p);
      p = torcer * p * 2.03 + 3.1;
      peso *= .5;
    }
    return a;
  }
`;

export const filmeGLSL = `
  vec3 paraLinear(vec3 c) { return pow(max(c, 0.), vec3(2.2)); }
  vec3 filme(vec3 x) {
    x = clamp((x*(2.51*x+.03)) / (x*(2.43*x+.59)+.14), 0., 1.);
    return pow(x, vec3(1./2.2));
  }
  // Menos de um tom de granulação evita faixas visíveis nos degradês escuros.
  float grao(vec2 p) {
    return (fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))) - .5) / 255.;
  }
`;

// Luz da estrela de cada galáxia, em valores lineares. A cor do grupo escolhe
// a estrela e a estrela colore os planetas.
export const estrelas = [
  [1, .80, .56], [1, .92, .80], [1, .66, .36], [.80, .88, 1], [.88, .94, 1], [1, .56, .30],
];
