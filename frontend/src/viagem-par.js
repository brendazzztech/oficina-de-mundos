import { MathUtils, PerspectiveCamera } from 'three';

const curva = MathUtils.smootherstep;
const tau = Math.PI * 2;

// Todas as posições são projetadas pela mesma câmera. A camada 2D recebe
// as estrelas, o fluxo e, durante o voo, os planetas do renderizador WebGL.
export function animarPar(mapa, cena, projetar, reduzido, trajeto) {
  const viagem = cena === 'viagem';
  const aprovado = cena === 'aprovada';
  const pendente = mapa.dataset.estado === 'pendente';
  const voar = viagem && pendente && projetar;
  if (viagem && !pendente) return;
  const tela = mapa.querySelector('.dc-poeira');
  const ctx = tela.getContext('2d');
  const astros = [...mapa.querySelectorAll('.dc-astro:not(.dc-vizinho) canvas')];
  const vista = new PerspectiveCamera(36, 1, 1, 12000);
  const nuvem = trajeto.nuvem ??= Array.from({ length: 420 }, (_, i) => ({
    u: (i+.5)/420, fase: Math.random()*tau, v: Math.random(), k: Math.random(),
  }));
  const estrelas = nuvem.map(({ u, fase, v, k }) => [u*2-1, v*2-1, .15+k*2, fase]);
  let inicio, frame, ultimo = -100;
  const duracao = viagem ? 3800 : aprovado ? 1720 : 1520;

  function luz(x,y,r,cor,alpha) {
    ctx.globalAlpha = Math.min(1, Math.max(0,alpha));
    const halo = ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,cor);
    halo.addColorStop(1,'transparent');
    ctx.fillStyle = halo;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }

  function limpar() {
    cancelAnimationFrame(frame);
    delete mapa.dataset.cena;
    mapa.style.removeProperty('--uniao');
    mapa.style.removeProperty('--voo');
    ctx.resetTransform();
    ctx.clearRect(0,0,tela.width,tela.height);
  }

  function animar(agora) {
    if (reduzido() || !mapa.isConnected || !mapa.closest('dialog')?.open) return limpar();
    inicio ??= agora;
    const ms = agora - inicio;
    const t = Math.min(1,ms/duracao);
    const emVoo = voar && !trajeto.pular && t < 1;
    if (!viagem && t === 1) return limpar();
    frame = requestAnimationFrame(animar);
    if (agora-ultimo < (viagem && !emVoo ? 40 : 15)) return;
    ultimo = agora;
    const w = mapa.clientWidth, h = mapa.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio,1.6,1150/w);
    if (tela.width !== Math.round(w*dpr) || tela.height !== Math.round(h*dpr)) {
      tela.width = Math.round(w*dpr);
      tela.height = Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const abertura = emVoo ? curva(t,0,.24) * (1-curva(t,.72,1)) : 0;
    const travessia = curva(t,.22,.76);
    const peso = emVoo ? curva(t,0,.09)*(1-curva(t,.91,1)) : 0;
    mapa.dataset.cena = emVoo ? 'viagem' : viagem ? 'fluxo' : cena;
    mapa.style.setProperty('--voo',peso);
    const raio = astros[0].offsetWidth*.216;
    const metade = w*.28;
    const zoom = 1 + abertura*(Math.min(2.55,h*.275/raio)-1);
    const foco = metade*(2*travessia-1)*abertura*.86;
    const arco = Math.sin(travessia*Math.PI);
    const focal = h/(2*Math.tan(Math.PI/10));
    vista.aspect = w/h;
    vista.position.set(foco, h*(-.02 + abertura*(.023+.028*arco)), focal/zoom);
    vista.updateProjectionMatrix();
    const centro = w/2-foco*zoom;
    const y = h/2+vista.position.y*zoom;
    const x1 = centro-metade*zoom, x2 = centro+metade*zoom;
    ctx.globalCompositeOperation = 'lighter';
    if (emVoo) {
      for (const [a,b,z,f] of estrelas) {
        const escala = 1/(1/zoom+z);
        const x = w/2+(a*w*1.6-foco)*escala;
        const py = h/2+(b*h*1.6+vista.position.y)*escala;
        ctx.globalAlpha = peso*(.28+.55*Math.abs(Math.cos(f)));
        ctx.fillStyle = f>3 ? '#e0d4ff' : '#9deaff';
        ctx.fillRect(x,py,escala*(1+arco*3),escala);
      }
      luz(x1,y,raio*zoom*1.9,'#bd78ff',peso*.64);
      luz(x2,y,raio*zoom*1.9,'#81baff',peso*.64);
    }
    // Duas ondas convergem no centro. No descarte cada partícula segue
    // a tangente da espiral, perde velocidade e desaparece no espaço.
    const fechar = aprovado ? curva(t,.04,.78) : 0;
    const dispersar = !viagem && !aprovado;
    const amplitude = Math.min(30,h*.056);
    const brilho = viagem ? .42+.58*peso : 1;
    if (aprovado) mapa.style.setProperty('--uniao',curva(t,.66,.86));
    if (viagem) trajeto.tempo = ms;
    const tempo = trajeto.tempo ?? 0;
    for (const { u, fase, v, k } of nuvem) {
      const s = (u + tempo*.00012*(v>.5 ? 1 : -1)+1)%1;
      const onda = Math.sin(Math.PI*s);
      const ang = s*tau*1.65 + fase*.38 + (v>.5 ? Math.PI : 0) + tempo*.0024 + (viagem ? 0 : t*4);
      const r = amplitude*(.32+v*.9)*onda;
      const soltar = dispersar ? Math.max(0,t-.14*k) : 0;
      const deslocamento = (1-Math.exp(-2.3*soltar))*h*(.1+.42*v);
      const progresso = aprovado ? curva(t,.02+.52*Math.min(s,1-s),.48+.58*Math.min(s,1-s)) : 0;
      const z = Math.sin(ang)*r*(1-progresso) + Math.cos(fase)*deslocamento*.36;
      const escala = focal/(vista.position.z-z);
      const x = w/2+((s*2-1)*metade-foco+Math.cos(fase)*deslocamento*.62)*escala;
      const py = h/2+(vista.position.y+Math.cos(ang)*r*(1-progresso)+Math.sin(fase)*deslocamento)*escala;
      const cor = aprovado ? (k>.4?'#a9faff':'#f5fcff') : k>.67?'#a5eaff':k>.32?'#d4a2ff':'#fff2e5';
      const alpha = brilho*(.24+.74*k)*onda*(1-curva(soltar,.08,.86))*(1-curva(fechar,.9,1));
      const tam = (.48+1.05*k*k)*escala;
      if (k>.68) luz(x,py,tam*5,cor,alpha*.44);
      ctx.fillStyle = cor;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x,py,tam,0,tau);
      ctx.fill();
    }
    if (aprovado) {
      const avanco = metade*fechar;
      for (const [x,dir] of [[x1,1],[x2,-1]]) {
        ctx.globalAlpha = 1-curva(t,.72,1);
        ctx.strokeStyle = '#bfffff';
        ctx.shadowColor = '#4ddfff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+dir*avanco,y); ctx.stroke();
        ctx.shadowBlur = 0;
        luz(x+dir*avanco,y,25,'#8fffff',1-t);
      }
      const pulso = curva(t,.54,.72)*(1-curva(t,.72,1));
      luz(centro,y,75,'#98eaff',pulso);
      luz(centro,y,24,'#ffffff',pulso);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (emVoo) {
      const corpos = astros.map((canvas,i)=>({
        canvas, x:i ? metade : -metade, escala:raio*2, giro:abertura*(.25+.6*travessia),
      }));
      ctx.globalAlpha = peso;
      if (!projetar(ctx,vista,corpos,w,h)) return limpar();
      ctx.font = 'bold 16px Manrope, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f9f5ff';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6;
      astros.forEach((canvas,i)=>{
        const x = i ? x2 : x1;
        ctx.globalAlpha = peso*(1-curva(Math.abs(x-w/2),w*.28,w*.46));
        ctx.fillText(canvas.nextElementSibling.textContent,x,Math.min(h-23,y+raio*zoom+37),w*.42);
      });
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }
  frame = requestAnimationFrame(animar);
  return limpar;
}
