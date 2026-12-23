import { Nascimento } from './nascimento.jsx';
import { constelacao } from './constelacao.js';
import { animarPar } from './viagem-par.js';
import { Pedido, propostasDoAgente } from './agente.jsx';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { sugerir, par } from './sugestoes.js';
import './descobertas.css';

function Icone({ d }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
}

function Mapa({ proposta, astros, links, estado, pintar, projetar, reduzido }) {
  const mapa = useRef(null);
  const anterior = useRef(null);
  const trajeto = useRef({});
  const [repeticao, repetir] = useState(0);
  const { a, b } = proposta;
  const arestas = new Set(links.map(l => par(l.from,l.to)));
  const ligado = (x,y) => arestas.has(par(x.id,y.id)) || x.sources.includes(y.id) || y.sources.includes(x.id);
  const vizinhos = astros.filter(o => o !== a && o !== b && (ligado(o,a) || ligado(o,b))).slice(0,2);
  const nos = [a,b,...vizinhos];
  const xy = [[22,48],[78,48],[51,16],[46,78]];
  useLayoutEffect(() => { pintar(mapa.current); }, [proposta, pintar, estado]);
  useLayoutEffect(() => {
    const mesmoPar = anterior.current?.proposta === proposta;
    const decidir = mesmoPar && estado !== 'pendente';
    const desfazendo = mesmoPar && anterior.current.estado !== 'pendente';
    anterior.current = { proposta, estado };
    trajeto.current.pular = desfazendo;
    if (reduzido()) return;
    return animarPar(mapa.current, decidir ? estado : 'viagem', projetar, reduzido, trajeto.current);
  }, [proposta, estado, repeticao, projetar, reduzido]);
  return <div className="dc-mapa" ref={mapa} data-estado={estado}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {nos.map((o,i) => i < 2 ? null : nos.slice(0,i).map((outro,j) => ligado(o,outro) &&
        <line key={i+'-'+j} x1={xy[i][0]} x2={xy[j][0]} y1={xy[i][1]} y2={xy[j][1]}/>))}
      {estado !== 'descartada' && <line className="dc-par" x1="22" y1="48" x2="78" y2="48"/>}
    </svg>
    {estado !== 'descartada' && <span className="dc-faisca" aria-hidden="true">✦</span>}
    <canvas className="dc-poeira" aria-hidden="true"/>
    {nos.map((o,i) => <div key={o.id} className={'dc-astro ' + (i>1 ? 'dc-vizinho' : '')}
      style={{ left: xy[i][0]+'%', top: xy[i][1]+'%' }}>
      <canvas width="420" height="282" data-astro={o.id} data-cor={o.color} data-motivo={o.kind} aria-hidden="true"/>
      <strong title={o.title}>{o.title}</strong>
    </div>)}
    {estado === 'pendente' && projetar && !reduzido() &&
      <button className="dc-rever" onClick={()=>{
        if (mapa.current.dataset.cena === 'viagem') trajeto.current.pular = true;
        else repetir(n=>n+1);
      }}><span>Pular viagem</span><span>↻ Rever viagem</span></button>}
    <div className="dc-legenda"><span>Conexão</span><span>Sugestão</span></div>
  </div>;
}

