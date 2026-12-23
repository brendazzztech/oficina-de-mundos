import { MathUtils } from 'three';

const suave = MathUtils.smootherstep;
const limitar = n => MathUtils.clamp(n, 0, 1);
const pico = (t, centro, largura) => Math.exp(-(((t - centro) / largura) ** 2));
const lote = n => Math.min(1, 2 / Math.sqrt(n));

// Cada cena desenha um instante. As cenas dividem os modelos, os materiais e o
// contexto do mapa, e nenhuma altera o universo: os dados já foram gravados.
export function criarCenas(m) {
  const { motor, camera, planeta, abismo, galaxia, supernova, meteoro, tunel } = m;
  const corpo = planeta.grupo;

  function quadroInteiro(malha, tempo, tinta) {
    const u = malha.material.uniforms;
    u.tempo.value = tempo;
    u.aspecto.value = camera.aspect;
    u.tinta.value = tinta;
    motor.render(malha, camera);
  }
  function mundo(modelo, t, { escala = 1, x = 0, y = 0, z = 0, quente = 0, giro, claridade = 1 } = {}) {
    m.configurarPlaneta(modelo, t);
    planeta.uniforms.corSol.value.multiplyScalar(claridade);
    planeta.uniforms.quente.value = quente;
    corpo.position.set(x, y, z);
    if (giro !== undefined) corpo.rotation.z = giro;
    corpo.scale.multiplyScalar(escala);
    motor.render(corpo, camera);
    planeta.uniforms.quente.value = 0;
    corpo.position.set(0, 0, 0);
  }
  const porte = modelo => modelo.mundo.genoma.anel ? .55 : .79;

  return {
    nascimento: {
      duracao: 2400, rotulo: 'Nascimento de astro',
      desenhar(t, [modelo], janela) {
        janela.style.setProperty('--claridade', pico(t, .57, .088) * .55);
        const formar = suave(t, .16, .74);
        if (modelo.tipo === 'galaxia') {
          m.configurarGalaxia(modelo, t * 9, .55, m.tamanho() / 330);
          galaxia.scale.setScalar(.005 + .62 * formar);
          motor.render(galaxia, camera);
          galaxia.scale.setScalar(1);
        } else {
          // O mundo nasce em fusão e esfria até revelar a superfície.
          mundo(modelo, t, { escala: .005 + porte(modelo) * formar, quente: 1 - suave(t, .42, .86) });
        }
        m.poeira(1, t, modelo.tinta);
      },
    },
    meteoro: {
      duracao: 3100, rotulo: 'Nova ideia chegando',
      desenhar(t, [modelo], janela) {
        const impacto = .43;
        janela.style.setProperty('--claridade', pico(t, impacto + .012, .034) * .85);
        const formar = suave(t, impacto - .01, .74);
        if (t < impacto) {
          // Um mundo escuro, com o ar fino em volta. Ele acende quando o corpo entra.
          m.configurarPlaneta(modelo, t);
          const { gas, uniforms: u } = planeta;
          const luz = u.corSol.value.clone();
          corpo.scale.multiplyScalar(porte(modelo));
          gas.visible = false;
          u.corSol.value.multiplyScalar(.035);
          motor.render(corpo, camera);
          gas.visible = true;
          planeta.esfera.visible = planeta.vapor.visible = false;
          u.ar.value = Math.max(.5, u.ar.value) * suave(t, 0, .2) * (.34 + .6 * suave(t, .30, impacto));
          u.corSol.value.copy(luz);
          motor.render(corpo, camera);
          planeta.esfera.visible = true;
          meteoro.material.uniforms.chama.value = 1;
          quadroInteiro(meteoro, (t / impacto) ** 1.5, modelo.tinta);
        } else {
          const tremor = .012 * Math.exp(-(t - impacto) * 22);
          planeta.uniforms.frente.value = 1.6 * suave(t, impacto - .02, .70);
          mundo(modelo, t, {
            escala: porte(modelo), quente: 1 - suave(t, .56, .84), claridade: .035 + .965 * formar,
            x: tremor * Math.sin(t * 310), y: tremor * Math.cos(t * 270),
          });
          planeta.uniforms.frente.value = 9;
          m.poeira(3, (t - impacto) / (1 - impacto), m.fogo, .05);
        }
      },
    },
    absorcao: {
      duracao: 2900, rotulo: 'Absorção pelo Buraco Negro',
      desenhar(t, modelos, janela) {
        const pulso = pico(t, .80, .088);
        janela.style.setProperty('--claridade', pulso * .55);
        m.configurarAbismo(4 * t, pulso * .48);
        motor.render(abismo, camera);
        const n = modelos.length;
        // O mesmo modelo é reposicionado a cada desenho, inclusive para lotes.
        modelos.forEach((modelo, i) => {
          const u = limitar((t - .085 * i / n) / .81);
          const fase = 2.65 + i * 2 * Math.PI / n;
          // A poeira arrancada segue a mesma espiral, com atraso.
          if (i < 6) m.poeira(4, u, m.brasa(modelo.tinta, u), 0, fase);
          if (u >= .999) return;
          const a = fase + 4.6 * u + 3.7 * u * u, r = .52 * (1 - u * u);
          const mare = suave(u, .55, .94);
          m.configurarPlaneta(modelo, t);
          planeta.uniforms.quente.value = .85 * suave(u, .46, .92);
          corpo.position.set(r * Math.cos(a), .82 * r * Math.sin(a), .22);
          corpo.rotation.z = .22 + mare * (a - 6.3);
          corpo.scale.multiplyScalar(.275 * (1 - u * u) * lote(n));
          corpo.scale.x *= 1 + mare * 1.75;
          corpo.scale.y *= 1 - mare * .65;
          motor.render(corpo, camera);
          planeta.uniforms.quente.value = 0;
          corpo.position.set(0, 0, 0);
        });
        m.poeira(2, t, m.fogo);
      },
    },
    retorno: {
      duracao: 2900, rotulo: 'Astro restaurado',
      desenhar(t, modelos, janela) {
        // A explosão roda ao contrário: o gás volta ao centro e devolve o astro.
        const centro = .47;
        janela.style.setProperty('--claridade', pico(t, centro, .042) * .95);
        if (t < centro) {
          m.configurarAbismo(3 - 3 * t, 0);
          abismo.scale.setScalar(1 - .9 * suave(t, .10, centro));
          motor.render(abismo, camera);
          abismo.scale.setScalar(1);
        }
        // O colapso acelera até o clarão, em vez de frear como a explosão.
        if (t < centro + .06) quadroInteiro(supernova, .78 - .64 * (t / centro) ** 2, modelos[0].tinta);
        const n = modelos.length, sair = suave(t, centro, .82);
        if (sair > 0) modelos.forEach((modelo, i) => {
          const a = i * 2 * Math.PI / n + 1.2 * sair, r = n > 1 ? .56 * sair : 0;
          mundo(modelo, t, {
            x: r * Math.cos(a) * 1.25, y: r * Math.sin(a) * .82, z: .1 * Math.sin(a),
            escala: (n > 1 ? .34 * lote(n) : porte(modelo)) * (.04 + .96 * sair), quente: 1 - suave(t, centro + .10, .88),
          });
        });
        if (t < centro) m.poeira(2, 1 - t / centro, m.fogo);
      },
    },
    supernova: {
      duracao: 3600, rotulo: 'Projeto concluído', legenda: 'Projeto concluído',
      desenhar(t, [modelo], janela) {
        quadroInteiro(supernova, t, modelo.tinta);
        // O planeta reaparece inteiro, iluminado de frente pelo remanescente.
        const volta = suave(t, .22, .52);
        if (t < .175 || volta > 0) mundo({ ...modelo, tempo: 3 * t }, t, {
          escala: .62 * (t < .175 ? 1 - .10 * suave(t, .05, .17) : .80 + .20 * volta),
        });
        janela.style.setProperty('--claridade', pico(t, .19, .035));
      },
    },
    fusao: {
      duracao: 3300, rotulo: 'Fusão de mundos', legenda: 'Novo mundo combinado', soUmNome: true,
      desenhar(t, [filho, a, b], janela) {
        const choque = .50;
        janela.style.setProperty('--claridade', pico(t, choque, .040) * .95);
        if (t < choque) {
          const u = t / choque, perto = u * u * u;
          [a, b].forEach((modelo, i) => {
            const ang = i * Math.PI + .25 + 5.2 * u * u, r = .66 * (1 - perto) + .03;
            mundo(modelo, t, {
              x: r * Math.cos(ang), y: r * Math.sin(ang) * .52, z: .35 * Math.sin(ang),
              escala: .46, quente: .9 * suave(u, .70, 1),
            });
            m.poeira(5, u, modelo.tinta, 0, i * Math.PI);
          });
        } else {
          const formar = suave(t, choque, .80);
          mundo(filho, t, { escala: porte(filho) * (.52 + .48 * formar), quente: 1 - suave(t, choque + .10, .90) });
          m.poeira(3, (t - choque) / (1 - choque), filho.tinta, .16);
        }
      },
    },
    atalho: {
      duracao: 2100, rotulo: 'Atravessando o atalho', legenda: 'Atalho para', opaca: true,
      desenhar(t, [de, para]) {
        tunel.material.uniforms.destino.value = para.tinta;
        quadroInteiro(tunel, t, de.tinta);
      },
    },
  };
}
