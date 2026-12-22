const perfisLocais = (() => {
  let banco;
  const abas = 'BroadcastChannel' in globalThis ? new BroadcastChannel('oficina-perfis') : null;
  const nomeValido = (nome) => typeof nome === 'string' && nome.trim().length > 0 && nome.trim().length <= 60;
  const chaveNome = (nome) => nome.trim().normalize('NFKC').toLocaleLowerCase('pt-BR');
  const pinValido = (pin) => typeof pin === 'string' && /^[0-9]{4}$/.test(pin);

  function abrir() {
    if (!banco) banco = new Promise((resolve, reject) => {
      const pedido = indexedDB.open('oficina-perfis', 1);
      pedido.onupgradeneeded = () => {
        const store = pedido.result.createObjectStore('perfis', { keyPath: 'id' });
        store.createIndex('nome', 'chave', { unique: true });
        store.createIndex('servidor', 'servidor', { unique: true });
      };
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(new Error('O armazenamento local está indisponível.'));
    }).catch((erro) => {
      banco = null;
      throw erro;
    });
    return banco;
  }

  async function transacao(modo, executar) {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('perfis', modo);
      let resultado;
      let erro;
      const entregar = (valor) => { resultado = valor; };
      const falhar = (mensagem) => { erro = new Error(mensagem); tx.abort(); };
      tx.oncomplete = () => resolve(resultado);
      tx.onabort = () => reject(erro || new Error(
        tx.error?.name === 'ConstraintError' ? 'Já existe um perfil com esse nome ou vínculo.' :
          'Não foi possível gravar no armazenamento local. Confira o espaço disponível.'));
      executar(tx.objectStore('perfis'), entregar, falhar);
    });
  }

  function contar() {
    return transacao('readonly', (store, entregar) => {
      const pedido = store.count();
      pedido.onsuccess = () => entregar(pedido.result);
    });
  }

  function buscar(nome) {
    return transacao('readonly', (store, entregar) => {
      const pedido = store.index('nome').get(chaveNome(nome));
      pedido.onsuccess = () => entregar(pedido.result);
    });
  }

  async function verificarDerivacao(pin, sal) {
    if (!globalThis.crypto?.subtle) throw new Error('Abra a Oficina em um endereço HTTPS ou no app Android.');
    const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 600000 }, chave, 256);
    return [...new Uint8Array(bits)];
  }

  async function credencial(pin) {
    if (!pinValido(pin)) throw new Error('Digite um PIN de 4 dígitos.');
    const sal = crypto.getRandomValues(new Uint8Array(16));
    return { sal, verificador: await verificarDerivacao(pin, sal) };
  }

  async function confere(perfil, pin) {
    if (!pinValido(pin)) return false;
    const calculado = await verificarDerivacao(pin, perfil.sal);
    return calculado.reduce((soma, bit, i) => soma | (bit ^ perfil.verificador[i]), 0) === 0;
  }

  async function criar(nome, pin) {
    if (!nomeValido(nome)) throw new Error('Digite um nome de até 60 caracteres.');
    const dados = await credencial(pin);
    const perfil = {
      ...dados, id: crypto.randomUUID(), nome: nome.trim(), chave: chaveNome(nome), versao: 0,
      universo: novoUniverso(), revisaoServidor: 0, dirty: false,
    };
    return transacao('readwrite', (store, entregar) => {
      store.add(perfil);
      entregar(perfil);
    });
  }

  function gravar(perfil, mudancas) {
    return transacao('readwrite', (store, entregar, falhar) => {
      const pedido = store.get(perfil.id);
      pedido.onsuccess = () => {
        const atual = pedido.result;
        if (!atual || atual.versao !== perfil.versao) {
          falhar('O perfil mudou em outra aba. Exporte suas alterações antes de abrir a versão salva.');
          return;
        }
        const novo = { ...atual, ...mudancas, versao: atual.versao + 1 };
        store.put(novo);
        entregar(novo);
      };
    });
  }

  function apagar(perfil) {
    return transacao('readwrite', (store, entregar, falhar) => {
      const pedido = store.get(perfil.id);
      pedido.onsuccess = () => {
        if (pedido.result?.versao !== perfil.versao) {
          falhar('O perfil foi alterado. Abra a confirmação novamente.');
          return;
        }
        store.delete(perfil.id);
        entregar();
      };
    }).then(() => invalidar(perfil.id));
  }

  const invalidar = (id) => abas?.postMessage(id);
  const aoInvalidar = (fn) => abas?.addEventListener('message', (evento) => fn(evento.data));
  return { contar, buscar, criar, confere, credencial, gravar, apagar, nomeValido, chaveNome, invalidar, aoInvalidar };
})();
