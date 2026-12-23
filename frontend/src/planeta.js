import { BackSide, FrontSide, Vector3, Vector4, DoubleSide, Group, Mesh, RingGeometry, ShaderMaterial, SphereGeometry } from 'three';
import { filmeGLSL, ruidoGLSL } from './luz.js';

// A superfície é calculada no espaço da esfera. A luz fica no espaço da câmera,
// inclusive quando o gesto gira o planeta sob o ponto iluminado.
const vertice = `
  varying vec3 local, normalVista, olho;
  void main() {
    local = position;
    normalVista = normalMatrix * normal;
    vec4 p = modelViewMatrix * vec4(position, 1.);
    olho = -p.xyz;
    gl_Position = projectionMatrix * p;
  }`;

const comum = `
  varying vec3 local, normalVista, olho;
  uniform mat3 normalMatrix;
  uniform vec3 sol, corSol, tinta, tintaB, eixoAnel;
  uniform vec4 clima; // mar, gelo, aridez, crateras
  uniform float semente, tempo, vento, ar, quente, progresso, cobertura, trama, luzesAtivas, frio, aurora, heranca, frente;
  uniform int gasoso, oitavas;
  ${ruidoGLSL}
  ${filmeGLSL}
  const float anelDentro = 1.26, anelFora = 2.14;

  // Faixas em três escalas, com a divisão de Cassini e um anel interno ralo.
  float densidadeDoAnel(float r, float fino) {
    float n = .46*ruido(vec3(r*13.,semente,1.)) + .30*ruido(vec3(r*47.,semente,5.))
      + .24*mix(.5, ruido(vec3(r*163.,semente,9.)), fino);
    float d = smoothstep(.20,.74,n) * smoothstep(0.,.05,r) * (1.-smoothstep(.95,1.,r));
    d *= 1. - .94*smoothstep(.605,.620,r)*(1.-smoothstep(.675,.69,r));
    return d * mix(.22,1.,smoothstep(.15,.25,r));
  }
  // Na fusão, cada região herda a cor de uma das origens.
  vec3 corLocal(vec3 p) {
    if (heranca < .5) return paraLinear(tinta);
    return mix(paraLinear(tinta), paraLinear(tintaB), smoothstep(.40,.60,fractal(p*1.5+semente+31.,3)));
  }
  // Cortinas em volta do polo magnético. O verde fica embaixo e o violeta em cima.
  vec3 luzPolar(vec3 p, float noite) {
    if (aurora <= 0.) return vec3(0.);
    vec3 polo = normalize(vec3(.22,.95,.14));
    float lat = abs(dot(p,polo));
    float onda = .035*(ruido(vec3(p.xz*4.,tempo*.10))-.5);
    float faixa = exp(-pow((lat-.845+onda)/.040,2.)) + .5*exp(-pow((lat-.90+onda)/.060,2.));
    float fios = .35 + 1.3*pow(fractal(vec3(p.xz*9.,tempo*.16),3),1.6)*2.;
    vec3 cor = mix(vec3(.10,1.,.42), vec3(.52,.20,1.), smoothstep(.85,.95,lat));
    return cor * faixa * fios * aurora * mix(.16,1.,noite);
  }
  float nuvens(vec3 p) {
    // Frentes largas decidem onde há nuvens. A turbulência rasga as bordas.
    vec3 q = vec3(p.x, p.y*1.7, p.z)*trama + semente*1.7;
    // A dobra usa só oitavas largas. Com as finas, a nuvem vira pelo penteado.
    float dobra = fractal(q*.9 + 5., 2);
    float frente = fractal(q + 1.2*dobra, 4);
    vec3 giro = vec3(dobra, -dobra, .5*dobra)*1.6;
    float s = fractal(q*2.4 + giro + vec3(0.,tempo*.006,0.), oitavas);
    float fios = fractal(q*8.5 + giro + 3., oitavas);
    return smoothstep(.55,.80, .62*s + .30*fios + .95*(frente-.5) + .10 + .40*(cobertura-.5));
  }
`;

