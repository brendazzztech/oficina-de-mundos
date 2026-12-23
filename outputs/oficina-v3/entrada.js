function entradaDePerfil(abrirPerfil, preparar) {
  const tela = $('#entrada');
  const form = $('#entrada-form');
  const nome = $('#nome-perfil');
  const titulo = $('#entrada-titulo');
  const teclado = $('#teclado-pin');
  const pontos = [...$('#pin-pontos').children];
  const erro = $('#erro-entrada');
  const entrar = $('#entrar');
  const esqueci = $('#esqueci');
  const recuperar = $('#recuperacao');
  const modos = [...tela.querySelectorAll('[data-modo]')];
  let modo = 'entrar', pin = '', ocupado = false;

  const arte = $('#planeta-entrada').getContext('2d');
  arte.translate(210, 141);
  paintObject(arte, { id: 17, kind: 'project', color: 0, tasks: [] }, 96);

  if (demoEstatica) {
    tela.querySelector('.aviso-demo').hidden = false;
    esqueci.textContent = 'Esqueci meu PIN ou quero apagar o perfil';
    recuperar.querySelector('h2').textContent = 'Apagar perfil local';
  }
  // O nascer do sol só ocupa a GPU enquanto a entrada está aberta.
  let capa, preparo;
  function abrirCapa() {
    if (capa) return;
    try { capa = OficinaHome.criarCapa(tela.querySelector('.entrada-marca'), random(61), movimentoReduzido); }
    catch (falha) { console.warn('Usando a entrada 2D.', falha); }
    tela.classList.toggle('com-capa', Boolean(capa));
    // Onde os shaders compilam em segundo plano, o mapa fica pronto durante o PIN.
    clearTimeout(preparo);
    if (capa?.paralelo) preparo = setTimeout(preparar, 700);
  }
  function fecharCapa() {
    clearTimeout(preparo);
    capa?.remover();
    capa = null;
  }

  teclado.innerHTML = [...'123456789'].map(tecla).join('') +
    '<button type="button" data-tecla="limpar" class="tecla-secundaria">Limpar</button>' + tecla('0') +
    '<button type="button" data-tecla="apagar" class="tecla-secundaria" aria-label="Apagar último dígito">' + icon('back') + '</button>';

  function tecla(numero) {
    return '<button type="button" data-tecla="' + numero + '">' + numero + '</button>';
  }
  function atualizar() {
    pontos.forEach((ponto, i) => ponto.classList.toggle('preenchido', i < pin.length));
    $('#pin-leitura').textContent = pin.length + ' de 4 dígitos preenchidos';
    entrar.disabled = ocupado || pin.length !== 4 || !nome.value.trim();
    nome.readOnly = ocupado;
    for (const botao of modos) botao.disabled = ocupado;
    esqueci.disabled = ocupado;
  }
  function escolher(novo, focar = false) {
    modo = novo;
    pin = '';
    erro.textContent = '';
    titulo.textContent = modo === 'criar' ? 'Crie seu perfil' : 'Entre no seu universo';
    entrar.textContent = modo === 'criar' ? 'Criar perfil' : 'Entrar';
    esqueci.hidden = modo === 'criar';
    for (const botao of modos) botao.setAttribute('aria-pressed', String(botao.dataset.modo === modo));
    atualizar();
    if (focar) nome.focus();
  }
  function digitar(tecla) {
    if (ocupado) return;
    erro.textContent = '';
    if (tecla === 'limpar') pin = '';
    else if (tecla === 'apagar') pin = pin.slice(0, -1);
    else if (pin.length < 4) pin += tecla;
    atualizar();
  }
  async function mostrar(ultimoNome = '', novo = false) {
    tela.hidden = false;
    abrirCapa();
    nome.value = ultimoNome;
    escolher(novo ? 'criar' : 'entrar');
    try {
      if (!ultimoNome && !await perfisLocais.contar() && !nome.value && !pin) escolher('criar');
    } catch (falha) { erro.textContent = falha.message; }
    if (ultimoNome) titulo.focus();
  }
  modos.forEach((botao) => botao.addEventListener('click', () => escolher(botao.dataset.modo, true)));
  teclado.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-tecla]');
    if (botao) digitar(botao.dataset.tecla);
  });
  nome.addEventListener('input', atualizar);
  form.addEventListener('keydown', (evento) => {
    if (evento.target === nome) {
      if (evento.key === 'Enter' && pin.length < 4) {
        evento.preventDefault();
        teclado.querySelector('button').focus();
      }
      return;
    }
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (/^[0-9]$/.test(evento.key) || evento.key === 'Backspace' || evento.key === 'Delete') {
      evento.preventDefault();
      digitar(evento.key === 'Backspace' ? 'apagar' : evento.key === 'Delete' ? 'limpar' : evento.key);
    }
  });
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (entrar.disabled) return;
    ocupado = true;
    atualizar();
    erro.textContent = '';
    try {
      let perfil;
      if (modo === 'criar') perfil = await perfisLocais.criar(nome.value, pin);
      else {
        perfil = await perfisLocais.buscar(nome.value);
        if (!perfil) throw new Error('Perfil não encontrado. Confira o nome ou escolha Criar perfil.');
        if (!await perfisLocais.confere(perfil, pin)) {
          if (!movimentoReduzido()) $('#pin-pontos').animate([
            { transform: 'translateX(0)' }, { transform: 'translateX(-7px)' },
            { transform: 'translateX(6px)' }, { transform: 'translateX(0)' },
          ], 230);
          throw new Error('PIN incorreto');
        }
      }
      tela.hidden = true;
      fecharCapa();
      abrirPerfil(perfil);
    } catch (falha) {
      tela.hidden = false;
      abrirCapa();
      erro.textContent = falha.message;
      teclado.querySelector('button').focus();
    } finally {
      pin = '';
      ocupado = false;
      atualizar();
    }
  });
  esqueci.addEventListener('click', () => {
    recuperar.querySelector('form').reset();
    recuperar.querySelector('.erro').textContent = '';
    recuperar.showModal();
  });
  recuperar.querySelector('[data-cancelar]').addEventListener('click', () => recuperar.close());
  recuperar.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const campo = evento.target.elements.nome;
    const submit = evento.target.querySelector('[type=submit]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const confirmar = campo.value.trim();
      if (nome.value.trim() && perfisLocais.chaveNome(confirmar) !== perfisLocais.chaveNome(nome.value)) {
        throw new Error('Digite o mesmo nome que está na tela de entrada.');
      }
      const perfil = await perfisLocais.buscar(confirmar);
      if (!perfil) throw new Error('Perfil não encontrado.');
      await perfisLocais.apagar(perfil);
      recuperar.close();
      await mostrar(perfil.nome, true);
      erro.textContent = 'Perfil local apagado. Crie um perfil com um novo PIN.';
    } catch (falha) { recuperar.querySelector('.erro').textContent = falha.message; }
    finally { submit.disabled = false; }
  });

  return { mostrar };
}
