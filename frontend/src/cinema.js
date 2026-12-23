import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, LineSegments, ShaderMaterial,
} from 'three';

// Cada par de vértices amostra dois instantes da mesma trajetória. A diferença
// produz rastros mais longos perto da câmera e junto ao horizonte do buraco.
export function criarRastros(sorte) {
  const vertices = [], pontas = [];
  for (let i = 0; i < 3200; i++) {
    const par = [sorte(), sorte(), sorte()];
    vertices.push(...par, ...par);
    pontas.push(0, 1);
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometria.setAttribute('ponta', new Float32BufferAttribute(pontas, 1));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: { tempo: { value: 0 }, modo: { value: 0 }, tinta: { value: null }, livre: { value: 0 }, aspecto: { value: 1 }, fase: { value: 0 } },
    vertexShader: `
      uniform float tempo, aspecto, livre, fase;
      uniform int modo;
      uniform vec3 tinta;
      attribute float ponta;
      varying vec4 luz;
      void main() {
        float a = position.x * 6.283185;
        float s = position.y;
        float b = position.z;
        float brilho = .18 + .82*b*b;
        vec2 p;
        if (modo == 0) {
          // Projeção de uma nuvem de estrelas atravessada nos dois sentidos.
          float z = fract(s - tempo * 1.35);
          float pulso = smoothstep(.04,.48,tempo) * (1.-smoothstep(.65,.96,tempo));
          float r = (.026 + .72*b*b) / (.07 + z + ponta*(.002 + .052*pulso));
          a += .19*tempo;
          p = vec2(cos(a),sin(a))*r;
          brilho *= pulso * smoothstep(.15,.68,r) * (1.-smoothstep(1.05,1.65,r));
          brilho *= mix(1., .55*smoothstep(.62,1.15,r), livre);
        } else if (modo == 3) {
          // Material lançado pelo impacto. Perde velocidade e uma parte cai de volta.
          float t = clamp(tempo - ponta*(.004+.020*b), 0., 1.);
          float alcance = (.03 + 1.5*b*b*b*s + .42*s*s) * (1.-exp(-4.6*t));
          float r = livre + alcance - .16*s*t*t;
          p = vec2(cos(a),sin(a))*r;
          brilho *= smoothstep(0.,.025,tempo) * exp(-3.6*t) * .55;
        } else if (modo == 4) {
          // Poeira que o astro perde na queda, atrasada sobre a mesma espiral.
          float u = clamp(tempo - .30*s*tempo - ponta*(.004+.006*b), 0., 1.);
          float giro = fase + 4.6*u + 3.7*u*u;
          float solta = .010 + .13*s*tempo;
          float r = .72*(1.-u*u);
          p = vec2(cos(giro),.82*sin(giro))*r + vec2(cos(a),sin(a))*solta*b;
          brilho *= .50*smoothstep(.10,.35,tempo)*(1.-smoothstep(.93,1.,tempo))*(1.-.75*s)*step(.02,s);
        } else if (modo == 5) {
          // Na fusão, um fio de matéria sai de cada mundo rumo ao outro.
          float u = tempo;
          float k = fract(s + tempo*.9 + ponta*.012);
          float raio = .86*(1.-u*u*u) + .04;
          float giro = fase + .25 + 5.2*u*u - 1.5*k*(1.-.5*u);
          p = vec2(cos(giro),.52*sin(giro))*raio*(1.-.93*k) + vec2(cos(a),sin(a))*.055*b*k;
          brilho *= .55*smoothstep(.15,.45,u)*sin(3.14159*k);
        } else {
          bool queda = modo == 2;
          float t = (tempo - .31*s + .07*b) / .71;
          float u = clamp(t - ponta*(.003+.017*b),0.,1.);
          float r = mix(1.09 + .85*b, queda ? .11 : .015, u*u);
          a = floor(position.x*4.)*1.5708 + .46*s + .29*b + 6.8*u*u + tempo;
          if (queda) a += 2.9*u*u*u;
          p = vec2(cos(a),sin(a)*(queda ? .55 : .74))*r;
          p = mat2(.96,.28,-.28,.96)*p;
          brilho *= smoothstep(0.,.15,t)*(1.-smoothstep(.93,1.,t));
        }
        p /= vec2(max(aspecto,1.),max(1./aspecto,1.));
        gl_Position = vec4(p,0.,1.);
        luz = vec4(mix(tinta,vec3(1.,.95,.86),b*b), brilho*(1.-.93*ponta));
      }`,
    fragmentShader: `
      varying vec4 luz;
      void main() { gl_FragColor = luz; }`,
  });
  const rastros = new LineSegments(geometria, material);
  rastros.frustumCulled = false;
  return rastros;
}