const superficie = `
  ${comum}
  // Bacias rasas com a borda erguida. Só as células vizinhas podem alcançar o ponto.
  float crateras(vec3 p) {
    vec3 i = floor(p - .5);
    float h = 0.;
    for (int k = 0; k < 8; k++) {
      vec3 c = i + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
      vec3 s = hash3(c);
      float raio = .14 + .27*s.x*s.x;
      float u = distance(p, c + .5 + (s - .5)*.42) / raio;
      h += (min(0., u*u-1.)*.62 + .36*exp(-14.*(u-1.)*(u-1.))) * raio;
    }
    return h;
  }
  float terreno(vec3 p) {
    vec3 q = p*1.75 + semente;
    float dobra = fractal(q*1.4 + 7., 3);
    float base = fractal(q + 1.3*dobra, oitavas);
    float serra = 1. - abs(2.*fractal(q*2.7 + 1.7*dobra, oitavas) - 1.);
    float h = base + .17*(serra-.55)*smoothstep(.45,.62,base);
    // Dunas longas nos desertos e fendas nas crostas de gelo.
    if (clima.z > .3) h += clima.z*(1.-clima.w)*.020*sin(38.*(p.x+.5*p.y) + 16.*dobra)*smoothstep(.56,.40,base);
    if (clima.y > .5) h -= .10*smoothstep(.5,1.,clima.y)*(1.-smoothstep(0.,.075,abs(fractal(q*1.9 + 2.2*dobra, oitavas)-.47)));
    if (clima.w > .02) h = mix(h, .62*base + .13, min(1.,clima.w*1.2))
      + clima.w*(.50*crateras(p*3.1+semente) + .30*crateras(p*7.3+semente) + .13*crateras(p*15.+semente));
    return h;
  }

  // Correntes de velocidades diferentes por latitude, com vórtices entre elas.
  vec3 atmosferaGasosa(vec3 p) {
    float corrente = ruido(vec3(p.y*8.+semente, semente, 2.)) - .5;
    float a = corrente*2.1 + tempo*.035*corrente;
    vec3 g = vec3(cos(a)*p.x - sin(a)*p.z, p.y, sin(a)*p.x + cos(a)*p.z);
    vec3 q = vec3(g.x*2.1, g.y*8.5, g.z*2.1) + semente;
    float t1 = fractal(q, oitavas);
    float t2 = fractal(q*vec3(2.1,1.5,2.1) + 3.1*t1, oitavas);
    float lat = p.y + .085*(t1-.5) + .062*(t2-.5);
    // Uma tempestade oval gira contra as faixas vizinhas.
    float lon = semente*2.4;
    vec3 centro = normalize(vec3(cos(lon), -.42, sin(lon)));
    vec3 leste = normalize(vec3(-centro.z, 0., centro.x));
    vec2 d = vec2(dot(p-centro,leste), (p.y-centro.y)*1.75) / .25;
    float r = length(d), lado = step(0.,dot(p,centro));
    lat += lado * .10 * exp(-r*r) * sin(7.*r - 2.2*atan(d.y,d.x) - tempo*.22);
    float faixa = .50*ruido(vec3(lat*6.5+semente*.37,3.,semente)) + .31*ruido(vec3(lat*17.,8.,semente))
      + .19*ruido(vec3(lat*43.,1.,semente));
    vec3 base = corLocal(p);
    vec3 creme = mix(base, vec3(.80,.70,.57), .74);
    vec3 fundo = base*base*.40 + vec3(.050,.026,.017);
    vec3 cor = mix(fundo, mix(base*.62,vec3(.42,.30,.21),.30), smoothstep(.30,.50,faixa));
    cor = mix(cor, creme, smoothstep(.48,.70,faixa + .17*(t2-.5)));
    cor = mix(cor, cor*.55+base*.10, smoothstep(.52,.80,t2)*.62);
    vec3 olhoTempestade = mix(vec3(.62,.21,.10), creme, .30+.36*t2);
    cor = mix(cor, olhoTempestade, lado*(1.-smoothstep(.45,1.0,r))*.80);
    return cor * mix(1.,.55,smoothstep(.55,.98,abs(p.y)));
  }

  void main() {
    vec3 p = normalize(local), v = normalize(olho);
    vec3 esfera = normalize(normalVista);
    vec3 solLocal = normalize(transpose(normalMatrix) * sol);
    float claro = dot(esfera, sol);
    vec3 base = corLocal(p);
    vec3 n = esfera, cor;
    float espelho = 0., aspereza = 110., luzes = 0.;
    float px = length(dFdx(p));
    if (gasoso == 1) {
      cor = atmosferaGasosa(p);
      // Cidades flutuantes acompanham as faixas de vento mais calmas.
      float faixas = smoothstep(.55,.75,ruido(vec3(p.y*9.+semente,2.,semente)));
      luzes = .75*faixas*smoothstep(.60,.90,ruido(p*30.+semente))*mix(.45,pow(ruido(p*120.),4.)*5.,smoothstep(.016,.004,px));
    } else {
      // O passo acompanha o pixel. De longe o relevo fino some sem cintilar.
      float passo = clamp(1.3*px, .0009, .02);
      vec3 t = normalize(cross(p, vec3(.13,.97,.21))), b = cross(p, t);
      float h = terreno(p);
      vec3 declive = (t*(terreno(normalize(p+t*passo))-h) + b*(terreno(normalize(p+b*passo))-h)) / passo;
      float manchas = fractal(p*5.3 + semente*2., oitavas);
      float nivel = clima.x > .01 ? mix(.30,.695,clima.x) : -1.;
      float terra = smoothstep(-.002,.005,h-nivel);
      float altura = clamp((h-max(nivel,.36))*5.5,0.,1.);

      // Mares de cor quente parecem lava. Nesses mundos, a cor do astro fica na terra.
      float frios = smoothstep(-.16,.22,base.b-base.r);
      vec3 costa = mix(vec3(.30,.21,.12), base*.42, .34);
      vec3 mata = mix(vec3(.060,.105,.038), base*.24, .42);
      vec3 areia = mix(vec3(.56,.31,.15), base*.62, .36);
      vec3 planalto = mix(vec3(.24,.105,.055), base*.26, .34);
      vec3 chao = mix(mata, costa, smoothstep(.38,.62,manchas + .32*abs(p.y) - .10));
      chao = mix(chao, base*mix(.34,.80,manchas), .52*(1.-frios)*(1.-clima.z));
      chao = mix(chao, mix(planalto, areia, smoothstep(.62,.40,h + .30*(manchas-.5))), clima.z);
      chao = mix(chao, mix(vec3(.21,.165,.13),planalto,clima.z*.6), smoothstep(.36,.72,altura)*(1.-.45*clima.z));
      vec3 regolito = mix(mix(vec3(.085,.070,.062), base*.20, .52), mix(vec3(.44,.36,.29), base*.74, .40),
        smoothstep(.27,.66,manchas + .55*(h-.30)));
      chao = mix(chao, regolito, smoothstep(.12,.70,clima.w));

      // O gelo desce dos polos conforme o frio. Ideias paradas ganham um pouco.
      float neve = clamp(clima.y + .20*frio, 0., 1.);
      float gelo = neve < .01 ? 0. : smoothstep(-.035,.045,abs(p.y) + .15*(manchas-.5) + .10*altura - mix(1.02,-.20,neve));
      vec3 branco = mix(vec3(.54,.61,.69), base*.8, .20);
      vec3 fenda = mix(base*base*.34, vec3(.05,.13,.22), .34);
      vec3 crosta = mix(fenda, branco, smoothstep(.27,.43,h));
      crosta = mix(crosta, base*.55, .46*smoothstep(.46,.66,manchas)*smoothstep(.5,1.,neve));
      chao = mix(chao, crosta, gelo);
      chao = mix(chao, vec3(.60,.65,.71), smoothstep(.78,.98,altura + .12*manchas)*(1.-clima.z)*(1.-clima.w));

      vec3 raso = mix(vec3(.05,.36,.46), mix(base,vec3(.10,.46,.50),.28), .30+.70*frios);
      vec3 mar = mix(raso*raso*.13 + vec3(.004,.011,.030), raso*.46, smoothstep(-.050,.002,h-nivel));
      mar = mix(mar, crosta, gelo*.92);
      cor = mix(mar, chao, terra);
      espelho = max((1.-terra)*(1.-gelo), .16*gelo);
      aspereza = mix(110., 26., gelo);
      n = normalize(normalMatrix * (p - declive*.17*max(terra,gelo*.6)));

      // Regiões povoadas, cidades e ruas. De longe, só a média das ruas é visível.
      float regiao = smoothstep(.44,.68,fractal(p*6.5+semente,4)) * smoothstep(1.,.1,altura);
      float cidades = smoothstep(.56,.92,ruido(p*34.+semente));
      float ruas = pow(ruido(p*150.),4.)*4.5;
      luzes = terra*(1.-.8*gelo)*regiao*mix(.42*cidades, cidades*(.10+ruas)+.14*ruas*ruas, smoothstep(.016,.004,px));
    }
    // Um mundo parado perde saturação e luz aos poucos, sem ficar ilegível.
    cor = mix(cor, vec3(dot(cor,vec3(.3,.55,.15)))*vec3(.86,.95,1.08), frio*.62) * (1.-.46*frio);
    vec3 luz = corSol * (gasoso == 1 ? 2.35 : 2.7);
    // Com atmosfera, a penumbra avança alguns graus além da linha do dia.
    float dia = smoothstep(-.10*ar,.10+.10*ar,claro);
    float direta = max(dot(n,sol),0.) * dia;
    if (gasoso == 1) direta = pow(max(claro*.94+.06,0.), .86);
    if (cobertura > .02) {
      float s = sin(-vento), c = cos(-vento);
      vec3 q = normalize(p + solLocal*.022);
      direta *= 1. - .62*nuvens(vec3(c*q.x + s*q.z, q.y, c*q.z - s*q.x));
    }
    if (progresso >= 0.) {
      // Sombra projetada pelas faixas do anel sobre as nuvens.
      float s = -dot(esfera,eixoAnel) / (dot(sol,eixoAnel) + 1e-4);
      float r = (length(esfera + sol*s) - anelDentro) / (anelFora-anelDentro);
      if (s > 0. && r > 0. && r < 1.) direta *= 1. - .80*densidadeDoAnel(r, 0.);
    }
    vec3 finalCor = cor * luz * direta;
    float nv = max(dot(esfera,v),0.);
    vec3 meio = normalize(sol + v);
    float fresnel = .03 + .97*pow(1.-max(dot(v,meio),0.),5.);
    finalCor += luz * espelho * dia * (fresnel*2.0 + .10) * pow(max(dot(n,meio),0.), aspereza) * 2.0;
    // Pouca luz refletida revela o lado noturno sem achatar o volume.
    finalCor += cor * (vec3(.012,.013,.022) + base*.012);
    finalCor += vec3(1.,.60,.24) * luzes * luzesAtivas * 1.7 * smoothstep(.06,-.16,claro);
    finalCor += luzPolar(p, smoothstep(.12,-.20,claro)) * .75;
    if (quente > 0.) {
      float crosta = fractal(p*4.2 + semente, 5);
      // Crosta escura com rachaduras acesas. Quanto mais quente, mais larga a rachadura.
      float rachadura = smoothstep(.012+.060*quente,0.,abs(crosta-.5));
      vec3 lava = mix(vec3(.20,.014,.003), vec3(1.,.40,.09), rachadura) * (.40+1.25*quente)
        + vec3(.85,.20,.035)*quente*quente*.55*smoothstep(.72,.30,crosta);
      // No impacto, a rocha derrete a partir do ponto atingido.
      float onda = 1.-esfera.z + .30*(crosta-.5);
      float fusao = quente * smoothstep(frente+.05,frente-.12,onda);
      finalCor = mix(finalCor, lava*(.35+.65*nv), fusao*mix(1.,smoothstep(.58,.36,crosta),1.-fusao));
      finalCor += vec3(1.,.62,.28) * 2.2 * quente * exp(-pow((onda-frente)*11.,2.)) * step(frente,2.);
    }
    // O ar espalha azul no limbo iluminado e avermelha a linha do crepúsculo.
    vec3 ceu = mix(vec3(.26,.50,1.), base, .46);
    float limbo = pow(1.-nv, 2.7);
    finalCor += ar * luz * ceu * limbo * .30 * smoothstep(-.22,.45,claro);
    finalCor += ar * luz * vec3(1.,.38,.16) * .030 * exp(-pow((claro-.02)*8.,2.)) * (.35+limbo);
    gl_FragColor = vec4(filme(finalCor) + grao(gl_FragCoord.xy), 1.);
  }`;

