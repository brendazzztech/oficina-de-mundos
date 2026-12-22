# Oficina de Mundos

**[Testar no navegador](https://brendazzztech.github.io/oficina-de-mundos/)** · [Próximos escopos](https://brendazzztech.github.io/oficina-de-mundos/#futuro) · [Privacidade, exclusão de dados e contato](https://brendazzztech.github.io/oficina-de-mundos/privacidade.html)

Organize ideias e projetos em um mapa de galáxias. Uma ideia pode pertencer a várias galáxias. Quando ela virar um projeto, acrescente textos e tarefas e acompanhe o progresso no próprio mapa. Para trabalhar em lista, abra o **Acervo**.

**V3 em desenvolvimento** · [Guia de uso](docs/v3-inicio.md) · [Backend e MCP](backend/LEIA-ME.md) · [GPL-3.0-only](LICENSE)

![Tela inicial da Oficina com as galáxias Viagens, Natureza e Criação e uma área de ideias avulsas](docs/universo-v3.jpg)

Imagens adaptadas para a cena — [ESA/Hubble & NASA, R. Chandar](https://esahubble.org/images/potw2235a/) · [ESO/Digitized Sky Survey 2. Acknowledgement: Davide De Martin](https://www.eso.org/public/images/eso1604d/)

## O que vem depois da V3

O plano em estudo começa com documentos, imagens, áudios e links associados a ideias (V4). O objetivo da V5 é revelar conexões que a pessoa possa revisar. A V6 avalia pesquisa com IA e fontes verificáveis. A V7 tem como objetivo permitir que cada pessoa conecte seu próprio agente de IA para gerar materiais e entregá-los diretamente no Estúdio.

## Teste pelo GitHub Pages

Na [demonstração pública](https://brendazzztech.github.io/oficina-de-mundos/oficina-v3/), crie um perfil local com apelido e PIN de teste e escolha **Explorar exemplos**. O perfil fica no navegador. No Estúdio, use **Pedir ao meu agente → Guardar pedido → Copiar pedido**. Cole a instrução na conversa do agente que você usa e traga a resposta em JSON por **Colar entrega**. A [conexão direta por MCP](docs/v3-inicio.md#estúdio-e-seu-agente-de-ia) requer uma instalação com servidor e um agente compatível.

Para reproduzir o site da demonstração, execute `node pages/montar.mjs` na raiz e sirva a pasta gerada `_site` em localhost. O [fluxo de publicação](.github/workflows/pages.yml) atualiza o GitHub Pages a partir da `main`.

## Experimente offline

1. [Baixe o projeto em ZIP](https://github.com/brendazzztech/oficina-de-mundos/archive/refs/heads/main.zip) e extraia a pasta inteira.
2. Abra `outputs/oficina-v3/index.html` no Chrome. Mantenha a pasta `outputs/oficina-v2` ao lado da V3, pois elas compartilham fontes e componentes.
3. Crie um perfil local com nome e PIN de quatro dígitos. Carregue os exemplos e abra **Viagens** ou comece com **Nova ideia**.

Seus dados ficam no navegador. **Arquivos → Exportar universo** salva uma cópia em JSON que você pode abrir em outro dispositivo. Excluir o perfil para recuperar o acesso apaga o universo local.

## Desenvolvimento

Use Node.js 24 e npm. Para iniciar a versão web com o backend local e SQLite, execute os comandos abaixo e abra [a Oficina local](http://127.0.0.1:8789/oficina/oficina-v3/).

```sh
git clone https://github.com/brendazzztech/oficina-de-mundos.git
cd oficina-de-mundos/backend
npm ci --ignore-scripts
npm test
npm start -- --local
```

A tela inicial já vem compilada. Para alterar a home em React e Three.js, execute a partir da raiz do repositório, com o Chrome instalado.

```sh
cd frontend
npm ci
npm test
```

O teste recompila os arquivos de `outputs/oficina-v3/home`. Inclua os arquivos gerados junto com as mudanças em `frontend/src`.

| Plataforma | Como começar |
| --- | --- |
| [Web](outputs/oficina-v3) | Use o HTML offline ou o servidor local. O Estúdio também aceita entregas por meio de um conector MCP configurado separadamente. |
| [Android](android) | Abra a pasta no Android Studio. A versão offline empacota a interface web no APK. |
| [iOS](ios) | Abra o projeto no Xcode. A versão nativa em SwiftUI inclui mapa, captura, busca, tarefas e troca de arquivos. |

Consulte o [guia da V3](docs/v3-inicio.md) para os requisitos das plataformas e o formato dos arquivos. A [V2](outputs/oficina-v2/LEIA-ME.md) é um protótipo anterior que perde a sessão ao recarregar.

## Contribuições

Para relatar um problema, inclua a plataforma, os passos para reproduzir e o resultado esperado. Use exemplos fictícios e remova credenciais, dados pessoais e arquivos de universo dos relatos. Para propor mudanças, abra um pull request com os testes realizados.

## Licença e créditos

O código original da Oficina de Mundos é distribuído sob a [GNU General Public License, versão 3](LICENSE) (`GPL-3.0-only`). A licença do código exclui a marca, os logotipos e as ilustrações originais. Os materiais de terceiros conservam suas próprias licenças.

- As imagens de [M74](https://esahubble.org/images/potw2235a/) e [Ofiúco](https://www.eso.org/public/images/eso1604d/) foram redimensionadas e adaptadas para a cena sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Consulte os termos da [ESA/Hubble](https://esahubble.org/copyright/) e do [ESO](https://www.eso.org/public/copyright/).
- [Manrope e Space Grotesk](outputs/oficina-v2/fontes) usam a SIL Open Font License 1.1.
- Os avisos das bibliotecas acompanham o [JavaScript compilado](outputs/oficina-v3/home/licencas.md), o [Tailwind CSS](licencas/TailwindCSS.txt) e o [Gradle Wrapper](licencas/Gradle-Apache-2.0.txt).
