// Sem placa de vídeo, o navegador desenha tudo no processador. O contexto WebGL
// existe, mas cada astro custa dezenas de milissegundos. Nesse caso o app já
// começa na qualidade mais leve, em vez de descobrir isso travando.
export function desenhoPorSoftware(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const nome = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nome);
}

// Celulares têm tela densa e GPU menor. Eles começam um degrau abaixo do máximo:
// num planeta de poucos centímetros, a diferença não aparece, mas o calor aparece.
export const telaDeCelular = () => matchMedia('(max-width: 670px), (pointer: coarse)').matches;

// Com esta extensão, os shaders compilam em segundo plano sem parar a tela.
export const compilaEmParalelo = gl => Boolean(gl.getExtension('KHR_parallel_shader_compile'));

export function partida(gl) {
  if (qualidadeFixa()) return 0;
  return desenhoPorSoftware(gl) ? 3 : Number(telaDeCelular());
}

// As capturas do README usam esta opção para fixar a qualidade máxima.
export const qualidadeFixa = () => globalThis.oficinaQualidade === 'cheia';