// "daqui" são os astros da região aberta. "astros" inclui o universo inteiro,
// porque um pedido feito em outra região continua valendo aqui.
function Descobertas({ astros, daqui, links, descartes, decidir, pintar, fechar, local, servico, conectar, projetar, reduzido, explorar }) {
  const [modo, mudar] = useState(servico ? 'pedido' : 'demo');
  const [itens, listar] = useState(() => servico ? [] : sugerir(daqui,links,descartes));
  const [agente, nomear] = useState('');
  const [outra, pedirOutra] = useState(false);
  // Ao abrir, uma entrega já resolvida não prende a pessoa numa lista vazia.
  function aproveitar(pedido, esperando) {
    const selecao = pedido.astros.map(id => astros.find(o => o.id === id));
    const novas = propostasDoAgente(pedido.pares, selecao, links, descartes);
    if (!esperando && (outra || !novas.length)) return false;
    listar(novas);
    selecionar(0);
    definir({});
    nomear(pedido.agente);
    mudar('agente');
    return true;
  }
  function simular() {
    listar(sugerir(daqui,links,descartes));
    mudar('demo');
  }
  const noMapa = o => daqui.includes(o);
  const [indice, selecionar] = useState(0);
  const [decisoes, definir] = useState({});
  const [erro, avisar] = useState('');
  const atual = itens[indice];
  const estado = decisoes[indice] || 'pendente';
  // O desenho fica na região aberta, a menos que o par venha de outra.
  const area = atual && noMapa(atual.a) && noMapa(atual.b) ? daqui : astros;
  const desenho = useMemo(() => estado === 'aprovada' ? constelacao(atual, area, links) : null,
    [atual, estado, area, links, decisoes]);
  const [estreia, estrear] = useState(null);
  function navegar(i) { estrear(null); selecionar(i); }
  const proxima = itens.findIndex((_,i) => !decisoes[i]);
  const passeio = itens.filter((o,i) => !decisoes[i] && noMapa(o.a) && noMapa(o.b));
  function agir(acao) {
    if (!decidir(atual, acao)) return avisar('O mapa mudou. Feche e abra Descobertas para revisar as sugestões.');
    estrear(acao === 'aprovada' ? atual : null);
    definir({ ...decisoes, [indice]: acao === 'desfazer' ? null : acao });
  }
  return <>
    <div className="dc-cabeca">
      <div><h2 id="dc-titulo">Descobertas</h2><span>{local}</span></div>
      <span className="dc-selo">{modo === 'demo' ? 'IA simulada' : agente || 'Seu agente'}</span>
      <button aria-label="Fechar Descobertas" onClick={fechar}><Icone d="M6 6l12 12M6 18L18 6"/></button>
    </div>
    {modo === 'pedido' ? <Pedido {...{ daqui, astros, links, descartes, servico, aproveitar, simular, conectar }}/> :
    !atual ? <div className="dc-vazio"><h3>Nenhuma sugestão por aqui</h3>
      <p>{modo === 'agente' ? agente + ' não trouxe nenhuma relação nova para esta seleção.' : 'Adicione descrições a duas ideias com temas em comum ou explore outra galáxia.'}</p>
      <div className="acoes"><button onClick={fechar}>Voltar ao mapa</button>
        {modo === 'demo' && <button onClick={conectar}>Conectar meu agente</button>}</div></div> :
    <div className="dc-grade">
      <div className="dc-palco">
        <Mapa {...{ proposta: atual, astros: area, links, estado, pintar, projetar, reduzido }}/>
        {desenho && <Nascimento key={atual.chave} {...{ desenho, pintar, projetar, reduzido }}
          animar={estreia === atual} nome={atual.constelacao || atual.nome}
          origem={modo === 'demo' ? 'Simulação local' : (atual.constelacao ? 'Nome sugerido por ' : 'Nome do par sugerido por ') + agente}/>}
      </div>
      <section className="dc-painel" aria-label="Revisar conexão">
        <div className="dc-contador">
          <span>Sugestão {indice+1} de {itens.length}</span>
          <button aria-label="Sugestão anterior" disabled={!indice} onClick={()=>navegar(indice-1)}><Icone d="M15 6l-6 6 6 6"/></button>
          <button aria-label="Próxima sugestão" disabled={indice===itens.length-1} onClick={()=>navegar(indice+1)}><Icone d="M9 6l6 6-6 6"/></button>
        </div>
        <div aria-live="polite">
          <h3>{atual.nome}</h3>
          <p>{atual.motivo}</p>
          <div className="dc-fontes">{[atual.a,atual.b].map((o,i) =>
            <div key={o.id}><strong>{o.title}</strong>{atual.trechos ? <p>“{atual.trechos[i]}”</p> : o.note && <p>{o.note}</p>}</div>
          )}</div>
          {erro ? <p role="alert">{erro}</p> : estado === 'pendente' ?
            <div className="dc-botoes">
              <button className="primario" onClick={()=>agir('aprovada')}><Icone d="M4 12l5 5L20 6"/>Aprovar conexão</button>
              <button onClick={()=>agir('descartada')}>Descartar</button>
            </div> :
            <div className="dc-decisao">
              <div>{estado === 'aprovada' ? 'Conexão aprovada' : 'Sugestão descartada'}
                <button onClick={()=>agir('desfazer')}>Desfazer</button></div>
              <button className="primario" onClick={proxima < 0 ? fechar : ()=>navegar(proxima)}>
                {proxima < 0 ? 'Voltar ao mapa' : 'Ver próxima pendente'}
              </button>
            </div>}
        </div>
        {explorar && passeio.length > 0 && <button className="dc-explorar" onClick={() => {
          explorar(passeio, agente);
          fechar();
        }}>Explorar no mapa</button>}
        <small>{modo === 'demo' ? 'Simulação local.' : 'Sugestão de ' + agente + '.'} Só as conexões aprovadas entram no mapa.</small>
        {modo === 'demo' ? <button className="dc-ligar" onClick={conectar}>Conectar meu agente</button> :
          <button className="dc-ligar" onClick={() => { pedirOutra(true); mudar('pedido'); }}>Enviar outra seleção</button>}
      </section>
    </div>}
  </>;
}

export function abrirDescobertas(dados) {
  const dialog = document.createElement('dialog');
  dialog.id = 'descobertas';
  dialog.setAttribute('aria-labelledby','dc-titulo');
  dialog.style.setProperty('--ceu', dados.ceu);
  document.body.append(dialog);
  const raiz = createRoot(dialog);
  const fechar = () => dialog.close();
  dialog.addEventListener('close', () => {
    raiz.unmount();
    dialog.remove();
    dados.aoFechar();
  }, {once:true});
  flushSync(() => raiz.render(<Descobertas {...dados} fechar={fechar}/>));
  dialog.showModal();
}
