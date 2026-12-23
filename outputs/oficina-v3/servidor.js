const appAndroid = location.hostname === 'appassets.androidplatform.net';
const demoEstatica = document.documentElement.hasAttribute('data-demo');
const servidorDisponivel = !demoEstatica && !appAndroid && /^https?:$/.test(location.protocol);

async function solicitarApi(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(new URL('./api/' + caminho, location.href), {
      ...opcoes, credentials: 'same-origin', redirect: 'error', cache: 'no-store',
      signal: opcoes.signal ?? AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error('O servidor não respondeu. Confira a conexão e se a sessão ainda está aberta.');
  }
  if (!resposta.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Esta função do servidor ainda está indisponível neste endereço.');
  }
  const resultado = await resposta.json();
  if (!resposta.ok) throw new Error(resultado.erro || 'Não foi possível concluir a operação no servidor.');
  return resultado;
}

async function solicitarServidor(opcoes) {
  const resultado = await solicitarApi('universo', opcoes);
  if (!Number.isSafeInteger(resultado.revisao) || resultado.revisao < 0) {
    throw new Error('O servidor retornou uma revisão inválida.');
  }
  return resultado;
}
