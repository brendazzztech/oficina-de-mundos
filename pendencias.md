# Pendências da Oficina de Mundos

Situação conferida no código. Os detalhes da rodada visual estão em [Universo vivo](docs/universo-vivo.md).

## Para conferir em aparelho real

- Confirmar em celular se a versão 0.3.1 acabou com as travadas da 0.3.0. O ganho só foi medido em GPU simulada.
- Medir quadros por segundo em um computador com GPU e em um celular.
- Conferir o APK em mais celulares. O 0.3.0 abriu em um aparelho real. O emulador sem aceleração fecha a WebView antes da primeira tela, também com a versão 0.2.3.
- Percorrer fusão, atalhos, explorador e conexão do agente com leitor de tela.
- Levar o visual novo para o app iOS nativo, que continua com o desenho anterior.

## Etapa 5 — Inteligência das constelações

- [x] Descobrir relações entre ideias de galáxias diferentes.
- [x] Explicar por que duas ideias se complementam.
- [x] Sugerir nomes para novas constelações.
- [ ] Identificar ideias complementares que poderiam formar um projeto. A fusão já cria o projeto, mas a sugestão ainda parte da pessoa.
- [ ] Aprender com aprovações e descartes, mediante autorização. Hoje um descarte só evita repetir o mesmo par.

## Etapa 6 — Descobertas cinematográficas

- [x] A câmera viaja entre os planetas sugeridos, também no mapa real com o explorador.
- [x] Uma corrente de partículas representa a possível conexão.
- [x] Ao aprovar, as partículas viram uma linha de luz.
- [x] Ao descartar, a conexão se desfaz em poeira.
- [x] Animação quando uma constelação é formada.

## Etapa 7 — Um agente explorador

- [x] Modo explorador: sugere, comanda a câmera, destaca os planetas, mostra o motivo e permite aprovar ou descartar.
- [x] Conectar por MCP o agente que a pessoa já usa e receber as sugestões dele em **Descobertas**.
- [ ] Avisar o agente quando houver um pedido novo. O MCP não o acorda, então a pessoa precisa chamá-lo.
- [ ] Conversar com o agente em texto livre dentro da Oficina, com respostas que movem a câmera.

> “Quais das minhas ideias poderiam virar um negócio?”
>
> “Encontre projetos que comecei e abandonei.”
>
> “O que eu poderia criar combinando estas três ideias?”

O passeio usa regras locais ou as sugestões já recebidas em **Descobertas**. A conversa livre precisa de uma rota nova no backend, de limite de custo e de decisão sobre quais textos podem ser enviados.

## Etapa 8 — Evolução do universo

- [ ] Histórico visual do crescimento das ideias.
- [ ] Linha do tempo para viajar pelo universo do passado. Precisa de histórico no arquivo, que hoje guarda só a última edição.
- [x] Galáxias mudam conforme seus projetos amadurecem.
- [x] Supernova quando um projeto é concluído.
- [ ] Descoberta de padrões nos interesses ao longo do tempo.

## Etapa 9 — Universo colaborativo

- [ ] Compartilhar galáxias específicas.
- [ ] Convidar outras pessoas para desenvolver ideias.
- [ ] Criar pontes entre universos de pessoas diferentes.
- [ ] Controlar individualmente as permissões de leitura e edição.

## Limites do visual

- O relevo dos planetas muda a luz, mas não a silhueta. Deslocar a geometria exige malhas densas e custa caro no celular.
- As galáxias partem da mesma fotografia, girada e tingida.
- Sem GPU, a primeira imagem de uma viagem ainda leva cerca de um segundo.
- O mapa e o céu usam dois contextos WebGL.

## Ideias para avaliar

- Som ambiente opcional, desligado por padrão.
- Modo contemplação: a câmera passeia sozinha pelo universo quando a tela fica parada.
- Cartão compartilhável com o retrato de um planeta e o nome da ideia.
- Estações: o clima do planeta muda conforme o ritmo de trabalho do mês.
