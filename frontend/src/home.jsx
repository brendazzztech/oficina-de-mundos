import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './home.css';
export { criarEstrelas } from './estrelas.js';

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
  const estilo = valido ? { '--abismo-x': posicao.x * 100 + '%', '--abismo-y': posicao.y * 100 + '%' } : undefined;
  return (
    <button type="button" className="atalho-abismo" data-cmd="archived"
      data-arrastar-abismo="" data-abismo-home="" style={estilo}
      aria-label="Buraco Negro, abrir arquivo" title="Buraco Negro · Abrir arquivo">
      <Arte motivo="abismo" cor={0} />
    </button>
  );
}

function Creditos() {
  return (
    <div className="credito-ceu om:absolute om:right-[0px] om:bottom-[17px] om:max-w-[min(76ch,67%)] om:text-right om:text-[10px] om:leading-[1.5] om:text-[#d0bed9]">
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

function Galaxias({ grupos, avulsas, icones, movendo }) {
  return (
    <section className="home-galaxias om:grid om:gap-[14px] om:pt-[18px] om:[border-top:1px_solid_#bdabef44]" aria-labelledby="galaxias-titulo">
      <div className="home-subtitulo om:flex om:flex-wrap om:items-center om:justify-between om:min-h-[48px] om:gap-[12px]">
        <h3 id="galaxias-titulo">Galáxias</h3>
        <div className="acoes">
          <Acao comando="newGalaxy" icone={icones.orbit} texto="Nova galáxia" />
          {grupos.length > 0 && <Acao comando="moveMap" classe="controle-gesto" icone={icones.hand}
            texto="Mover galáxias" somenteIcone pressionado={movendo} />}
        </div>
      </div>
      {grupos.length || avulsas ? (
        <div className="campo-orbitas mapa-livre" data-gesto="mover">
          {grupos.map(grupo => <Grupo key={grupo.id} {...grupo} />)}
          {avulsas > 0 && <Grupo id={0} nome="Ideias avulsas" cor={4} quantidade={avulsas} />}
        </div>
      ) : (
        <div className="home-vazio om:flex om:flex-wrap om:items-center om:self-start om:justify-between om:gap-[12px] om:text-[#c5c2d5]">
          <p>Organize suas ideias por assunto ou explore os exemplos.</p>
          <Acao comando="examples" texto="Explorar exemplos" />
        </div>
      )}
    </section>
  );
}

function Home({ total, grupos, avulsas, retomar, abismo, icones, movendo }) {
  const resumo = total || grupos.length
    ? contar(total) + ' · ' + grupos.length + (grupos.length === 1 ? ' galáxia' : ' galáxias')
    : 'Um lugar para criar e conectar seus mundos.';
  return (
    <>
      <div className="home-cabecalho om:relative om:grid om:grid-cols-[minmax(0,565px)] om:items-center om:min-h-[clamp(430px,67dvh,680px)] om:pt-[40px] om:pb-[64px]">
        <div className="home-intro om:relative om:z-[1] om:min-w-[0px]">
          <h2 id="titulo" tabIndex={-1}>Meu universo</h2>
          <p className="home-resumo">{resumo}</p>
          <div className="acoes home-acoes om:mt-[23px]">
            <Acao comando="estudio" icone={icones.edit} classe="primario" texto="Abrir Estúdio" />
            <Acao comando="capture" icone={icones.plus} texto="Nova ideia" />
          </div>
          {retomar && (
            <button type="button" className="retomar om:mt-[16px] om:wrap-anywhere" data-cmd="resume">
              <span>Retomar de onde parei</span>
              <small>{retomar}</small>
            </button>
          )}
        </div>
        <Creditos />
        <BuracoNegro posicao={abismo} />
      </div>
      <Galaxias grupos={grupos} avulsas={avulsas} icones={icones} movendo={movendo} />
    </>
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
