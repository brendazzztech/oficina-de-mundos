import { useEffect, useRef, useState } from 'react';
import { par } from './sugestoes.js';

// Converte os índices do agente nos astros do mapa. Um texto editado depois do
// envio perde a sugestão, porque a citação não prova mais nada.
export function propostasDoAgente(pares, selecao, links, descartes) {
  const vistos = new Set([...descartes, ...links.map(l => par(l.from, l.to))]);
  const cita = (o, trecho) => o.title.includes(trecho) || o.note.includes(trecho);
  const lista = [];
  for (const p of pares) {
    const a = selecao[p.a - 1], b = selecao[p.b - 1];
    if (!a || !b || a === b || a.archived || b.archived || a.sources.includes(b.id) || b.sources.includes(a.id)) continue;
    if (!cita(a, p.trechoA) || !cita(b, p.trechoB)) continue;
    const chave = par(a.id, b.id);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push({ a, b, chave, nome: p.nome, constelacao: p.constelacao, motivo: p.motivo, trechos: [p.trechoA, p.trechoB] });
  }
  return lista;
}

const limite = 1200;
const frase = 'Leia meu pedido de descobertas na Oficina de Mundos e sugira conexões entre as ideias.';
const juntar = nomes => new Intl.ListFormat('pt-BR').format([...new Set(nomes)]);

function Astro({ astro, children }) {
  return <>{children}<span><strong>{astro.title}</strong><small>{astro.note.slice(0, limite)}{astro.note.length > limite && '…'}</small></span></>;
}

