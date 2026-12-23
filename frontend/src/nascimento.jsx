import { useLayoutEffect, useRef, useState } from 'react';
import { MathUtils, PerspectiveCamera } from 'three';
import { posicoes } from './constelacao.js';

const suave = MathUtils.smootherstep;
const misturar = MathUtils.lerp;
const tau = Math.PI*2;

export function Nascimento({ desenho, nome, origem, animar, pintar, projetar, reduzido }) {
  const painel = useRef(null);
  const [reprise, repetir] = useState(0);
  const [pronto, terminar] = useState(!animar || reduzido());
  const { nos, fios } = desenho;
  const modelos = nos.length <= 20;
  useLayoutEffect(() => {
    const area = painel.current;
    const tela = area.querySelector('.nc-tela');
    const ctx = tela.getContext('2d');
    const vista = new PerspectiveCamera(36,1,1,16000);
    const alvos = posicoes(desenho);
    const artes = [...area.querySelectorAll('[data-astro]')];
    const nomes = [...area.querySelectorAll('.nc-rotulo')];
    if (modelos && !artes[0]?.dataset.modelo) pintar(area);
    const estrelas = Array.from({length:480}, (_,i) => [
      Math.cos(i*77.7)*.85, Math.sin(i*45.08)*.85, (i%31)/31, i%7,
    ]);
    let frame, inicio, completo = pronto;
    function halo(x,y,r,cor) {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,cor);
      g.addColorStop(1,'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    function quadro(agora) {
      if (!area.isConnected) return;
      inicio ??= agora;
      // Deixa as partículas concluírem a união antes de abrir o enquadramento.
      const ms = agora-inicio-(reprise ? 0 : 1500);
      const t = completo || reduzido() ? 1 : MathUtils.clamp(ms/3550,0,1);
      if (t < 1) frame = requestAnimationFrame(quadro);
      if (!t) { area.style.opacity = 0; return; }
      const w = area.clientWidth, h = area.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio,1.7,1200/w);
      if (tela.width !== Math.round(w*dpr) || tela.height !== Math.round(h*dpr)) {
        tela.width = Math.round(w*dpr);
        tela.height = Math.round(h*dpr);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      area.style.opacity = suave(t,0,.12);
      area.style.setProperty('--titulo',suave(t,.62,.91));
      const recuo = suave(t,0,.78);
      const focal = h/(2*Math.tan(Math.PI/10));
      const zoom = misturar(1,.49,recuo);
      vista.aspect = w/h;
      vista.position.z = focal/zoom;
      vista.updateProjectionMatrix();
      const r = Math.min(248,w*.43)*.216;
      const final = Math.min(r*.62,h*.077,w*.058,Math.min(w,h)*.155/Math.sqrt(nos.length));
      const pontos = alvos.map(([u,v],i) => {
        const x = misturar((i===0 ? -.28 : .28)*w,(u-.5)*w/.49,i<2 ? recuo : 1);
        const y = misturar(.02*h,(.5-v)*h/.49,i<2 ? recuo : 1);
        const raio = i<2 ? misturar(r,final/.49,recuo) : final/.49*suave(t,.09,.49);
        return {x,y,px:w/2+x*zoom,py:h/2-y*zoom,escala:raio*2,canvas:artes[i],giro:recuo*.64};
      });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [a,b,z,k] of estrelas) {
        const s = 1/(1/zoom+z);
        ctx.globalAlpha = (.32+.08*k)*suave(t,0,.45);
        ctx.fillStyle = k<4 ? '#b6caff' : '#ffe4bc';
        ctx.fillRect(w*(.5+a*s*1.8),h*(.5+b*s*1.8),.7+k*s*.34,.7+k*s*.34);
      }
      ctx.globalAlpha = 1;
      for (const {px,py,escala} of pontos) {
        if (escala>0) halo(px,py,escala*zoom*1.65,'#9565fd70');
      }
      fios.forEach(([i,j],k) => {
        const a = pontos[i], b = pontos[j];
        const atraso = .12+.34*k/fios.length;
        const f = k===0 ? 1 : suave(t,atraso,atraso+.38);
        if (!f) return;
        const x = misturar(a.px,b.px,f), y = misturar(a.py,b.py,f);
        ctx.strokeStyle = k ? '#c0d6ff' : '#abffff';
        ctx.shadowColor = k ? '#876cff' : '#58dfff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = nos.length>20 ? .8 : 1.9;
        ctx.beginPath(); ctx.moveTo(a.px,a.py); ctx.lineTo(x,y); ctx.stroke();
        ctx.shadowBlur = 0;
        if (f<1) halo(x,y,22,'#d0ffff');
        if (nos.length>20) return;
        for (let p=0;p<38;p++) {
          const u = (p*.618+t*.5)%1;
          const onda = Math.sin(u*Math.PI)*(2+12*(1-f));
          ctx.fillStyle = p%3 ? '#b1d7ffbb' : '#fff0d7';
          ctx.fillRect(misturar(a.px,x,u)+onda*Math.sin(p*3+t*14),misturar(a.py,y,u)+onda*Math.cos(p+t*12),1.5,1.5);
        }
      });
      const pulso = suave(t,.45,.63)*(1-suave(t,.63,.93));
      if (pulso) {
        ctx.globalAlpha = pulso;
        pontos.forEach(({px,py,escala})=>halo(px,py,escala*zoom*1.9,'#a6fcff'));
      }
      // Um arco de estrelas acompanha a entrada do nome, sem criar arestas.
      const revelar = suave(t,.6,.87);
      if (revelar && revelar < 1) {
        for (let i=0;i<110;i++) {
          const s = i/110-.5;
          const x = w*(.5+s*.84*revelar);
          const y = h*(.775+.16*s*s+(1-revelar)*.14*Math.sin(i*31));
          ctx.globalAlpha = Math.sin(Math.PI*revelar);
          halo(x,y,2+i%5,i%3 ? '#a7eaff' : '#ffdfa9');
        }
      }
      ctx.restore();
      // Para mapas grandes, cada estrela representa um astro sem criar centenas de texturas.
      if (!modelos || !projetar?.(ctx,vista,pontos.filter(p=>p.escala>0),w,h)) {
        for (const {px,py,canvas,escala} of pontos) {
          const d = escala*zoom/.432;
          if (!d) continue;
          if (canvas) ctx.drawImage(canvas,px-d/2,py-d*.336,d,d*.672);
          else {
            halo(px,py,9,'#93eaff');
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px,py,2.4,0,tau); ctx.fill();
          }
        }
      }
      nomes.forEach((el,i)=>{
        const p = pontos[i];
        el.style.left = p.px+'px';
        el.style.top = (p.py+p.escala*zoom*.53+7)+'px';
        el.style.opacity = i<2 ? suave(t,.06,.16) : suave(t,.42,.63);
      });
      if (t === 1 && !completo) { completo = true; terminar(true); }
    }
    let anterior = area.clientWidth+'x'+area.clientHeight;
    const tamanho = new ResizeObserver(()=>{
      const chave = area.clientWidth+'x'+area.clientHeight;
      if (anterior !== chave && completo) quadro(performance.now());
      anterior = chave;
    });
    tamanho.observe(area);
    quadro(performance.now());
    return () => { tamanho.disconnect(); cancelAnimationFrame(frame); };
  },[desenho, pintar, projetar, reduzido, reprise, pronto, modelos, nos, fios]);

  return <section ref={painel} className="nc-cena" data-astros={nos.length} data-fim={pronto} aria-label="Constelação">
    <canvas className="nc-tela" aria-hidden="true"/>
    {modelos && <div hidden>{nos.map(o=><canvas key={o.id} width="420" height="282" data-astro={o.id}
      data-motivo={o.kind} data-cor={o.color}/>)}</div>}
    {nos.length<=8 && nos.map(o=><span key={o.id} className="nc-rotulo" title={o.title}>{o.title}</span>)}
    <div className="nc-titulo" role="status" data-longo={nome.length>26}>
      <small>✦　Constelação　✦</small>
      <h3>{nome}</h3>
      <span>{origem} · {nos.length} astros · {fios.length} conexões</span>
    </div>
    {!reduzido() && <button className="dc-rever" onClick={()=>{
      if (pronto) { repetir(n=>n+1); terminar(false); }
      else terminar(true);
    }}>{pronto ? '↻ Rever nascimento' : 'Pular animação'}</button>}
  </section>;
}
