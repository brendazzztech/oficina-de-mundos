import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './home.css';
export { abrirDescobertas } from './descobertas.jsx';
export { par, sugerir } from './sugestoes.js';
export { criarExplorador } from './explorador.js';
export { descrever as descreverMundo } from './mundo.js';
export { criarCeu3D, criarCapa } from './ceu3d.js';

function Acao({ comando, icone, texto, classe, somenteIcone, pressionado }) {
  return (
    <button type="button" className={classe} data-cmd={comando}
      aria-label={texto} title={texto} aria-pressed={pressionado}>
      {icone && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={icone} />
        </svg>
      )}
      {!somenteIcone && <span>{texto}</span>}
    </button>
  );
}

function Arte({ motivo, cor }) {
  return <canvas width="420" height="282" aria-hidden="true"
    data-motivo={motivo} data-cor={cor} data-astro="0" />;
}

function BuracoNegro({ posicao }) {
  const valido = posicao && [posicao.x, posicao.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1);
  return (
    <button type="button" className="atalho-abismo" data-cmd="archived"
      data-arrastar-abismo="" data-abismo-home=""
      data-posicao-x={valido ? posicao.x : undefined} data-posicao-y={valido ? posicao.y : undefined}
      aria-label="Buraco Negro, abrir arquivo" title="Buraco Negro · Abrir arquivo">
      <Arte motivo="abismo" cor={0} />
    </button>
  );
}

function Creditos() {
  return (
    <div className="credito-ceu om:text-center om:text-[10px] om:leading-[1.5] om:text-[#d0bed9]">
      <a href="https://esahubble.org/images/potw2235a/" target="_blank" rel="noreferrer">ESA/Hubble &amp; NASA, R. Chandar</a>
      {' · '}
      <a href="https://www.eso.org/public/images/eso1604d/" target="_blank" rel="noreferrer">ESO/Digitized Sky Survey 2. Acknowledgement: Davide De Martin</a>
      <span> · Imagens adaptadas para a cena.</span>
    </div>
  );
}

const contar = n => n + (n === 1 ? ' objeto' : ' objetos');

function Grupo({ id, nome, cor, posicao, quantidade }) {
  return (
    <button type="button" className="orbita" data-cmd={'scope:' + id} data-mapa-id={id || undefined}
      data-posicao-x={posicao?.x} data-posicao-y={posicao?.y}>
      <Arte motivo={id ? 'galaxia' : 'idea'} cor={cor} />
      <strong>{nome}</strong>
      <small>{contar(quantidade)}</small>
    </button>
  );
}

function Home({ total, grupos, avulsas, retomar, abismo, icones, movendo }) {
  const vazio = !total && !grupos.length;
  const resumo = vazio ? 'Um lugar para criar e conectar seus mundos.'
    : contar(total) + ' · ' + grupos.length + (grupos.length === 1 ? ' galáxia' : ' galáxias');
  return (
    <section className="home-galaxias om:grid om:flex-1 om:min-w-[0px]" aria-labelledby="titulo">
      <div className="campo-orbitas mapa-livre" data-gesto="mover" data-sistema="universo"
        data-editar={movendo || undefined}>
        <svg className="fios-do-mapa" aria-hidden="true" />
        <div className="home-cabecalho om:absolute om:text-center">
          <h2 id="titulo" tabIndex={-1}>Meu universo</h2>
          <p className="home-resumo">{resumo}</p>
          {!vazio && <div className="home-passeio">
            <Acao comando="discover" icone={icones.discover} texto="Descobertas" />
            <Acao comando="explorar" icone={icones.compass} texto="Explorador" />
          </div>}
          {vazio && <Acao comando="examples" texto="Explorar exemplos" />}
        </div>
        {grupos.map(grupo => <Grupo key={grupo.id} {...grupo} />)}
        {avulsas > 0 && <Grupo id={0} nome="Ideias avulsas" cor={4} quantidade={avulsas} />}
        <BuracoNegro posicao={abismo} />
      </div>
      <div className="acoes home-acoes">
        {retomar && (
          <button type="button" className="retomar" data-cmd="resume" title={retomar}>
            <span>Retomar de onde parei</span>
            <small>{retomar}</small>
          </button>
        )}
        <Acao comando="estudio" icone={icones.edit} texto="Abrir Estúdio" />
        <Acao comando="capture" icone={icones.plus} texto="Nova ideia" />
        <Acao comando="newGalaxy" icone={icones.orbit} texto="Nova galáxia" classe="primario" />
        <button type="button" data-cmd="pausarOrbitas" className="controle-gesto" aria-label="Pausar galáxias">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path className="pausar-curso" d="M5 4h5v16H5zM14 4h5v16h-5z" />
            <path className="retomar-curso" d="M6 3l15 9-15 9z" />
          </svg>
        </button>
        {grupos.length > 0 && <Acao comando="moveMap" classe="controle-gesto" icone={icones.hand}
          texto="Mover galáxias" somenteIcone pressionado={movendo} />}
      </div>
      <Creditos />
    </section>
  );
}

// A navegação da V3 ainda mede os botões e move o foco logo após renderizar.
export function criarHome(container) {
  let raiz;
  return {
    mostrar(dados) {
      raiz ??= createRoot(container);
      flushSync(() => raiz.render(<Home {...dados} />));
    },
    desmontar() {
      raiz?.unmount();
      raiz = null;
    },
  };
}
export { criarMapa3D } from './mapa3d.js';
export { criarOrbitas } from './orbitas.js';
export { ritmo } from './ritmo.js';

