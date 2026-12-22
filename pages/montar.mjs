// Publica só a apresentação, o aplicativo estático e seus recursos locais.
import { copyFileSync, mkdirSync, rmSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const site = '_site-build';
rmSync(site, { recursive: true, force: true });
function copiar(origem, destino) {
  mkdirSync(dirname(site + '/' + destino), { recursive: true });
  copyFileSync(origem, site + '/' + destino);
}
for (const nome of ['index.html', 'privacidade.html', 'site.css', 'mapa.js', 'marca.svg']) copiar('pages/' + nome, nome);
for (const nome of ['desenho', 'universo', 'astros']) {
  const caminho = 'oficina-v2/componentes/' + nome + '.js';
  copiar('outputs/' + caminho, caminho);
}
for (const fonte of ['manrope', 'space-grotesk']) {
  for (const fim of ['-LICENSE.txt', '-latin-wght-normal.woff2']) {
    const caminho = 'oficina-v2/fontes/' + fonte + fim;
    copiar('outputs/' + caminho, caminho);
  }
}
for (const arquivo of [
  'ceu.js', 'ceu/m74.webp', 'ceu/ofiuco.webp', 'entrada.js', 'entregas.js', 'estilo.css',
  'estudio.css', 'estudio.js', 'gestos.js', 'home/home.css', 'home/home.js', 'home/licencas.md',
  'oficina.js', 'perfis.js', 'servidor.js', 'universo.js',
]) copiar('outputs/oficina-v3/' + arquivo, 'oficina-v3/' + arquivo);
const html = readFileSync('outputs/oficina-v3/index.html', 'utf8');
if (!html.includes('<html lang="pt-BR">')) throw Error('Revise a entrada da demonstração estática.');
writeFileSync(site + '/oficina-v3/index.html', html.replace('<html lang="pt-BR">', '<html lang="pt-BR" data-demo>'));
rmSync('_site', { recursive: true, force: true });
renameSync(site, '_site');
