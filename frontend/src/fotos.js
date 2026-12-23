import { LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, NoColorSpace, Texture } from 'three';
import m74 from '../../outputs/oficina-v3/ceu/m74.webp?inline';
import ofiuco from '../../outputs/oficina-v3/ceu/ofiuco.webp?inline';

// As fotos vão embutidas porque o navegador bloqueia texturas de file://.
// O mesmo pacote serve ao arquivo aberto direto, ao servidor e ao Android.
const imagens = new Map();
function carregar(src) {
  if (!imagens.has(src)) {
    const imagem = new Image();
    imagem.src = src;
    imagens.set(src, imagem.decode().then(() => imagem));
  }
  return imagens.get(src);
}

export function criarFotos(aoCarregar) {
  const pronta = { value: 0 };
  let descartada = false;
  const textura = () => {
    const t = new Texture();
    t.colorSpace = NoColorSpace;
    t.wrapS = t.wrapT = MirroredRepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = 8;
    return t;
  };
  const fotos = { m74: textura(), ofiuco: textura() };
  Promise.all([carregar(m74), carregar(ofiuco)]).then(([a, b]) => {
    if (descartada) return;
    fotos.m74.image = a;
    fotos.ofiuco.image = b;
    fotos.m74.needsUpdate = fotos.ofiuco.needsUpdate = true;
    pronta.value = 1;
    aoCarregar?.();
  }).catch(erro => console.warn('Usando o céu sem fotografias.', erro));
  return {
    ...fotos, pronta,
    descartar() { descartada = true; fotos.m74.dispose(); fotos.ofiuco.dispose(); },
  };
}