const aneis = `
  ${comum}
  void main() {
    float raio = length(local.xy);
    if (raio > anelFora) {
      // O progresso do projeto é uma órbita de luz por fora dos anéis.
      float px = fwidth(raio);
      float fio = 1.-smoothstep(.007,.007+px*1.4,abs(raio-2.215));
      float a = atan(local.y,local.x)/6.2831853+.5;
      float feito = step(a,progresso);
      float ponta = progresso > .999 ? 0. : 1.-smoothstep(.022,.022+px*1.5,length(vec2((a-progresso)*13.9,raio-2.215)));
      vec3 brilho = progresso > .999 ? vec3(1.,.86,.56) : mix(tinta,vec3(1.),.28);
      if (progresso <= 0.) discard;
      gl_FragColor = vec4(mix(brilho,vec3(1.),ponta), max(ponta, fio*mix(.16,1.,feito)));
      return;
    }
    float r = (raio - anelDentro) / (anelFora-anelDentro);
    float fino = 1. - smoothstep(.0025,.011,fwidth(r));
    float d = densidadeDoAnel(r, fino);
    vec3 ponto = normalize(normalMatrix * local) * raio;
    // A sombra cilíndrica do planeta tem uma borda macia.
    float atras = max(0., dot(-ponto,sol));
    float sombra = mix(1., smoothstep(.955,1.035,length(ponto + sol*atras)), step(.001,atras));
    vec3 v = normalize(olho);
    float espalha = .72 + .85*pow(max(dot(-v,sol),0.),6.) + .32*abs(dot(eixoAnel,sol));
    vec3 cor = mix(paraLinear(tinta), vec3(.93,.82,.69), .40 + .36*ruido(vec3(r*21.,semente,3.)));
    cor *= corSol * 1.75 * espalha * (.012 + sombra) * (.45 + .55*d);
    gl_FragColor = vec4(filme(cor) + grao(gl_FragCoord.xy), d*.93);
  }`;

