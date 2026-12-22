---
name: Oficina de Mundos
description: Quatro cenas interativas acompanham Lia em busca do luar perdido.
colors:
  accent: "#c3a4ff"
  camadas: "#bd9dff"
  bolhas: "#ff95cf"
  lente: "#8adfff"
  horizonte: "#ffac72"
  tinta: "#090a10"
  palco: "#11131e"
  type: "#faf9ff"
  instrucao: "#d0cfdf"
  line: "#ffffff26"
  ferramenta: "#ffffff08"
  ampliar: "#14131e55"
  acao: "#0d0e1ab5"
  historia: "#100f21f5"
  hover: "#36344b"
typography:
  display:
    fontFamily: "Space, sans-serif"
    fontWeight: 650
    fontSize: "clamp(18px, 5.35vw, 30px)"
    letterSpacing: "-0.04em"
    lineHeight: 1.13
  title:
    fontFamily: "Space, sans-serif"
    fontWeight: 600
    fontSize: "clamp(17px, 4.8cqw, 22px)"
    letterSpacing: "-0.03em"
    lineHeight: 1.13
  body:
    fontFamily: "Manrope, sans-serif"
    fontWeight: 500
    fontSize: "clamp(12px, 3.4cqw, 14px)"
    lineHeight: 1.45
    letterSpacing: "0.002em"
  label:
    fontFamily: "Manrope, sans-serif"
    fontWeight: 650
    fontSize: "13px"
rounded:
  historia: "14px"
  palco: "20px"
  botao: "40px"
  alvo: "50%"
spacing:
  controles: "6px"
  icone: "9px"
  margem: "12px"
  gap: "16px"
  pad: "19px"
components:
  palco:
    backgroundColor: "{colors.palco}"
    rounded: "{rounded.palco}"
  ferramenta:
    backgroundColor: "{colors.ferramenta}"
    textColor: "{colors.type}"
    typography: "{typography.label}"
    rounded: "{rounded.botao}"
    padding: "0 17px"
  ampliar:
    backgroundColor: "{colors.ampliar}"
    textColor: "{colors.type}"
    rounded: "{rounded.botao}"
    size: "36px"
  acao:
    backgroundColor: "{colors.acao}"
    textColor: "{colors.type}"
    rounded: "{rounded.botao}"
    padding: "0 14px"
  reiniciar:
    backgroundColor: "{colors.acao}"
    rounded: "{rounded.botao}"
    padding: "0"
  botao-hover:
    backgroundColor: "{colors.hover}"
  historia:
    backgroundColor: "{colors.historia}"
    textColor: "{colors.type}"
    rounded: "{rounded.historia}"
    padding: "12px 16px"
---

# Design System: Oficina de Mundos

## Overview

**Creative North Star: "Planetário ilustrado"**

No céu de tinta, Lia procura o luar perdido. Cada cena conta uma parte da viagem com objetos que respondem ao toque.

O centro da ilustração fica livre para o gesto. Títulos, pistas e controles ocupam as bordas e permanecem no mesmo lugar de uma cena para outra.

**Key Characteristics:**
- Luz concentrada nos objetos manipuláveis.
- Uma pista curta por cena.
- Ações locais sobre a ilustração.

## Colors

O violeta marca o foco geral. Nos ícones de título, de ação e nas mensagens, cada cena tem uma cor própria. A história usa lilás, as bolhas usam rosa, a lente usa azul-claro e o horizonte usa laranja. O branco lunar identifica títulos e comandos. O cinza lavanda dá menos destaque às pistas.

## Typography

Space Grotesk, registrada como Space, aproxima as letras dos títulos. A partir de 850 px, a marca usa `clamp(27px, 2.45vw, 36px)`. A largura da cena determina o tamanho do título da cena e da pista em Manrope. Até 359 px de tela, a pista usa 11,4 px. Ações locais passam de 12 para 13 px na grade de duas colunas.

## Layout

Uma coluna com 12 px de margem e 16 px entre cenas. Até 359 px, a margem cai para 8 px. A partir de 600 px, os controles do cabeçalho exibem texto. A partir de 850 px, quatro cenas formam duas fileiras de duas colunas iguais, com intervalos de 16 a 22 px. A página centralizada ocupa até 1550 px. Ao ampliar, a cena ocupa toda a janela.

## Elevation & Depth

O contorno interno de 1 px separa cada cena do fundo. O relevo vem dos reflexos, da refração e da sobreposição das pranchas ilustradas. Os comandos inferiores desfocam a imagem atrás deles em 12 px.

## Shapes

As cenas têm cantos de 20 px, retos ao ampliar. Botões com texto formam cápsulas. Botões só com ícone são circulares.

## Components

- **Palco.** Título e pista no alto à esquerda, ampliação à direita. Ação no canto inferior esquerdo e reinício local à direita.
- **Controles.** O foco usa contorno de 2 px na cor de destaque. Ao pressionar, o botão encolhe para 95%. O som ativo ganha um fundo lilás translúcido.
- **Objetos.** Alvos transparentes de pelo menos 44 × 44 px acompanham os desenhos. O foco tracejado branco identifica o objeto que as setas movem.
- **Narrativa.** A mensagem surge na cena por 5,5 segundos. Um toque a fecha. A posição preserva a vista da vela do barco.

## Do's and Don'ts

### Do
- Mantenha a pista ao lado do gesto que ela explica.
- Preserve o foco visível e a preferência por movimento reduzido.

### Don't
- Evite cobrir o objeto descoberto com a mensagem.
- Evite capturar a rolagem fora dos alvos de arraste.

## Extensão da Oficina de Mundos para a V2

A V2 preserva o céu de tinta da V1 e reúne os objetos em uma câmera navegável. O fundo usa #070811. O cabeçalho de 62 px no celular e 76 px a partir de 750 px usa #0b0b16. O painel de detalhes usa #111220 e ocupa até 460 px de largura. O texto principal usa #f6f5ff e o secundário usa #b8b7ce. O foco usa #c4abff. O filtro selecionado usa #463660 e #f3ebff. Os controles têm raios de 11 a 19 px. A navegação principal mantém a forma de cápsula.

Os nomes dos astros usam Manrope para ideias e Space para projetos. Os rótulos de 10 a 15 px no mapa são complementados pelo painel e pela lista. A lista apresenta os nomes completos. As ferramentas ficam na margem esquerda no computador e na base no celular. A lente usa refração e o arquivo permanece fixo durante a navegação. O brilho dos astros e da nebulosa pertence à ilustração do mapa.
