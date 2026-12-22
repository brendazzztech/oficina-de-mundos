# Oficina de Mundos V2

Abra `index.html` no navegador, mantendo esta pasta intacta. O arquivo independente `Oficina de Mundos V2.html` também abre com dois cliques. A interface usa JavaScript puro, CSS e Canvas. Não há instalação, servidor ou chamadas externas.

**O trabalho fica em memória. Recarregar a página restaura os exemplos.** Use **Meu universo → Exportar resumo em Markdown** para baixar os objetos ativos, tarefas, fontes ativas e conexões. O resumo não é um arquivo de restauração.

## Experimente em três minutos

1. Arraste **Diário de bordo** sobre **Podcast**. Revise a proposta **Diário sonoro de viagens** e confirme. Os originais continuam no mapa. Abra a nova bolha e confira as fontes.
2. Escolha **Transformar em projeto**. Toque em uma camada para editá-la. Arraste as pranchas para mudar a ordem. Crie uma tarefa e marque a conclusão para atualizar o arco de progresso.
3. Use a corrente para conectar dois objetos. Repita o gesto para desligá-los. A estrela mostra sugestões simuladas. Cada sugestão explica a relação por termos em comum ou objetos conectados. O Big Bang de uma ideia oferece três perguntas que viram novas bolhas.
4. Mova a lente até um planeta e toque no resumo. Use **Isolar no mapa** para manter apenas o objeto e seus vizinhos. Toque em **Sair do foco** para mostrar o restante.
5. Arraste uma bolha para o buraco negro. Toque em **Arquivo** para restaurá-la. O relógio abre o histórico. É possível desfazer e refazer ou escolher uma versão. Uma alteração após voltar no tempo substitui as versões posteriores.
6. Abra **Lista**, filtre por projetos e procure uma tarefa. O ícone de mira localiza o objeto no mapa. Em **Meu universo**, experimente **Organizar por conexões** ou **Começar vazio**.

## Controles

- Arraste o fundo para navegar. Use a roda do mouse ou dois dedos para aproximar. A mira enquadra o conjunto.
- Tab percorre os controles. Enter abre o objeto. As setas movem o objeto e Shift aumenta o passo. Alt com as setas verticais reordena camadas.
- Esc fecha o painel ou sai da ferramenta. Ctrl ou Command com Z desfaz. Use Shift junto para refazer.
- No celular, o sinal de mais cria uma ideia. Os ícones de universo e lista ficam logo abaixo do cabeçalho.

## Arquivos

| Componente | Função |
| --- | --- |
| index.html e estilo.css | Estrutura e layout responsivo |
| oficina.js | Comandos, lista, busca, navegação e exportação |
| componentes/universo.js | Exemplos, relações, simulação e versões em memória |
| componentes/desenho.js | Primitivas gráficas, ícones, vidro e buraco negro |
| componentes/astros.js | Nebulosa, planetas e sinais visuais de progresso |
| componentes/mapa.js | Câmera, gestos, molas, lente, órbitas e organização por conexões |
| componentes/paineis.js | Formulários, projetos, fontes, tarefas e arquivo |
| fontes/ | Manrope e Space Grotesk com as respectivas licenças |

## Limites do protótipo

As sugestões usam regras locais e modelos de texto, sem IA externa. O histórico mantém as 120 versões mais recentes da sessão. O posicionamento é adaptado à largura da tela. Em mapas densos, use a lista, o modo de foco ou a organização por conexões para reencontrar objetos. Os dados dos exemplos são fictícios.
