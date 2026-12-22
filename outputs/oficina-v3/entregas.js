const entregasDoEstudio = (() => {
  const tipos = ['texto', 'tabela', 'mapa', 'desenho', 'link'];
  const cores = ['violeta', 'verde', 'laranja', 'azul', 'claro'];
  const formatos = [
    '{"tipo":"texto","titulo":"Resumo","texto":"Parágrafos separados por linhas em branco."}',
    '{"tipo":"tabela","titulo":"Comparativo","colunas":["Opção","Prazo"],"linhas":[["Alternativa A","3 dias"]]}',
    '{"tipo":"mapa","titulo":"Relações","nos":[{"id":"a","nome":"Origem"},{"id":"b","nome":"Destino"}],"ligacoes":[{"de":"a","para":"b","nome":"leva a"}]}',
    '{"tipo":"desenho","titulo":"Esboço","descricao":"Descrição acessível","formas":[{"tipo":"linha","cor":"violeta","pontos":[[0.1,0.2],[0.4,0.8]]},{"tipo":"elipse","cor":"verde","x":0.6,"y":0.5,"largura":0.2,"altura":0.3,"preencher":true}]}',
    '{"tipo":"link","titulo":"Material complementar","url":"https://exemplo.org/material"}',
  ].join('\n');

  function exige(ok, mensagem) { if (!ok) throw new Error(mensagem); }

  function texto(value, limite, nome, opcional = false) {
    if (value === undefined && opcional) return '';
    exige(typeof value === 'string' && value.length <= limite && (opcional || value.trim()),
      nome + ' precisa ter até ' + limite + ' caracteres.');
    return value.trim();
  }

  function lista(value, minimo, maximo, nome) {
    exige(Array.isArray(value) && value.length >= minimo && value.length <= maximo,
      nome + ' precisa ter entre ' + minimo + ' e ' + maximo + ' itens.');
    return value;
  }

  function coordenada(value) {
    exige(Number.isFinite(value) && value >= 0 && value <= 1, 'Use coordenadas numéricas entre 0 e 1.');
    return value;
  }

  function cor(value) {
    exige(value === undefined || cores.includes(value), 'Use uma das cores do Estúdio.');
    return value ?? 'violeta';
  }

  function lerTabela(bloco) {
    const colunas = lista(bloco.colunas, 1, 10, 'A lista de colunas').map((item) => texto(item, 72, 'Uma coluna'));
    const linhas = lista(bloco.linhas, 0, 80, 'A tabela').map((linha) => {
      exige(Array.isArray(linha) && linha.length === colunas.length, 'Cada linha deve conter uma célula para cada coluna.');
      return linha.map((celula) => {
        const value = Number.isFinite(celula) ? String(celula) : celula ?? '';
        return texto(value, 650, 'Uma célula', true);
      });
    });
    return { colunas, linhas };
  }

  function lerMapa(bloco) {
    const usados = new Set();
    const nos = lista(bloco.nos, 1, 18, 'O mapa').map((no) => {
      const id = texto(no?.id, 32, 'O ID do nó');
      exige(!usados.has(id), 'Os IDs dos nós precisam ser únicos.');
      usados.add(id);
      const item = { id, nome: texto(no.nome, 72, 'O nome do nó'), cor: cor(no.cor) };
      if (no.x !== undefined || no.y !== undefined) {
        item.x = coordenada(no.x);
        item.y = coordenada(no.y);
      }
      return item;
    });
    const ligacoes = lista(bloco.ligacoes, 0, 40, 'As ligações do mapa').map((ligacao) => {
      exige(ligacao && usados.has(ligacao.de) && usados.has(ligacao.para) && ligacao.de !== ligacao.para,
        'Uma ligação aponta para um nó inválido.');
      return { de: ligacao.de, para: ligacao.para, nome: texto(ligacao.nome, 90, 'Rótulo da ligação', true) };
    });
    return { nos, ligacoes };
  }

  function lerDesenho(bloco) {
    const formas = lista(bloco.formas, 1, 100, 'O desenho').map((forma) => {
      const tipo = forma?.tipo;
      exige(['linha', 'elipse', 'retangulo', 'rotulo'].includes(tipo), 'Uma forma do desenho é inválida.');
      const base = { tipo, cor: cor(forma.cor) };
      if (tipo === 'linha') return { ...base, pontos: lista(forma.pontos, 2, 160, 'A linha').map((ponto) =>
        lista(ponto, 2, 2, 'Um ponto').map(coordenada)) };
      base.x = coordenada(forma.x);
      base.y = coordenada(forma.y);
      if (tipo === 'rotulo') return { ...base, texto: texto(forma.texto, 120, 'O rótulo') };
      const largura = coordenada(forma.largura), altura = coordenada(forma.altura);
      exige(largura > 0 && altura > 0, 'A largura e a altura da forma precisam ser positivas.');
      return { ...base, largura, altura, preencher: forma.preencher === true };
    });
    return { formas, descricao: texto(bloco.descricao, 400, 'A descrição do desenho') };
  }

  function ler(value) {
    exige(value && typeof value === 'object' && !Array.isArray(value), 'A entrega precisa ser um objeto JSON.');
    const titulo = texto(value.titulo, 100, 'O título da entrega');
    const blocos = lista(value.blocos, 1, 24, 'A entrega').map((bloco) => {
      exige(bloco && tipos.includes(bloco.tipo), 'A entrega tem um tipo de bloco desconhecido.');
      const base = { tipo: bloco.tipo, titulo: texto(bloco.titulo, 100, 'O título do bloco', true) };
      switch (bloco.tipo) {
        case 'texto': return { ...base, texto: texto(bloco.texto, 16000, 'O texto') };
        case 'tabela': return { ...base, ...lerTabela(bloco) };
        case 'mapa': return { ...base, ...lerMapa(bloco) };
        case 'desenho': return { ...base, ...lerDesenho(bloco) };
        case 'link': {
          const url = new URL(texto(bloco.url, 2048, 'O endereço'));
          exige(url.protocol === 'https:' && !url.username && !url.password, 'Use um link público HTTPS.');
          return { ...base, url: url.href };
        }
      }
    });
    const resultado = { titulo, blocos };
    exige(JSON.stringify(resultado).length <= 120000, 'A entrega ultrapassa o tamanho permitido.');
    return resultado;
  }

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function acervo(value) {
    exige(value && value.versao === 1, 'Versão do Estúdio incompatível.');
    const ids = new Set();
    const paginas = lista(value.paginas, 0, 160, 'O acervo').map((pagina) => {
      exige(typeof pagina?.id === 'string' && uuid.test(pagina.id) && !ids.has(pagina.id), 'Uma página tem ID inválido ou repetido.');
      exige(typeof pagina.texto === 'string' && pagina.texto.length <= 64000, 'O texto de uma página é inválido.');
      ids.add(pagina.id);
      const item = {
        id: pagina.id, titulo: texto(pagina.titulo, 100, 'O título da página', true),
        texto: pagina.texto,
        pedido: texto(pagina.pedido, 5000, 'O pedido', true),
      };
      if (pagina.entrega) item.entrega = ler(pagina.entrega);
      if (pagina.publicado === true && item.pedido) item.publicado = true;
      return item;
    });
    return { versao: 1, paginas };
  }

  return { ler, acervo, formatos, uuid };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = entregasDoEstudio;
