import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, PerspectiveCamera,
  Points, Scene, ShaderMaterial, WebGLRenderer,
} from 'three';

// A câmera olha ao longo de -Z. A distribuição compensa a perspectiva para
// manter o campo cheio tanto em retrato quanto em paisagem.
export function criarEstrelas(fundo, sorte) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
  const cena = new Scene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 12);
  const posicoes = [], sementes = [];
  for (let i = 0; i < 1800; i++) {
    const distancia = 1.4 + sorte() * 6;
    posicoes.push((sorte() - .5) * 1.35 * distancia, (sorte() - .5) * 1.35 * distancia, -distancia);
    sementes.push(sorte(), sorte(), sorte());
  }
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('semente', new Float32BufferAttribute(sementes, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { tempo: { value: 0 }, escala: { value: 1 } },
    vertexShader: `
      attribute vec3 semente;
      uniform float tempo, escala;
      varying vec3 cor;
      varying float brilho;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        float pulso = sin(tempo * (.6 + semente.y) + semente.x * 6.28);
        brilho = (.76 + .24 * pulso) * (1.0 - .07 * abs(p.z));
        cor = mix(vec3(.56,.72,1.), vec3(1.,.83,.69), semente.y);
        gl_PointSize = escala * (3. + 39. * pow(semente.z, 9.) / abs(p.z));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 cor;
      varying float brilho;
      void main() {
        vec2 p = abs(gl_PointCoord - .5) * 2.;
        float r = length(p);
        float luz = exp(-r*r*14.) + .25 * exp(-r*r*3.);
        float raios = exp(-min(p.x, p.y)*35.) * max(0., 1.-r);
        gl_FragColor = vec4(cor, brilho * (luz + .55 * raios));
      }`,
  });
  const estrelas = new Points(geometria, material);
  cena.add(estrelas);
  canvas.className = 'estrelas-3d';
  canvas.setAttribute('aria-hidden', 'true');
  fundo.after(canvas);
  return {
    ajustar(w, h, d, leve) {
      renderer.setSize(Math.round(w * d), Math.round(h * d), false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      estrelas.scale.x = camera.aspect;
      material.uniforms.escala.value = d;
      geometria.setDrawRange(0, leve ? 560 : 1800);
    },
    desenhar(tempo, ponteiro) {
      if (gl.isContextLost()) return false;
      camera.position.set(-ponteiro.x * .12, ponteiro.y * .09, Math.sin(tempo * .16) * .045 + ponteiro.pressao * .14);
      material.uniforms.tempo.value = tempo;
      renderer.render(cena, camera);
      return true;
    },
    remover() {
      geometria.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