// A pessoa escolhe o que sai do aparelho. O agente lê e responde por MCP, no
// tempo dele, então o pedido continua guardado se a janela fechar.
export function Pedido({ daqui, astros, links, descartes, servico, aproveitar, simular, conectar }) {
  const [fase, mudar] = useState('abrindo');
  const [agentes, listar] = useState([]);
  const [pedido, guardar] = useState(null);
  const [ids, marcar] = useState(() => new Set(daqui.length <= 5 ? daqui.map(o => o.id) : []));
  const [erro, avisar] = useState('');
  const [ocupado, aguardar] = useState(false);
  const [copia, copiar] = useState('');
  const titulo = useRef(null);

  useEffect(() => {
    if (fase === 'escolha') return;
    const controle = new AbortController();
    let prazo;
    async function consultar() {
      let espera = 4000;
      try {
        const resposta = await servico.consultar(controle.signal);
        if (controle.signal.aborted) return;
        avisar('');
        listar(resposta.agentes);
        if (resposta.pedido?.pares) {
          if (aproveitar(resposta.pedido, fase === 'espera')) return;
          return mudar('escolha');
        }
        if (!resposta.pedido) return mudar('escolha');
        guardar(resposta.pedido);
        if (fase === 'abrindo') return mudar('espera');
      } catch (falha) {
        if (controle.signal.aborted) return;
        avisar(falha.message);
        if (fase === 'abrindo') return mudar('escolha');
        espera = 12000;
      }
      prazo = setTimeout(consultar, espera);
    }
    if (fase === 'espera') prazo = setTimeout(consultar, 1500);
    else consultar();
    return () => { controle.abort(); clearTimeout(prazo); };
  }, [fase]);
  useEffect(() => { if (fase === 'espera') titulo.current?.focus({ preventScroll: true }); }, [fase]);

  async function tentar(operacao) {
    if (ocupado) return;
    aguardar(true);
    avisar('');
    try { await operacao(); }
    catch (falha) { avisar(falha.message); }
    finally { aguardar(false); }
  }
  const nomes = agentes.length ? juntar(agentes.map(a => a.nome)) : 'seu agente';

  if (fase === 'abrindo') return <p className="li-abrindo" role="status">Abrindo Descobertas…</p>;
  if (fase === 'espera') {
    const enviados = pedido.astros.map(id => astros.find(o => o.id === id)).filter(Boolean);
    return <section className="li-selecao li-espera">
      <div>
        <h3>Ideias enviadas</h3>
        <ul className="li-lista">{enviados.map(o => <li key={o.id}><Astro astro={o}/></li>)}</ul>
      </div>
      <div className="dc-painel">
        <h3 ref={titulo} tabIndex={-1}>Agora chame {nomes}</h3>
        <p>A Oficina não acorda o agente. Cole este pedido na conversa dele:</p>
        <blockquote>{frase}</blockquote>
        <div className="acoes">
          <button className="primario" onClick={async () => {
            try { await navigator.clipboard.writeText(frase); copiar('Pedido copiado'); }
            catch { copiar('Selecione e copie o texto acima.'); }
          }}>Copiar pedido</button>
          <button disabled={ocupado} onClick={() => tentar(async () => {
            await servico.cancelar(pedido.id);
            guardar(null);
            mudar('escolha');
          })}>Cancelar pedido</button>
        </div>
        <span role="status">{copia}</span>
        <p className="li-pulso" role="status">Esperando as sugestões. Esta tela se atualiza sozinha e você pode fechar: o pedido fica guardado.</p>
        {erro && <p role="alert">{erro}</p>}
      </div>
    </section>;
  }

  const selecionados = daqui.filter(o => ids.has(o.id));
  // Evita incomodar o agente se todos os pares já estiverem resolvidos.
  const pares = selecionados.flatMap((a, i) => selecionados.slice(i + 1).map((b, j) =>
    ({ a: i + 1, b: i + j + 2, trechoA: '', trechoB: '' })));
  const abertos = propostasDoAgente(pares, selecionados, links, descartes).length;
  return <>
    <section className="li-selecao">
      <div>
        <h3>Que ideias o agente deve comparar?</h3>
        <p>Escolha de 2 a 20 astros. Um agente de IA encontra relações de propósito, analogia e complementaridade, mesmo sem palavras em comum.</p>
        <div className="li-lista">
          {daqui.map(o => <label key={o.id}><Astro astro={o}>
            <input type="checkbox" checked={ids.has(o.id)} disabled={ocupado || (!ids.has(o.id) && ids.size >= 20)}
              onChange={e => {
                const novos = new Set(ids);
                if (e.target.checked) novos.add(o.id); else novos.delete(o.id);
                marcar(novos);
              }}/>
          </Astro></label>)}
        </div>
        <small aria-live="polite">{ids.size} selecionados · {ids.size < 2 ? 'Escolha pelo menos dois astros.' :
          !abertos ? 'Nenhum par novo. Escolha outros astros.' : abertos === 1 ? '1 par para explorar' : abertos + ' pares para explorar'}</small>
      </div>
      {agentes.length ? <form className="dc-painel" onSubmit={e => {
        e.preventDefault();
        if (!abertos) return;
        void tentar(async () => {
          const id = crypto.randomUUID();
          await servico.enviar({ id, ideias: selecionados.map(o =>
            ({ astro: o.id, titulo: o.title, descricao: o.note.slice(0, limite) })) });
          copiar('');
          guardar({ id, astros: selecionados.map(o => o.id) });
          mudar('espera');
        });
      }}>
        <h3>Enviar para {nomes}</h3>
        <p>O servidor da Oficina guarda os títulos e até 1.200 caracteres de cada descrição escolhida, até você cancelar ou enviar outra seleção. Os agentes conectados com essa permissão podem ler.</p>
        <p>Só você pode aprovar cada conexão.</p>
        {erro && <p role="alert">{erro}</p>}
        <button className="primario" type="submit" disabled={!abertos || ocupado}>Enviar seleção</button>
        <button type="button" onClick={conectar}>Gerenciar agentes</button>
      </form> : <div className="dc-painel">
        <h3>Conecte seu agente de IA</h3>
        <p>Ligue o agente que você já usa por MCP. Ele lê só a seleção que você enviar, sugere relações com a citação de cada lado e você decide o que entra no mapa.</p>
        {erro && <p role="alert">{erro}</p>}
        <button className="primario" onClick={conectar}>Conectar meu agente</button>
      </div>}
    </section>
    <button className="li-demo" onClick={simular}>Ver simulação local</button>
  </>;
}
