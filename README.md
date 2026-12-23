# Oficina de Mundos

**[Testar no navegador](https://brendazzztech.github.io/oficina-de-mundos/)** · [Próximos escopos](https://brendazzztech.github.io/oficina-de-mundos/#futuro) · [Privacidade, exclusão de dados e contato](https://brendazzztech.github.io/oficina-de-mundos/privacidade.html)

Organize ideias e projetos em um mapa de galáxias. Uma ideia pode pertencer a várias galáxias. Quando ela virar um projeto, acrescente textos e tarefas e acompanhe o progresso no próprio mapa. Para trabalhar em lista, abra o **Acervo**.

**V3 em desenvolvimento** · [Guia de uso](docs/v3-inicio.md) · [Backend e MCP](backend/LEIA-ME.md) · [GPL-3.0-only](LICENSE)

![Tela inicial da Oficina com as galáxias Viagens, Natureza e Criação, o Buraco Negro e uma ideia avulsa](docs/prints/desktop-universo.webp)

Imagens adaptadas para a cena — [ESA/Hubble & NASA, R. Chandar](https://esahubble.org/images/potw2235a/) · [ESO/Digitized Sky Survey 2. Acknowledgement: Davide De Martin](https://www.eso.org/public/images/eso1604d/)

## Um universo que mostra o estado das ideias

Cada astro é um planeta 3D gerado a partir da cor e do `id` da ideia. Projetos têm anéis e um arco de progresso. Tarefas concluídas viram luas. Ideias paradas há mais de 30 dias esfriam aos poucos. Arrastar um astro para o Buraco Negro arquiva, e **Desfazer** traz de volta.

| Galáxia | Projeto |
| --- | --- |
| ![Galáxia Viagens com quatro planetas em órbita de uma estrela](docs/prints/desktop-galaxia.webp) | ![Projeto Atlas de viagens com planeta, anéis e luas](docs/prints/desktop-planeta.webp) |
| **Fusão com prévia** | **Explorador** |
| ![Painel de fusão com a prévia do planeta filho entre os dois pais](docs/prints/desktop-fusao.webp) | ![Explorador ligando Podcast e Diário de bordo com uma corrente de luz](docs/prints/desktop-explorador.webp) |

| Buraco Negro | Meteoro | Supernova |
| --- | --- | --- |
| ![Planeta espiralando para o Buraco Negro](docs/prints/cena-buraco-negro.webp) | ![Meteoro caindo em um mundo novo](docs/prints/cena-meteoro.webp) | ![Supernova em volta de um projeto concluído](docs/prints/cena-supernova.webp) |

| Universo no celular | Galáxia no celular | Explorador no celular |
| --- | --- | --- |
| ![Universo em tela de celular](docs/prints/mobile-universo.webp) | ![Galáxia Viagens em tela de celular](docs/prints/mobile-galaxia.webp) | ![Explorador em tela de celular](docs/prints/mobile-explorador.webp) |

O visual usa Three.js com shaders aproximados. [Universo vivo](docs/universo-vivo.md) explica o que cada elemento significa, o que é simulação e as medições de desempenho. **Configurações → Reduzir movimentos** desliga órbitas, viagens e cenas.

## Conecte seu agente de IA

Em uma instalação com servidor, abra **Configurações → Conectar meu agente**. A tela cria a conexão, entrega a configuração MCP pronta para copiar e avisa quando o agente faz o primeiro contato. Depois disso ele pode:

- **Sugerir conexões em Descobertas.** Você escolhe quais ideias enviar. Ele devolve até cinco pares com o motivo e uma citação de cada lado. Só você aprova.
- **Entregar materiais no Estúdio.** Textos, tabelas, mapas, desenhos e links entram na página do pedido.

O MCP não acorda o agente. Depois de enviar a seleção, chame-o na conversa dele com a frase que a tela mostra.

| Conexão ativa | Sugestão para revisar | Pedido enviado, no celular |
| --- | --- | --- |
| ![Tela Conectar meu agente com o agente Astro conectado](docs/prints/desktop-agente.webp) | ![Descobertas com uma sugestão do agente Astro entre Podcast e Diário de bordo](docs/prints/desktop-agente-sugestao.webp) | ![Descobertas esperando as sugestões do agente](docs/prints/mobile-agente-espera.webp) |

O agente precisa aceitar MCP por Streamable HTTP com um cabeçalho `Authorization`. O GitHub Pages, o Android e o arquivo offline não têm servidor. Neles, use a troca manual do Estúdio. [Passo a passo](docs/v3-inicio.md#conexão-direta-com-servidor)

## O que vem depois da V3

O plano em estudo começa com documentos, imagens, áudios e links associados a ideias (V4). As conexões sugeridas (V5) e o agente próprio (V7) já têm uma primeira versão, descrita acima. A V6 avalia pesquisa com IA e fontes verificáveis. O que falta está em [pendências](pendencias.md).

## Teste pelo GitHub Pages

Na [demonstração pública](https://brendazzztech.github.io/oficina-de-mundos/oficina-v3/), crie um perfil local com apelido e PIN de teste e escolha **Explorar exemplos**. O perfil fica no navegador. No Estúdio, use **Pedir ao meu agente → Guardar pedido → Copiar pedido**. Cole a instrução na conversa do agente que você usa e traga a resposta em JSON por **Colar entrega**. A [conexão direta por MCP](docs/v3-inicio.md#conexão-direta-com-servidor) requer uma instalação com servidor e um agente compatível.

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
| [Web](outputs/oficina-v3) | Use o HTML offline ou o servidor local. Com servidor, seu agente de IA se conecta por MCP. |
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