const camadaDeNuvens = `
  ${comum}
  void main() {
    vec3 p = normalize(local);
    vec3 n = normalize(normalVista);
    vec3 solLocal = normalize(transpose(normalMatrix) * sol);
    float densidade = nuvens(p);
    if (densidade < .004) discard;
    // Uma segunda amostra na direção da luz dá espessura às bordas.
    float espessura = nuvens(normalize(p + solLocal*.030));
    float claro = dot(n, sol);
    float luz = max(claro*.93+.07,0.) * smoothstep(-.14,.20,claro) * mix(1.,.50,espessura*densidade);
    vec3 cor = corSol * 2.5 * luz * vec3(.84,.87,.92) + vec3(.003,.004,.008);
    cor += corSol * vec3(1.,.42,.20) * .13 * exp(-pow((claro-.05)*7.,2.));
    float borda = smoothstep(.02,.30,dot(n,normalize(olho)));
    gl_FragColor = vec4(filme(cor), densidade * .94 * borda);
  }`;

// O brilho depende da menor distância entre o raio da câmera e o planeta.
const casca = 1.16;
const atmosfera = `
  ${comum}
  void main() {
    vec3 n = normalize(normalVista), v = normalize(olho);
    float c = dot(n,v);
    float altura = max(0., ${casca.toFixed(2)}*sqrt(max(0.,1.-c*c)) - 1.);
    float ralo = 1. - smoothstep(${(casca - 1.05).toFixed(2)}, ${(casca - 1).toFixed(2)}, altura);
    float denso = exp(-altura/.026) + .16*exp(-altura/.065);
    float claro = dot(normalize(n-v*c), sol);
    vec3 ceu = mix(vec3(.24,.49,1.), paraLinear(tinta), .44);
    vec3 cor = mix(vec3(1.,.52,.28), ceu, smoothstep(-.10,.26,claro));
    float dia = smoothstep(-.34,.62,claro);
    float a = ar * (1.-.55*frio) * ralo * denso * (.025 + dia);
    vec3 brilho = filme(cor * corSol * 1.9) * min(1., a*.86);
    // A aurora também aparece de perfil, acima do limbo.
    vec3 polar = filme(luzPolar(normalize(local), 1.-dia) * exp(-altura/.045) * ralo * 1.1);
    float cobre = max(min(1., a*.86), max(polar.r,max(polar.g,polar.b)));
    gl_FragColor = vec4((brilho + polar)/max(cobre,.001), cobre);
  }`;

