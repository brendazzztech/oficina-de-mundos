import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial,
} from 'three';

// Os braços têm espessura, estrelas soltas e um bojo central. A mesma nuvem
// ocupa o botão e o campo da câmera durante a entrada.
export function criarGalaxia(sorte) {
  const posicoes = [], atributos = [];
  for (let i = 0; i < 23000; i++) {
    const nuvem = i % 8 === 0;
    const nucleo = sorte() < .115;
    const r = nucleo ? sorte() ** .83 * .21 : .024 + sorte() ** .85;
    const desvio = () => sorte() + sorte() + sorte() - 1.5;
    const ramo = i % 3;
    const angulo = ramo * Math.PI * 2 / 3 + 5.7 * Math.log1p(r * 1.55)
      + desvio() * (sorte() < .2 || nucleo ? 4 : .44);
    const z = desvio() * (nucleo ? .21 : .04 + .08 * (1 - r));
    posicoes.push(Math.cos(angulo) * r, Math.sin(angulo) * r, z);
    atributos.push(r, sorte(), nuvem ? -1 : sorte() ** 10);
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('dados', new Float32BufferAttribute(atributos, 3));

  const material = new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false,
    uniforms: { tinta: { value: null }, escala: { value: 1 }, viagem: { value: 0 } },
    vertexShader: `
      attribute vec3 dados;
      uniform vec3 tinta;
      uniform float escala, viagem;
      varying vec3 cor;
      varying float intensidade;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        float r = dados.x;
        bool gas = dados.z < 0.;
        float distancia = max(.02, -p.z);
        float tamanho = gas ? 35. + 46. * dados.y : 1.3 + 5.7 * dados.z;
        float perspectiva = pow(4.0 / distancia, .65);
        gl_PointSize = clamp(tamanho * escala * perspectiva, 1., gas ? 165. : 33.);
        gl_Position = projectionMatrix * p;
        vec3 fria = mix(tinta * tinta, vec3(.88,.94,1.), .62 * pow(dados.y, 4.));
        cor = mix(vec3(1.,.78,.53), fria, smoothstep(.03, .27, r));
        intensidade = (gas ? .032 : .34 + dados.z * .55) * (1. - smoothstep(.59, 1.04, r));
        // A densidade aparente aumenta no bojo durante a aproximação.
        intensidade *= mix(.34 + .66 * smoothstep(.61, .94, viagem), 1., smoothstep(.015, .28, r));
        intensidade *= mix(.84, 1.22, viagem) * smoothstep(.025, .14, distancia);
      }`,
    fragmentShader: `
      varying vec3 cor;
      varying float intensidade;
      void main() {
        vec2 uv = gl_PointCoord * 2. - 1.;
        float luz = exp(-dot(uv, uv) * 5.);
        gl_FragColor = vec4(cor, intensidade * luz);
      }`,
  });
  return new Points(geometria, material);
}
