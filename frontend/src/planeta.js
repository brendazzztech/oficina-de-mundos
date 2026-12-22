import { DoubleSide, Group, Mesh, RingGeometry, ShaderMaterial, SphereGeometry } from 'three';

// A textura é calculada no espaço da esfera. A luz fica no espaço da câmera,
// inclusive quando o gesto gira o planeta sob o ponto iluminado.
const vertice = `
  varying vec3 local, normalVista, olho;
  void main() {
    local = position;
    normalVista = normalMatrix * normal;
    vec4 p = modelViewMatrix * vec4(position, 1.);
    olho = -p.xyz;
    gl_Position = projectionMatrix * p;
  }`;

const superficie = `
  varying vec3 local, normalVista, olho;
  uniform vec3 tinta;
  uniform float semente;
  uniform bool gigante;
  float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float ruido(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec2 a = vec2(0.,1.);
    return mix(
      mix(mix(hash(i), hash(i+a.yxx), f.x), mix(hash(i+a.xyx), hash(i+a.yyx), f.x), f.y),
      mix(mix(hash(i+a.xxy), hash(i+a.yxy), f.x), mix(hash(i+a.xyy), hash(i+1.), f.x), f.y), f.z);
  }
  float fractal(vec3 p) {
    float a = 0., peso = .52;
    for (int i = 0; i < 5; i++) {
      a += peso * ruido(p);
      p = p.yzx * 2.06 + 4.1;
      peso *= .51;
    }
    return a;
  }
  void main() {
    vec3 n = normalize(normalVista), v = normalize(olho);
    vec3 sol = normalize(vec3(-.76,.58,.36));
    vec3 p = normalize(local);
    vec3 q = p * 3.7 + semente;
    float relevo = fractal(q);
    float ar = fractal(q * 2.7 + 1.9 * relevo);
    float latitude = p.y + .14 * relevo + .045 * ar;
    vec3 base = tinta * tinta;
    vec3 gelo = mix(tinta, vec3(1.), .76);
    vec3 cor;
    if (gigante) {
      float faixas = .5 + .5*sin(latitude * 36. + 5. * ar + semente);
      float veios = sin(latitude * 178. + 12. * ar);
      cor = mix(base * .45, tinta, .13 + .68 * faixas + .09 * veios);
      cor = mix(cor, gelo, smoothstep(.49, .86, ar + .14 * faixas));
    } else {
      float praia = smoothstep(.465,.51,relevo + .09 * (ar-.5));
      cor = mix(base * (.36 + .46 * ar), tinta * (.64 + .67 * ar), praia);
      cor = mix(cor, gelo, smoothstep(.54, .73, ar) * .84);
      cor = mix(cor, gelo, smoothstep(.88, 1.08, abs(p.y) + .17 * relevo));
    }
    float luz = dot(n, sol);
    float borda = pow(1. - max(0.,dot(n,v)), 2.8);
    vec3 noite = vec3(.024,.019,.08) + base * .07;
    vec3 dia = cor * (.42 + .84 * max(luz, 0.));
    vec3 finalCor = mix(noite, dia, smoothstep(-.29,.42,luz));
    finalCor += gelo * .22 * pow(max(0., dot(reflect(-sol,n),v)), 18.);
    finalCor += borda * mix(tinta, gelo, .46) * (.42 + .98 * max(0.,luz));
    gl_FragColor = vec4(finalCor,1.);
  }`;

const aneis = `
  varying vec3 local;
  uniform vec3 tinta;
  void main() {
    float r = (length(local.xy) - 1.22) / .7;
    float linhas = .51 + .15*sin(r*37.) + .17*sin(r*159.) + .12*sin(r*303.);
    float lacuna = smoothstep(.018,.031,abs(r-.66));
    float luz = .95 - .42 * smoothstep(.3,1.5,local.x);
    vec3 cor = mix(tinta, vec3(1.,.93,.88), linhas*.76);
    gl_FragColor = vec4(cor * luz, (.25 + linhas*.79) * lacuna * (1.-smoothstep(.88,1.,r)));
  }`;

export function criarPlaneta() {
  const grupo = new Group();
  const esfera = new Mesh(new SphereGeometry(1, 72, 48), new ShaderMaterial({
    vertexShader: vertice, fragmentShader: superficie,
    uniforms: { tinta: { value: null }, semente: { value: 0 }, gigante: { value: false } },
  }));
  const anel = new Mesh(new RingGeometry(1.22, 1.92, 160), new ShaderMaterial({
    vertexShader: vertice, fragmentShader: aneis, side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: { tinta: esfera.material.uniforms.tinta },
  }));
  anel.rotation.x = -1.23;
  grupo.add(esfera, anel);
  return { grupo, esfera, anel };
}