const satelite = `
  ${comum}
  float bacias(vec3 p) {
    vec3 i = floor(p - .5);
    float h = 0.;
    for (int k = 0; k < 8; k++) {
      vec3 c = i + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
      vec3 s = hash3(c);
      float raio = .16 + .26*s.x;
      float u = distance(p, c + .5 + (s - .5)*.42) / raio;
      h += (min(0., u*u-1.)*.62 + .34*exp(-13.*(u-1.)*(u-1.))) * raio;
    }
    return h;
  }
  float altura(vec3 p) { return .5*fractal(p*3.,4) + .55*bacias(p*2.6) + .28*bacias(p*6.1+4.); }
  void main() {
    vec3 p = normalize(local);
    float passo = clamp(1.3*length(dFdx(p)), .003, .05);
    vec3 t = normalize(cross(p, vec3(.13,.97,.21))), b = cross(p, t);
    float h = altura(p);
    vec3 declive = (t*(altura(p+t*passo)-h) + b*(altura(p+b*passo)-h)) / passo;
    // De longe a lua tem poucos pixels e o relevo viraria serrilhado.
    float perto = 1.-smoothstep(.04,.22,length(dFdx(p)));
    vec3 n = normalize(normalMatrix * (p - declive*.18*perto));
    vec3 cor = mix(vec3(.075,.071,.076), vec3(.40,.37,.33), smoothstep(.18,.50,fractal(p*2.2+1.,4)+.3*(h-.2)));
    float luz = max(0.,dot(n,sol)) * smoothstep(-.02,.06,dot(normalize(normalVista),sol));
    gl_FragColor = vec4(filme(cor * corSol * (3.6*luz + .014)), 1.);
  }`;

const rotas = [[2.02, .31, .96], [1.79, -.43, .64], [1.58, .12, 1.28], [2.14, -.20, .52], [1.68, .52, .84], [1.92, -.62, .73]];

export function criarPlaneta() {
  const grupo = new Group();
  const uniforms = {
    sol: { value: new Vector3() }, corSol: { value: new Vector3(1, .93, .84) }, tinta: { value: null }, tintaB: { value: null },
    clima: { value: new Vector4(.5, .26, .22, 0) }, gasoso: { value: 0 }, heranca: { value: 0 },
    luzesAtivas: { value: 0 }, frio: { value: 0 }, aurora: { value: 0 },
    eixoAnel: { value: new Vector3(0, 1, 0) }, semente: { value: 0 }, tempo: { value: 0 },
    vento: { value: 0 }, ar: { value: 1 }, quente: { value: 0 }, frente: { value: 9 }, progresso: { value: -1 }, cobertura: { value: .5 },
    trama: { value: 2.3 }, oitavas: { value: 6 },
  };
  const geometria = new SphereGeometry(1, 96, 64), simples = new SphereGeometry(1, 40, 28);
  const camada = (fragmentShader, raio = 1, opcoes = {}, forma = geometria) => {
    const malha = new Mesh(forma, new ShaderMaterial({ vertexShader: vertice, fragmentShader, uniforms, ...opcoes }));
    malha.scale.setScalar(raio);
    return malha;
  };
  const vidro = { transparent: true, depthWrite: false };
  const esfera = camada(superficie);
  const gas = camada(atmosfera, casca, { ...vidro, side: BackSide });
  const vapor = camada(camadaDeNuvens, 1.012, { ...vidro, side: FrontSide });
  vapor.renderOrder = 1;
  const lua = camada(satelite, 1, {}, simples);
  const luas = [lua, ...rotas.slice(1).map(() => lua.clone())];
  const anel = new Mesh(new RingGeometry(1.26, 2.27, 220), new ShaderMaterial({
    vertexShader: vertice, fragmentShader: aneis, uniforms, side: DoubleSide, ...vidro,
  }));
  anel.rotation.x = -1.23;
  anel.renderOrder = 2;
  grupo.add(esfera, gas, vapor, anel, ...luas);

  // Cada mundo é uma configuração dos mesmos materiais e geometrias.
  function configurar(g, e, cores) {
    const u = uniforms;
    const [mar, gelo, aridez, crateras, ar, nuvem] = g.clima;
    u.clima.value.set(mar, gelo, aridez, crateras);
    u.gasoso.value = Number(g.gasoso);
    u.tinta.value = cores[0];
    u.tintaB.value = cores[1];
    u.heranca.value = Number(g.heranca > 0 && g.cores[0] !== g.cores[1]);
    u.semente.value = g.semente;
    u.luzesAtivas.value = e.luzes;
    u.frio.value = e.frio;
    u.aurora.value = e.aurora;
    u.ar.value = ar * (1 - .55 * e.frio);
    u.cobertura.value = nuvem;
    u.progresso.value = g.anel ? e.progresso : -1;
    anel.visible = g.anel;
    vapor.visible = nuvem > .02;
    gas.visible = ar > .15;
  }
  // A profundidade da órbita permite que cada lua passe atrás da esfera.
  function orbitar(grupos, id, t) {
    luas.forEach((l, i) => {
      l.visible = i < grupos.length;
      if (!l.visible) return;
      const [r, inclinacao, ritmo] = rotas[i];
      const a = id * 2.31 + i * 2.6 + t * ritmo;
      l.scale.setScalar((i ? .088 : .118) * Math.min(1.7, Math.cbrt(grupos[i])));
      l.position.set(r*Math.cos(a), r*Math.sin(a)*Math.sin(inclinacao), r*Math.sin(a)*Math.cos(inclinacao));
      l.rotation.y = a;
    });
  }
  return { grupo, esfera, anel, vapor, gas, luas, uniforms, configurar, orbitar };
}
