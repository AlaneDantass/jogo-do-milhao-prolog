# Design System — Interface Web do Jogo do Milhão (Papel B)

> **Status:** versão 2.1, **aprovada pela Alane em 03/12/2026** com ajustes (já incorporados, ver §12). Substitui a direção "Cordel de Auditório" da versão 1.
> **Autor:** Product Designer. **Fase:** 1 (revisão). **Data:** 03/12/2026.
> **Fonte da verdade sobre regras:** `PLANEJAMENTO.md` (§3, §4, §6, §7).
> **Referências visuais:** `docs/referencias/` (10 imagens, citadas pelo nome do arquivo em cada decisão).
> **Diretrizes seguidas:** `frontend-design/SKILL.md` (tipografia deliberada, sem caixa alta em rótulos, movimento só para responder a ações, um elemento ousado e o resto contido).
> **Nada aqui é código de produção.** Os trechos de SVG e GSAP são especificação para o Software Engineer.

---

## 0. Resumo em 5 linhas

1. **Direção "Auditório Cartoon":** o palco, a mesa, a escada de prêmios e o fluxo de ajudas de um game show de TV, desenhados com traço grosso, cor chapada vibrante e balões de fala de desenho animado.
2. **O elemento ousado é o palco com a pergunta.** Holofotes, piso circular e alternativas que "pulam" com animação elástica. Escada, ajudas e textos ficam quietos e legíveis.
3. **Cores sólidas, sem gradiente.** Profundidade vem de contorno grosso e sombra dura deslocada, como em desenho animado.
4. **Animação elástica com GSAP + SVG inline**, sempre disparada por uma ação do jogador, interrompível por qualquer tecla e desligada com `prefers-reduced-motion`.
5. **As garantias da versão 1 continuam:** texto AA, teclas `1`–`4`, foco visível, certo/errado com ícone e palavra, confirmação em 2 passos, tela de jogo inteira em 1280×720.

---

## 1. O que o jogo precisa mostrar (do planejamento)

| Dado | Origem | Impacto na interface |
| :--- | :--- | :--- |
| 10 rodadas, R$ 1.000 → R$ 1.000.000 | `PLANEJAMENTO.md` §6 | Escada de prêmios com 10 degraus. |
| Nível 1–4 (Fácil, Médio, Difícil, Milhão) | `pergunta/6`, campo `Nivel` | Dito pelo apresentador na barra de diálogo. |
| 4 temas (`tema_nome/2`) | `banco_perguntas.pl` | Dito pelo apresentador na barra de diálogo. |
| Enunciado até ~130 caracteres | perguntas 1–8 do banco | Cartão com até 3 linhas; nunca truncar. |
| 4 alternativas, até ~40 caracteres | ex.: "Algoritmo de Unificacao de Robinson" | Grade 2×2 com quebra de linha. |
| Ações: responder `1..4`, pular, cartas, parar | §6 | 4 alternativas + 3 botões na mesa. |
| 3 pulos; sem pulo na rodada 10 | §3 e §4 | Botão Pular com 3 lâmpadas; desabilitado na rodada 10. |
| Cartas: elimina K ∈ {1,2,3} erradas | §3, R6 | Animação de 3 cartas + alternativas eliminadas. |
| Valores Acertar / Parar / Errar | tabela §6 | Faixa de risco no cartão da pergunta. |
| Inspeção da Trilha (ID, Nível, Tema) | §6, menu item 2 | Tela própria que prova R1–R4. |

Os textos do banco vêm sem acento ("Proclamacao"), e `tema_nome/2` vem com acento ("História"). A interface mostra o texto como vem; o servidor envia UTF-8.

---

## 2. Direção visual: "Auditório Cartoon"

### 2.1 O que vem de cada família

| Família | O que pegamos | O que **não** pegamos |
| :--- | :--- | :--- |
| **Game show de TV** (`millionaire-01` a `05`) | Palco circular com holofotes, plateia em arco, mesa central, pergunta larga em cima e 4 alternativas 2×2 embaixo, escada de prêmios à direita com o degrau atual destacado, ajudas agrupadas, alternativa certa ficando verde. | Logotipo, nome do programa, vinheta, o brilho, o degradê azul/roxo e as linhas que ligam as faixas à borda. A faixa com pontas entra, mas redesenhada no traço de cartoon (§7.4). |
| **Cartoon** (`cartoon-01` a `05`) | Traço grosso escuro, cor chapada saturada, barra de diálogo com nome de quem fala, balão branco com rabicho, botões de ação grandes com ícone (X vermelho, seta laranja), lâmpadas de marquise, faixas de perigo amarelo/preto, alvo vermelho, pastas de arquivo secreto, animação elástica (esticar e encolher). | Personagens (nenhum coelho, pato, coiote ou outro personagem da Warner), logotipos, fontes da marca, cenários específicos. |

**Por que assim:** a turma reconhece o formato de game show na hora, e o traço de desenho animado deixa a interface com cara própria, longe de template. Nenhum personagem ou marca de terceiros entra no projeto; a voz do jogo são dois "falantes" sem rosto: **o Apresentador** e **o Solver CLP(FD)**. O segundo põe o método do trabalho (o foco pedido pelo monitor) dentro do jogo.

### 2.2 Princípios

1. **Um ponto ousado:** o palco com o cartão da pergunta e as alternativas. Escada, mesa e textos são calmos.
2. **Traço é estrutura:** todo elemento interativo tem contorno grosso e sombra dura. Decoração (holofotes, plateia, lâmpadas) não tem contorno de botão, para não parecer clicável.
3. **Toda animação responde a uma ação** (escolher, confirmar, pular, usar cartas, acertar, errar). Nada se mexe sozinho durante a pergunta.
4. **O texto manda:** cor e animação reforçam, mas cada estado é dito em palavras.
5. **Frases em caixa normal**, sem rótulos em caixa alta e sem sequências "A · B · C" (diretriz do `frontend-design`).

### 2.3 Revisão anti-genérico (passada 2)

| Primeira ideia | Por que é padrão | Troca |
| :--- | :--- | :--- |
| Fundo azul-escuro com degradê e brilho (como `millionaire-01`) | É o visual de template de quiz e some no projetor | Azul-noite **chapado** + holofotes como formas sólidas translúcidas |
| Faixa com pontas igual à do programa (`millionaire-02`) | Cópia do visual da marca | Faixa com pontas **redesenhada**: traço grosso, sombra dura, cor chapada, "bolacha" numerada, sem degradê nem linhas de ligação (decisão da Alane, 03/12) |
| Letras A–D (`millionaire-02`) | Não bate com as teclas e o terminal | Números 1–4 (`CorretaIdx`, teclas, menu de terminal) |
| Texto amarelo/branco sobre ciano (`cartoon-02`, `cartoon-04`) | Contraste ~1,6:1 a ~2,4:1, reprova AA | Barra ciano com texto escuro; nome do falante em pílula escura com texto amarelo |
| Ícones de ajuda sem texto (`millionaire-05`) | Sem nome visível e confuso para quem não conhece o programa | Ícone + palavra em todo botão |

---

## 3. Referências e o que cada uma decidiu

### 3.1 Imagens da pasta `docs/referencias/`

| Arquivo | O que funciona | O que evitamos | Vira no Design System |
| :--- | :--- | :--- | :--- |
| `millionaire-01-cenario-estudio.png` | Palco circular, plateia em arco, holofotes em cone, mesa central com 2 cadeiras | Degradê, brilho e luz difusa | §7.1 Cenário: piso em anéis, 4 cones de holofote, plateia em silhueta |
| `millionaire-02-pergunta-alternativas.png` | Pergunta larga em cima, 2×2 embaixo, prefixo da alternativa em cor de destaque | Degradê e brilho da marca; letras A–D | §7.3 e §7.4: cartão largo + 4 faixas com pontas em traço de cartoon e bolacha numerada laranja |
| `millionaire-03-escada-premios.png` | Escada à direita, degrau atual com fundo laranja/amarelo, ajudas empilhadas à esquerda | Texto laranja pequeno sobre fundo escuro; 15 degraus apertados | §7.5 Escada com 10 degraus de 44 px; degrau atual amarelo com texto escuro |
| `millionaire-04-resposta-correta.png` | Correta vira verde; faixa de parabéns em laranja acima da pergunta; valor grande no canto | Confete por cima da pergunta, competindo com o texto | §7.4 estado Correta; §7.7 balão de parabéns; estrelas só no fim do jogo |
| `millionaire-05-ajudas-lifelines.png` | Ajudas como botões ovais com ícone, sempre no mesmo lugar | Ícone sem texto | §7.6 Botões de ajuda com ícone + palavra + contador |
| `cartoon-01-coiote-oficina.png` | Faixa de perigo amarelo/preto, alvo vermelho na parede, máquina de oficina | Cena cheia, com muitos pontos de atenção | Faixa de perigo no botão Parar e na tela de Benchmark; alvo como marcador do degrau atual; engrenagens no carregamento |
| `cartoon-02-lola-arcade.png` | Barra de diálogo superior com nome do falante em destaque; botão de ação com ícone quadrado; fliperama | Amarelo e branco sobre ciano (contraste baixo) | §7.7 Barra do Apresentador; botões da mesa como botões de fliperama |
| `cartoon-03-pernalonga-patolino-dialogo.png` | Balão branco com rabicho e texto escuro; rodapé com "Sair" (X vermelho) e "Próximo" (seta laranja) | — | §7.7 Balão de fala; botão "Próxima pergunta" com seta laranja |
| `cartoon-04-pernalonga-patolino-casa.png` | Lâmpadas de marquise rosa e azul em volta da porta | Muitas luzes acesas ao mesmo tempo | Lâmpadas na borda da mesa (§7.2); acendem só no suspense da confirmação |
| `cartoon-05-laboratorio-top-secret.png` | Caixas de arquivo, pastas, clima de "investigação" | Ambiente escuro e pouco contraste | Tela de Inspeção como "Arquivo do solver" (§6.11) |

### 3.2 Referências web da versão 1 (continuam valendo)

- [Kahoot!, acessibilidade](https://support.kahoot.com/hc/en-us/articles/115004537447): cor sempre junto com outro sinal; evitar texto branco sobre amarelo.
- [Duolingo, feedback](https://blog.duolingo.com/explain-my-answer-now-free): certo ou errado escrito por extenso, um botão para seguir.
- [Sporcle](https://www.sporcle.com/games/geshmonkey/quick-multichoice-click): tela final com "jogar de novo"; sem contagem regressiva.
- [GOV.UK, estado de foco](https://design-system.service.gov.uk/get-started/focus-states): foco amarelo + escuro, visível em qualquer fundo.
- [Arkadium, Millionaire na web](https://www.arkadium.com/games/millionaire): escada sempre visível e botão de parar claro.

---

## 4. Tokens

### 4.1 Cores

| Token | Hex | Uso | Referência |
| :--- | :--- | :--- | :--- |
| `--cor-noite` | `#0D1B5C` | Fundo do palco e da página | `millionaire-01`, sem o degradê |
| `--cor-azul` | `#1F43B8` | Cartão da pergunta, alternativas, anéis do piso | `millionaire-02` |
| `--cor-azul-vivo` | `#2D5BE3` | Plateia, arquibancada, detalhes do piso | `millionaire-03` |
| `--cor-contorno` | `#0A0F2E` | Traço de cartoon, sombra dura, texto sobre cores claras | `cartoon-03` |
| `--cor-creme` | `#FFFDF5` | Texto sobre azul; fundo de balões e tabelas | `cartoon-03` (balão) |
| `--cor-ciano` | `#16B3D0` | Barra do Apresentador, borda das alternativas | `cartoon-02`, `cartoon-03` |
| `--cor-ciano-escuro` | `#0B5A70` | Texto no balão de fala; base da barra ciano | `cartoon-03` |
| `--cor-amarelo` | `#FFD23F` | Degrau atual, anel de foco, nome do falante, faixa de perigo | `millionaire-03`, `cartoon-01`, `cartoon-02` |
| `--cor-laranja` | `#FF8A1F` | Bolacha numerada, alternativa selecionada, botão "Próxima" | `millionaire-02`, `cartoon-03` |
| `--cor-rosa` | `#FF3D8B` | Lâmpadas de marquise (só decoração) | `cartoon-04` |
| `--cor-verde` | `#29C25A` | Alternativa correta | `millionaire-04` |
| `--cor-vermelho` | `#E8333A` | Borda e ícone de errado; X do botão Parar | `cartoon-03` |
| `--cor-vermelho-escuro` | `#B3121D` | Fundo da alternativa errada | — |
| `--cor-futuro` | `#A9C4FF` | Valores ainda não alcançados na escada | — |
| `--cor-desab` | `#3A4A80` | Fundo de desabilitado e eliminada | — |
| `--cor-desab-texto` | `#C3CCEB` | Texto de desabilitado e eliminada | — |

**Proibido:** gradiente de qualquer cor, brilho (glow), desfoque, vidro fosco, sombra borrada, roxo, texto claro sobre ciano/amarelo/laranja/verde.

### 4.2 Contraste conferido (fórmula de luminância relativa do WCAG)

| Texto ou elemento | Fundo | Razão | Resultado |
| :--- | :--- | ---: | :--- |
| `creme` | `noite` | 15,52 : 1 | AAA |
| `creme` | `azul` (pergunta, alternativas) | 8,08 : 1 | AAA |
| `contorno` | `creme` (balão, tabela) | 18,40 : 1 | AAA |
| `ciano-escuro` | `creme` (texto do balão) | 7,61 : 1 | AAA |
| `contorno` | `amarelo` (degrau atual) | 12,98 : 1 | AAA |
| `contorno` | `laranja` (selecionada, bolacha) | 7,95 : 1 | AAA |
| `contorno` | `ciano` (barra do Apresentador) | 7,49 : 1 | AAA |
| `contorno` | `verde` (correta) | 7,99 : 1 | AAA |
| `creme` | `vermelho-escuro` (errada) | 6,83 : 1 | AA |
| `amarelo` | `contorno` (nome do falante) | 12,98 : 1 | AAA |
| `amarelo` | `noite` (rótulo "Milhão" na escada) | 10,95 : 1 | AAA |
| `futuro` | `noite` | 9,05 : 1 | AAA |
| `desab-texto` | `desab` | 5,32 : 1 | AA |
| `contorno` | `rosa` | 5,61 : 1 | AA (só decoração) |
| `ciano` (borda das alternativas) | `noite` | 6,32 : 1 | ✓ não-texto (≥ 3:1) |
| `amarelo` (anel de foco) | `noite` / `azul` | 10,95 / 5,70 : 1 | ✓ não-texto |
| `vermelho` (borda de errada) | `noite` | 3,74 : 1 | ✓ não-texto |
| `contorno` | `vermelho` | **4,43 : 1** | ✗ texto. Por isso a errada usa `vermelho-escuro` com texto `creme`. |
| `amarelo` | `ciano` | ~1,6 : 1 | ✗. Por isso o nome do falante fica numa pílula `contorno`. |

### 4.3 Tipografia

| Papel | Fonte | Licença | Motivo |
| :--- | :--- | :--- | :--- |
| Display: título, enunciado, valores, nome do falante | **Lilita One** | OFL | Letra gorda e arredondada de desenho animado, com minúsculas legíveis (`cartoon-02`, `cartoon-03`). |
| Texto: alternativas, botões, balões, tabelas | **Atkinson Hyperlegible** | OFL | Feita para baixa visão; separa `1`/`l`/`I` e `0`/`O`. Mantida da versão 1. |
| Fallback | `"Trebuchet MS", system-ui, sans-serif` | — | Só se um arquivo falhar ao carregar. |

**Arquivos já em `web/fonts/`** (colocados pela Alane em 03/12, conferidos):
`lilita-one-latin-400.woff2`, `lilita-one-latin-ext-400.woff2`, `atkinson-hyperlegible-latin-400.woff2`, `atkinson-hyperlegible-latin-700.woff2`, `atkinson-hyperlegible-latin-ext-400.woff2`, `atkinson-hyperlegible-latin-ext-700.woff2`. Usar `font-display: swap`. Os arquivos `latin-ext` cobrem acentos fora do latim básico.

| Token | Tamanho (base 18 px) | Fonte e peso | Altura de linha | Uso |
| :--- | :--- | :--- | :--- | :--- |
| `--tipo-titulo` | 3 rem (54 px) | Lilita One | 1,05 | "Jogo do Milhão" no Início; valor final |
| `--tipo-pergunta` | 1,625 rem (29 px) | Lilita One | 1,25 | Enunciado (máx. 3 linhas em 1280 px) |
| `--tipo-alternativa` | 1,25 rem (22,5 px) | Atkinson 700 | 1,25 | Texto das alternativas |
| `--tipo-falante` | 1,125 rem (20 px) | Lilita One | 1 | Nome de quem fala ("Apresentador") |
| `--tipo-corpo` | 1 rem (18 px) | Atkinson 400/700 | 1,45 | Balões, faixa de risco, botões |
| `--tipo-escada` | 1 rem (18 px) | Atkinson 700, algarismos tabulares | 1 | Valores da escada |
| `--tipo-nota` | 0,875 rem (15,75 px) | Atkinson 400 | 1,4 | Motivo de botão desabilitado, legendas |

- Sem texto em caixa alta. Rótulos em caixa normal ("Rodada 4 de 10").
- Dinheiro sempre no formato `R$ 1.000.000`.
- Enunciado com largura máxima de 60 caracteres por linha.

### 4.4 Espaçamento

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--esp-1` | 4 px | Folga do anel de foco |
| `--esp-2` | 8 px | Ícone e texto no mesmo botão |
| `--esp-3` | 12 px | Entre alternativas; entre blocos da coluna central |
| `--esp-4` | 16 px | Padding interno de alternativas e balões |
| `--esp-5` | 24 px | Margem da tela; padding do cartão da pergunta |
| `--esp-6` | 32 px | Entre colunas (palco e escada) |
| `--esp-7` | 48 px | Áreas vazias das telas de Início e Fim |

### 4.5 Raios

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--ponta` | 26 px (20 px no celular) | Pontas das faixas das alternativas (não usam raio) |
| `--raio-cartao` | 28 px | Cartão da pergunta, diálogo de Parar |
| `--raio-balao` | 24 px | Balão de fala |
| `--raio-pilula` | 999 px | Botões de ajuda, pílula do falante |
| `--raio-degrau` | 10 px | Degraus da escada |

Formas diferentes por hierarquia, de propósito: alternativas em faixa com pontas, cartão da pergunta arredondado, botões em pílula.

### 4.6 Traço e sombra

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--traco` | 4 px sólido `contorno` | Contorno de cartoon de todo elemento interativo |
| `--traco-fino` | 3 px | Ícones e bolacha numerada |
| `--borda-placa` | 3 px sólido `ciano` por dentro do traço | Deixa a alternativa visível sobre o azul-noite |
| `--sombra-dura` | 6 px 6 px 0 `contorno` | Sombra de desenho, sem desfoque |
| `--sombra-dura-hover` | 8 px 8 px 0 `contorno` | Hover |
| `--sombra-dura-press` | 2 px 2 px 0 `contorno` | Botão pressionado (desloca 4 px) |

### 4.7 Movimento

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--dur-instante` | 120 ms | Troca de cor, hover, pressionar |
| `--dur-rapida` | 250 ms | Saída de elementos |
| `--dur-media` | 400 ms | Balões, diálogo, barra de confirmação |
| `--dur-elastica` | 700 ms | Esticar e voltar (seleção, acerto, troca de pergunta) |
| `--dur-suspense` | 800 ms | Pausa entre Confirmar e revelar |
| `--dur-festa` | 1500 ms | Só no "ganhou o milhão" |
| `--ease-elastico` | `elastic.out(1, 0.4)` | Elementos que chegam |
| `--ease-salto` | `back.out(1.8)` | Balões e diálogo |
| `--ease-saida` | `power3.in` | Elementos que saem |
| `--ease-suave` | `power2.out` | Escada e cores |

Regra: nenhuma animação passa de 1,5 s, e qualquer tecla ou clique leva a animação ao estado final na hora.

### 4.8 Tokens como especificação (para copiar para o CSS na fase de implementação)

```css
/* ESPECIFICAÇÃO — não é arquivo de produção */
:root {
  --cor-noite:#0D1B5C; --cor-azul:#1F43B8; --cor-azul-vivo:#2D5BE3;
  --cor-contorno:#0A0F2E; --cor-creme:#FFFDF5;
  --cor-ciano:#16B3D0; --cor-ciano-escuro:#0B5A70;
  --cor-amarelo:#FFD23F; --cor-laranja:#FF8A1F; --cor-rosa:#FF3D8B;
  --cor-verde:#29C25A; --cor-vermelho:#E8333A; --cor-vermelho-escuro:#B3121D;
  --cor-futuro:#A9C4FF; --cor-desab:#3A4A80; --cor-desab-texto:#C3CCEB;
  --fonte-display:"Lilita One","Trebuchet MS",system-ui,sans-serif;
  --fonte-texto:"Atkinson Hyperlegible","Trebuchet MS",system-ui,sans-serif;
  --esp-1:4px; --esp-2:8px; --esp-3:12px; --esp-4:16px; --esp-5:24px; --esp-6:32px; --esp-7:48px;
  --ponta:26px; --raio-cartao:28px; --raio-balao:24px; --raio-pilula:999px; --raio-degrau:10px;
  --traco:4px solid var(--cor-contorno);
  --sombra-dura:6px 6px 0 var(--cor-contorno);
  --sombra-dura-hover:8px 8px 0 var(--cor-contorno);
  --sombra-dura-press:2px 2px 0 var(--cor-contorno);
  --foco:0 0 0 3px var(--cor-contorno), 0 0 0 7px var(--cor-amarelo);
}
```

---

## 5. Layout da tela de jogo em 1280×720

```text
┌──────────────────────────────────────────────────────────────────────────┬───────────────┐
│ ▓ Apresentador ▓  Rodada 4 de 10. Pergunta média sobre História,         │ Escada        │ 56
│                   valendo R$ 10.000.                                      │  10 1.000.000 │
│      ╲ holofote ╱                               ╲ holofote ╱              │   9   500.000 │
│ ╭──────────────────────────────────────────────────────────────────────╮ │   8   250.000 │
│ │  Qual tratado assinado em 1494 dividiu as terras descobertas fora    │ │   7   100.000 │ 132
│ │  da Europa entre Portugal e Espanha?                                 │ │   6    50.000 │
│ │  Se acertar R$ 10.000   Se parar R$ 5.000   Se errar R$ 2.500        │ │   5    25.000 │
│ ╰──────────────────────────────────────────────────────────────────────╯ │ ◎ 4    10.000 │
│  ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲  ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲  │ ✓ 3     5.000 │
│ ◀ (1) Tratado de Versalhes        ▶◀ (2) Tratado de Tordesilhas      ▶ │ ✓ 2     2.000 │ 148
│  ╲________________________________╱  ╲________________________________╱  │ ✓ 1     1.000 │
│  ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲  ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲  │               │
│ ◀ (3) Tratado de Madri            ▶◀ (4) Tratado de Utrecht          ▶ │               │
│  ╲________________________________╱  ╲________________________________╱  │               │
│   ( espaço reservado do balão: confirmação, acerto, erro, solver )        │               │ 64
│ ═════════ mesa ══ ○ ○ ○ ○ ○ ○ lâmpadas ○ ○ ○ ○ ○ ═════════════════════   │               │
│  [⤴ Pular  ●●○ 2 restantes]  [🂠 Cartas  1 uso]        [✋ Parar com R$ 5.000] │           │ 76
└──────────────────────────────────────────────────────────────────────────┴───────────────┘
            coluna do palco: 920 px                                          escada: 264 px
```

| Bloco | Altura | Observação |
| :--- | ---: | :--- |
| Margem superior | 24 px | — |
| Barra do Apresentador | 56 px | Até 2 linhas de texto |
| Respiro para holofotes | 24 px | Os cones passam por trás do cartão |
| Cartão da pergunta | 132 px | 3 linhas de 29 px + faixa de risco; cresce até 160 px se precisar |
| Espaço | 12 px | — |
| Alternativas 2×2 | 148 px | 2 linhas de 68 px + 12 px |
| Espaço | 12 px | — |
| Espaço do balão | 64 px | **Sempre reservado**, para nada pular de lugar |
| Mesa com botões | 76 px | — |
| Margem inferior | 24 px | — |
| **Total** | **572 px** | Folga de 148 px até 720 px para o piso e o crescimento do cartão |

- Alinhamento: texto da pergunta e das alternativas **à esquerda**; título do Início e valor do Fim **centralizados**.
- A escada ocupa a altura inteira à direita e não rola.

---

## 6. Telas e fluxo

```mermaid
flowchart TD
    A[Início] -->|Jogar| L[Montando a partida]
    A -->|Inspecionar trilha| I[Arquivo do solver]
    A -->|Benchmark| B[Oficina do benchmark]
    B -->|Voltar| A
    L --> P[Pergunta em andamento]
    P -->|escolhe 1-4| C[Confirmação]
    C -->|Mudar| P
    C -->|Confirmar| S[Suspense 0,8 s]
    S --> R{Correta?}
    R -->|Sim, rodada menor que 10| OK[Acerto]
    OK -->|Próxima pergunta| P
    R -->|Sim, rodada 10| F[Fim: ganhou o milhão]
    R -->|Não| E[Erro]
    E --> F2[Fim: errou]
    P -->|Pular: solver achou substituta| P
    P -->|Pular: solver recusou, pulo mantido| P
    P -->|Cartas, 1 vez por partida| P
    P -->|Parar| D[Diálogo: parar e levar R$ X?]
    D -->|Continuar jogando| P
    D -->|Parar e levar| F3[Fim: parou]
    F & F2 & F3 -->|Jogar de novo| L
    F & F2 & F3 -->|Ver trilha desta partida| I
    I -->|Voltar| A
```

### 6.1 Início
- Palco inteiro com as luzes apagadas; ao abrir, uma única sequência acende os holofotes (anim. A1).
- Título "Jogo do Milhão" em Lilita One, centralizado, sobre o piso.
- Barra do Apresentador: "10 perguntas, 3 pulos, 1 uso das Cartas. Prêmio máximo: R$ 1.000.000."
- Botões: **Jogar** (primário, recebe o foco), **Inspecionar trilha** e **Benchmark** (secundários).
- "Como jogar" num balão fechado que abre ao clicar; dentro, os atalhos de teclado.
- Interruptor "Atalhos de uma tecla: ligados" (WCAG 2.1.4).

### 6.2 Montando a partida
- Na mesa, 3 engrenagens SVG giram (`cartoon-01`, máquina da oficina) e o Apresentador diz: "O solver CLP(FD) está montando sua partida."
- Depois de 5 s: "Ainda calculando. Não deve passar de alguns segundos."
- Erro de servidor: balão de erro (§7.7) com "Não consegui falar com o servidor Prolog. Confira se `main.pl` está rodando." + botão **Tentar de novo**.

### 6.3 Pergunta em andamento
- Layout da §5. Barra do Apresentador anuncia rodada, nível, tema e valor em frase normal.
- Alternativas numeradas 1–4. Escolher **não** responde: abre a confirmação.
- Sem cronômetro (o planejamento não prevê).

### 6.4 Confirmação (passo 2 de 2)
- A alternativa escolhida fica **Selecionada** (laranja) e dá o "pulo" elástico (anim. A3).
- O balão do Apresentador aparece no espaço reservado: "Confirma a resposta 2, Tratado de Tordesilhas?" com **Confirmar** (primário) e **Mudar** (secundário).
- `Enter` confirma; `Esc` cancela e devolve o foco à alternativa.
- Ao confirmar: as alternativas travam e as lâmpadas da mesa piscam em sequência por 0,8 s (anim. A4). Esse é o momento de suspense do game show.

### 6.5 Acerto
- A correta fica **verde** com "✓ Correta" e faz o "boing" (anim. A5).
- O marcador de alvo sobe um degrau na escada (anim. A6).
- Balão do Apresentador: "Correta! Você agora tem R$ 10.000." + botão **Próxima pergunta ▶** em laranja (`cartoon-03`, botão "Next"), que recebe o foco.

### 6.6 Erro
- A escolhida fica **vermelha** com "✗ Sua resposta" e treme (anim. A7). A certa fica verde com "✓ Resposta correta".
- Balão do Apresentador: "Não foi dessa vez. A resposta certa era 2, Tratado de Tordesilhas. Você leva R$ 2.500." + botão **Ver resultado**.

### 6.7 Ajuda: Pular
- Botão "Pular" com 3 lâmpadas (acesa = disponível) e o texto "2 restantes".
- **Solver achou substituta:** o cartão sai esticado para a esquerda e o novo entra quicando pela direita (anim. A8). Balão do **Solver CLP(FD)**: "Troquei a pergunta: mesmo nível, tema diferente da anterior e da próxima."
- **Solver recusou (`substituir_pergunta/6` falha). Decisão da Alane: o pulo não é gasto.**
  - O jogador precisa ver, em 3 lugares ao mesmo tempo, que a ajuda **não** foi consumida:
    1. **Lâmpadas do botão:** a lâmpada que ia apagar dá uma piscada e volta acesa (anim. A16). O contador continua igual: "●●○ 2 restantes".
    2. **Selo no botão:** abaixo do botão Pular aparece o selo "Pulo devolvido" (pílula `creme`, texto `contorno`, ícone ↩), até o fim da rodada.
    3. **Balão do Solver**, com ícone ⊘ e **sem vermelho**, porque o jogador não errou.
  - O cartão balança "não, não" (anim. A9) e a pergunta continua a mesma.
  - Pular fica desabilitado **só nesta rodada**, porque tentar de novo daria o mesmo resultado. Motivo escrito: "Sem substituta válida nesta rodada". Na próxima rodada volta ao normal, com os mesmos pulos.
  - O balão fica até o jogador responder, para a demonstração ao vivo.

```text
 ╭─ Solver CLP(FD) ─────────────────────────────────────────────────────────╮
 │ ⊘  Recusei a troca. Nenhuma pergunta do banco respeita as regras desta   │
 │    rodada (mesmo nível, sem repetir, tema diferente da anterior e da      │
 │    próxima, no máximo 3 por tema).                                        │
 │    Seu pulo não foi gasto: você continua com 2.                           │
 ╰───────────────────────────────────────────────────────────────────────────╯
 ═════════ mesa ═══════════════════════════════════════════════════════════════
  [⤴ Pular  ●●○ 2 restantes]  [🂠 Cartas  1 uso]        [✋ Parar com R$ 5.000]
   (desabilitado)
   ↩ Pulo devolvido
   Sem substituta válida nesta rodada
```

| Texto | Onde | Regra de escrita |
| :--- | :--- | :--- |
| "Recusei a troca." | 1ª frase do balão | Diz o que aconteceu, na voz do solver |
| Lista das regras | 2ª frase | Mostra o método na demo (R5) |
| "Seu pulo não foi gasto: você continua com N." | Última frase, em negrito | Responde a dúvida do jogador; N é o número real |
| "Pulo devolvido" | Selo sob o botão | Confirma no próprio botão |
| "Sem substituta válida nesta rodada" | Motivo do desabilitado | Explica por que não dá para tentar de novo |
- Desabilitado também quando: pulos = 0, rodada 10 ("Não dá para pular a pergunta do milhão"), ou durante confirmação e resultado.

### 6.8 Ajuda: Cartas
- **Decisão da Alane: 1 uso por partida**, na rodada que o jogador escolher, **inclusive na rodada 10** (confirmado em 03/12). Só o Pulo é proibido na rodada 10.
- Ao usar: 3 cartas viram na frente do cartão (anim. A10); K delas mostram um X. As alternativas eliminadas ficam no estado **Eliminada**.
- Balão do Solver: "Tirei K carta(s). Eliminei K alternativa(s) errada(s): 1 e 4."
- Depois: botão desabilitado, texto "Cartas usadas".

### 6.9 Parar
- Botão "Parar com R$ 5.000", com faixa de perigo amarelo/preto na borda inferior (`cartoon-01`).
- Diálogo modal com o Apresentador: "Parar agora e levar R$ 5.000?" Botões **Parar e levar R$ 5.000** e **Continuar jogando** (foco inicial na opção segura). Entra com anim. A11.
- Rodada 1: "Parar sem prêmio".

### 6.10 Fim de jogo

| Variante | Fala do Apresentador | Valor | Efeito |
| :--- | :--- | :--- | :--- |
| Ganhou | "Você ganhou o milhão!" | R$ 1.000.000 em placa amarela | Contagem do valor + estrelas (anim. A12), uma vez |
| Errou | "Fim de jogo na rodada N." | coluna *Errar* | Holofotes baixam (anim. A13) |
| Parou | "Você parou na rodada N." | coluna *Parar* | Holofotes baixam (anim. A13) |

- Abaixo: "Acertos: 5 de 10. Pulos usados: 1 de 3. Cartas: usadas, 2 eliminadas."
- Botões **Jogar de novo** e **Ver trilha desta partida**.

### 6.11 Inspeção da Trilha: "Arquivo do solver"
- Inspirada nas caixas e pastas de `cartoon-05`: a tabela fica numa "pasta" creme com aba ("Trilha da partida") e contorno de cartoon.
- Tabela HTML real (`<table>`, `<caption>`, cabeçalhos): Rodada, ID, Nível, Tema, Regra conferida.
- Cada regra (R1–R4) tem um carimbo: "✓ Conferida" (verde com texto escuro) ou "✗ Não confere" (vermelho-escuro com texto creme). Nunca só cor.
- Linhas de pulo: "Pulada → ID 12".
- Sem animação, exceto os carimbos aparecendo em sequência (anim. A14).

### 6.12 Benchmark: "Oficina do benchmark"

**Decisão da Alane:** a tela fica na interface. A conexão com o back-end (`benchmark.pl` da Laura) vem depois; até lá a tela existe com todos os estados desenhados.

- Faixa de perigo amarelo/preto no topo da tela (`cartoon-01`). Tabela em fundo `creme` com `--traco`.
- Colunas: cenário, método, inferências, tempo (ms), resultado. Os números nos desenhos abaixo são **marcadores**, não dados reais.
- Barras: CLP(FD) em `laranja` chapado, Generate-and-Test em hachura `ciano-escuro` (diferença por padrão, não só cor). Valor escrito ao lado de cada barra. Acima de 100× de diferença: escala logarítmica, com o aviso escrito.
- Botão primário **Rodar benchmark** e secundário **Voltar ao início** em todos os estados.

#### Estado 1: Vazio
```text
 ▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚ (faixa de perigo)
 Oficina do benchmark
 Mesmo problema (partida de 10 rodadas, regras R1–R4), dois métodos.
 ╭──────────────────────────────────────────────────────────────╮
 │ Ainda não rodado. Clique em Rodar benchmark para comparar     │
 │ CLP(FD) e Generate-and-Test.                                  │
 ╰──────────────────────────────────────────────────────────────╯
 [ Rodar benchmark ]   [ Voltar ao início ]
```
- Tabela não aparece; o espaço tem o texto de convite.
- **Modo dados de teste (decisão da Alane, 03/12):** enquanto o `benchmark.pl` da Laura não existir, Rodar benchmark fica **habilitado** e preenche a tela com dados de teste fixos (mock). Para não confundir com medição real na apresentação:
  - selo fixo no topo da tabela: "⚠ Dados de teste: não são medições reais" (pílula `amarelo`, texto `contorno`, 12,98:1);
  - legenda da tabela termina com "(dados de teste)", e o leitor de tela anuncia "Benchmark concluído com dados de teste.";
  - quando a Laura entregar, o selo some e os dados passam a vir do servidor. A troca é só de fonte de dados; o desenho não muda.
- Quem define o formato do mock e como trocar para os dados reais é o Software Architect.

#### Estado 2: Carregando
```text
 ⚙ ⚙ ⚙  Rodando o benchmark… há 12 s
 O Generate-and-Test testa combinações uma a uma e pode levar mais tempo.
 [ Aguarde… ] (desabilitado)   [ Voltar ao início ]
```
- Engrenagens giram (anim. A15) e param em 10 s, mas o contador de segundos continua.
- Região `aria-busy="true"`; anúncio "Rodando o benchmark." no início, sem anunciar cada segundo.
- Voltar ao início continua habilitado.

#### Estado 3: Com resultado
```text
 Cenário              │ Método            │ Inferências │ Tempo (ms) │ Resultado
 Partida válida       │ CLP(FD)           │     12.345  │        8   │ ✓ Solução
 Partida válida       │ Generate-and-Test │  9.876.543  │     4.210  │ ✓ Solução
 Restrição impossível │ CLP(FD)           │        321  │        1   │ ⊘ Falha detectada
 Restrição impossível │ Generate-and-Test │          —  │   60.000   │ ⏱ Esgotou o limite de 60 s
 (números acima são marcadores de exemplo)

 Inferências, escala logarítmica
 CLP(FD)            ▇▇▇                         12.345
 Generate-and-Test  ▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤▤   9.876.543

 ╭─ Solver CLP(FD) ───────────────────────────────────────────────╮
 │ Na restrição impossível, detectei a falha por propagação,        │
 │ sem testar combinações.                                          │
 ╰──────────────────────────────────────────────────────────────────╯
 [ Rodar de novo ]   [ Voltar ao início ]
```
- "Tempo esgotado" do Generate-and-Test é um **resultado**, não um erro: célula com ⏱ e o limite escrito (o limite vem do back-end).
- Anúncio: "Benchmark concluído." O foco vai para o `<caption>` da tabela.

#### Estado 4: Erro
```text
 ╭─ Sistema ───────────────────────────────────────────────────────╮
 │ ⚠  O benchmark não terminou: o servidor respondeu com erro.      │
 │    Confira se `main.pl` está rodando e tente de novo.            │
 ╰──────────────────────────────────────────────────────────────────╯
 [ Tentar de novo ]   [ Voltar ao início ]
```
- Balão de erro técnico (§7.7): borda esquerda `vermelho`, `role="alert"`, recebe o foco.
- Se havia um resultado anterior, ele continua visível abaixo, com a nota "Resultado da execução anterior".

| Estado | Botão principal | Anúncio | Foco |
| :--- | :--- | :--- | :--- |
| Vazio | Rodar benchmark | — | Rodar benchmark |
| Com resultado de teste (mock) | Rodar de novo | "Benchmark concluído com dados de teste." | Legenda da tabela |
| Carregando | Aguarde… (desabilitado) | "Rodando o benchmark." | Fica onde estava |
| Com resultado | Rodar de novo | "Benchmark concluído." | Legenda da tabela |
| Erro | Tentar de novo | Texto do erro (`role="alert"`) | Balão de erro |

---

## 7. Componentes, estados e SVG

Todo SVG decorativo leva `aria-hidden="true"` e `focusable="false"`. Ícones dentro de botões também, porque o botão tem texto visível.

### 7.1 Cenário (palco)

**Referência:** `millionaire-01` (palco circular, holofotes, plateia em arco) e `millionaire-03` (piso com raios). Tudo em cor chapada.

| Estado | Visual |
| :--- | :--- |
| Apagado (antes do Início) | Holofotes com opacidade 0; piso em `noite` |
| Aceso (jogo) | 4 cones `creme` a 10% de opacidade; anéis do piso em `azul` e `ciano` |
| Suspense | Cones 2 e 3 giram para o centro (anim. A4) |
| Acerto | Cones ficam a 16% por 400 ms |
| Fim (errou/parou) | Cones baixam a 4% |

```svg
<!-- ESPECIFICAÇÃO: palco de fundo, 1280×720, preserveAspectRatio="xMidYMax slice" -->
<svg viewBox="0 0 1280 720" aria-hidden="true" focusable="false">
  <rect width="1280" height="720" fill="#0D1B5C"/>
  <!-- plateia em arco: silhuetas sem rosto -->
  <g id="plateia" fill="#2D5BE3">
    <path d="M0 430 Q640 300 1280 430 L1280 480 Q640 350 0 480 Z"/>
    <path d="M0 380 Q640 250 1280 380 L1280 420 Q640 290 0 420 Z" opacity=".6"/>
  </g>
  <!-- holofotes: cones sólidos translúcidos, sem desfoque -->
  <g id="holofotes" fill="#FFFDF5">
    <polygon id="holofote-1" points="140,0 200,0 420,560 80,560"  opacity=".10"/>
    <polygon id="holofote-2" points="480,0 530,0 700,560 420,560" opacity=".10"/>
    <polygon id="holofote-3" points="750,0 800,0 860,560 580,560" opacity=".10"/>
    <polygon id="holofote-4" points="1080,0 1140,0 1200,560 860,560" opacity=".10"/>
  </g>
  <!-- piso circular em anéis + raios -->
  <g id="piso">
    <ellipse cx="640" cy="720" rx="760" ry="170" fill="#1F43B8" stroke="#0A0F2E" stroke-width="4"/>
    <ellipse cx="640" cy="720" rx="560" ry="120" fill="none" stroke="#16B3D0" stroke-width="4"/>
    <ellipse cx="640" cy="720" rx="360" ry="76"  fill="none" stroke="#16B3D0" stroke-width="3"/>
    <g stroke="#FF8A1F" stroke-width="3" stroke-linecap="round" opacity=".7">
      <line x1="640" y1="720" x2="140"  y2="600"/>
      <line x1="640" y1="720" x2="400"  y2="565"/>
      <line x1="640" y1="720" x2="880"  y2="565"/>
      <line x1="640" y1="720" x2="1140" y2="600"/>
    </g>
  </g>
  <!-- treliça de luz no topo, como em millionaire-01, simplificada -->
  <path id="trelica" d="M240 18 H1040" stroke="#2D5BE3" stroke-width="8" stroke-linecap="round"/>
</svg>
```

### 7.2 Mesa

**Referência:** mesa central de `millionaire-01`; fliperama de `cartoon-02`; lâmpadas de `cartoon-04`.

A mesa é a base da coluna do palco. Os 3 botões de ajuda ficam nela, como botões de fliperama. A fileira de lâmpadas é decoração.

| Estado | Lâmpadas | Botões |
| :--- | :--- | :--- |
| Normal | `rosa` e `amarelo` alternadas, apagadas (opacidade 0,35) | Habilitados conforme regra |
| Suspense | Acendem em sequência, 1 volta em 0,8 s (anim. A4) | Todos desabilitados |
| Acerto | Todas acesas por 400 ms | Desabilitados até "Próxima" |
| Erro e Fim | Apagadas | Desabilitados |

```svg
<!-- ESPECIFICAÇÃO: frente da mesa, largura da coluna do palco -->
<svg viewBox="0 0 920 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <!-- tampo -->
  <path d="M20 22 H900 L912 34 H8 Z" fill="#2D5BE3" stroke="#0A0F2E" stroke-width="4" stroke-linejoin="round"/>
  <!-- frente -->
  <rect x="8" y="34" width="904" height="58" rx="14" fill="#1F43B8" stroke="#0A0F2E" stroke-width="4"/>
  <!-- lâmpadas: 23 círculos, cx = 30 + 38*i; cores alternadas rosa/amarelo -->
  <g id="lampadas" stroke="#0A0F2E" stroke-width="2">
    <circle class="lampada" cx="30" cy="12" r="7" fill="#FF3D8B" opacity=".35"/>
    <circle class="lampada" cx="68" cy="12" r="7" fill="#FFD23F" opacity=".35"/>
    <!-- … repetir até cx = 866 … -->
  </g>
</svg>
```

### 7.3 Cartão da pergunta

**Referência:** faixa larga da pergunta de `millionaire-02` e `millionaire-04`, com contorno e sombra de `cartoon-03`.

| Parte | Especificação |
| :--- | :--- |
| Caixa | Fundo `azul`, `--traco`, `--borda-placa` por dentro, `--raio-cartao`, `--sombra-dura` |
| Enunciado | `--tipo-pergunta`, cor `creme`, alinhado à esquerda, máx. 3 linhas |
| Faixa de risco | Linha inferior do cartão, `--tipo-corpo`: "Se acertar R$ 10.000", "Se parar R$ 5.000", "Se errar R$ 2.500" em 3 grupos separados por 24 px, sem pontos médios |
| Parafusos | 2 círculos de 6 px `ciano` nos cantos superiores (detalhe de placa de oficina, `cartoon-01`) |

| Estado | Visual |
| :--- | :--- |
| Normal | Como acima |
| Entrando | Cai de cima e quica (anim. A2) |
| Trocando (pulo) | Sai esticado para a esquerda, novo entra pela direita (anim. A8) |
| Recusa do solver | Balança ±4° duas vezes (anim. A9) |
| Carregando | Enunciado substituído por "Montando a pergunta…", sem animação de texto |

### 7.4 Alternativa

**Referência:** grade 2×2 e prefixo colorido de `millionaire-02`; correta verde de `millionaire-04`; traço e "pulo" de cartoon.

Estrutura: `<fieldset>` com `<legend>` (o enunciado) e 4 `<input type="radio">` nativos. Cada rótulo é uma **faixa com pontas** com a **bolacha numerada** à esquerda.

#### Forma: faixa com pontas cartoon (decisão da Alane, 03/12)
Inspirada nas faixas de `millionaire-02` e `millionaire-04`, redesenhada no traço de cartoon. O que muda em relação ao programa: traço grosso escuro, sombra dura deslocada, cor chapada, pontas com ângulo de desenho e **sem** logotipo, sem degradê, sem brilho e sem as linhas horizontais que ligam as faixas à borda da tela.

```text
      ____________________________________________
     ╱ (2)  Tratado de Tordesilhas                ╲      ← ponta de 26 px nos dois lados
    ◀                                              ▶     ← vértice na metade da altura
     ╲____________________________________________╱
        ▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚      ← sombra dura 6 px, mesma forma
```

| Medida | Valor |
| :--- | :--- |
| `--ponta` (profundidade de cada ponta) | 26 px (20 px abaixo de 640 px de largura) |
| Vértice | Na metade da altura, mesmo quando o texto quebra em 2 linhas |
| Traço | 4 px `contorno` |
| Aro interno | 3 px `ciano` (dentro do traço) |
| Padding do texto | `--ponta` + 12 px à esquerda (bolacha), `--ponta` + 8 px à direita |
| Sombra dura | Mesma forma deslocada 6 px × 6 px, `contorno` |

**Construção em camadas** (porque `border` e `box-shadow` não seguem uma forma recortada). Todas usam o mesmo polígono; só o recuo muda:

| Camada | Cor | Recuo em relação à faixa | Quando aparece |
| :--- | :--- | :--- | :--- |
| 0. Anel de foco | `amarelo` | −7 px (maior que a faixa) | Só em `:focus-visible` |
| 0b. Anel interno do foco | `contorno` | −3 px | Só em `:focus-visible` |
| 1. Sombra dura | `contorno` | 0, deslocada 6 px × 6 px (8 px no hover, 2 px pressionado) | Sempre, exceto Eliminada e Desabilitada |
| 2. Traço | `contorno` | 0 | Sempre |
| 3. Aro | `ciano` (ou a cor da borda do estado) | 4 px | Sempre |
| 4. Preenchimento | cor de fundo do estado | 7 px | Sempre |

```css
/* ESPECIFICAÇÃO — não é arquivo de produção */
.faixa { --ponta: 26px;
  --forma: polygon(var(--ponta) 0, calc(100% - var(--ponta)) 0, 100% 50%,
                   calc(100% - var(--ponta)) 100%, var(--ponta) 100%, 0 50%); }
.faixa > .camada { position:absolute; clip-path: var(--forma); }
/* cada camada da tabela acima = um .camada com inset e background próprios */
@media (forced-colors: active) {
  .faixa > .camada { clip-path: none; }            /* volta a ser retângulo com borda do sistema */
  .faixa { border: 3px solid CanvasText; }
}
```

- O anel de foco segue a forma da faixa (camadas 0 e 0b), sem usar `outline`, porque o `outline` sairia retangular.
- Em `forced-colors`, as pontas somem e a faixa vira retângulo com borda do sistema: estado e foco continuam visíveis.
- Na tela de 1280×720 cada faixa tem ~442 px de largura; o texto útil fica com ~350 px (até 2 linhas de 22,5 px).

```svg
<!-- ESPECIFICAÇÃO: bolacha numerada, 40×40 -->
<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false">
  <circle cx="20" cy="20" r="17" fill="#FF8A1F" stroke="#0A0F2E" stroke-width="3"/>
  <text x="20" y="27" text-anchor="middle" font-family="Lilita One, sans-serif"
        font-size="22" fill="#0A0F2E">2</text>
</svg>
```

| Estado | Preenchimento (camada 4) | Aro (camada 3) | Texto | Bolacha | Marca extra | Animação |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Normal** | `azul` | `ciano` | `creme` | `laranja` | — | — |
| **Hover** | `azul` | `ciano` | `creme` | `laranja` | Sombra 8 px, faixa sobe 2 px | CSS, 120 ms (sem GSAP) |
| **Foco** | igual ao estado atual | igual | — | — | Camadas 0 e 0b visíveis (anel na forma da faixa) | nenhuma |
| **Pressionado** | `azul` | `ciano` | `creme` | `laranja` | Sombra 2 px, faixa desce 4 px | CSS, 120 ms |
| **Selecionada** | `laranja` | `contorno` | `contorno` | `creme` com número `contorno` | "● Escolhida" | A3 |
| **Correta** | `verde` | `contorno` | `contorno` | `creme` | "✓ Correta" ou "✓ Resposta correta" | A5 |
| **Errada** | `vermelho-escuro` | `vermelho` | `creme` | `creme` | "✗ Sua resposta" | A7 |
| **Eliminada (Cartas)** | Hachura `desab` / `desab-hachura` | `desab-texto`, sem sombra | `desab-texto`, riscado | `desab`, número riscado | Selo "✕ Eliminada" | A10 |
| **Desabilitada** (depois da resposta) | `desab` | `desab`, sem sombra | `desab-texto` | `desab` | — | — |

#### Estado "Eliminada" em detalhe (ajuste de 03/12 sobre a v2.1 aprovada)

> **Ajuste, não versão nova.** A borda tracejada da v1 não sobrevive ao recorte da faixa com pontas (a borda some no `clip-path`). Pedido do Software Architect para destravar o Lote 6. O resto da v2.1 aprovada não muda.

**Sinal escolhido: 3 sinais juntos, nenhum deles na borda.**

1. **Selo com a palavra "Eliminada"** (sinal principal, por texto): pílula `creme`, traço 2 px `contorno`, texto `contorno` em `--tipo-nota` 700, com o ícone de carta com X (`cartas` da §7.6 com um ✕ por cima). Fica dentro da faixa, alinhado à direita, antes da ponta direita (recuo `--ponta` + 8 px).
2. **Texto riscado** (sinal de forma): linha horizontal de 3 px em `desab-texto` sobre o texto da alternativa e sobre o número da bolacha. Fica no meio do texto, não na borda, então o recorte não corta.
3. **Hachura no preenchimento** (sinal de textura): listras diagonais a 45°, 6 px `desab` + 6 px `desab-hachura`. É um padrão SVG chapado, igual à faixa de perigo da §7.6, **não um gradiente**. Ocupa a camada 4 inteira, então segue a forma com pontas.

```text
      __________________________________________________
     ╱░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░╲
    ◀░ (1̶)  T̶r̶a̶t̶a̶d̶o̶ ̶d̶e̶ ̶V̶e̶r̶s̶a̶l̶h̶e̶s̶░░░░░╭─────────────╮░▶
     ╲░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│ 🂠✕ Eliminada │░╱
      ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╰─────────────╯‾
      sem sombra dura · ░ = hachura diagonal · texto e número riscados
```

**Cor nova (só para este estado):**

| Token | Hex | Uso |
| :--- | :--- | :--- |
| `--cor-desab-hachura` | `#2B3766` | Listra escura da hachura da Eliminada |

**Contraste conferido** (mesma fórmula do WCAG da §4.2):

| Texto ou elemento | Fundo | Razão | Resultado |
| :--- | :--- | ---: | :--- |
| `desab-texto` (texto riscado) | listra `desab` `#3A4A80` | 5,32 : 1 | AA |
| `desab-texto` (texto riscado) | listra `desab-hachura` `#2B3766` | 7,15 : 1 | AAA |
| `contorno` (palavra "Eliminada") | `creme` (selo) | 18,40 : 1 | AAA |
| `desab-texto` (risco, não-texto) | `desab` / `desab-hachura` | 5,32 / 7,15 : 1 | ✓ ≥ 3:1 |

O texto fica legível nas duas listras, então a hachura não derruba o AA. A diferença entre as duas listras é baixa (1,34:1) de propósito: a hachura é textura de reforço, e os sinais obrigatórios são a palavra e o risco.

**Como não confundir com os outros estados:**

| Estado | Preenchimento | Texto | Marca | Quando aparece |
| :--- | :--- | :--- | :--- | :--- |
| Eliminada | Hachura azul-acinzentada | Riscado | Selo "✕ Eliminada" | Logo depois de usar as Cartas, ainda **antes** de responder |
| Errada | `vermelho-escuro` liso | Normal, `creme` | "✗ Sua resposta" | Só **depois** de confirmar a resposta |
| Desabilitada | `desab` liso | Normal, sem risco | Nenhuma | Só **depois** da resposta, nas que não foram escolhidas |

- Uma alternativa eliminada **continua Eliminada** depois da resposta (não vira Desabilitada), para a tela de resultado mostrar o que as Cartas tiraram.
- A correta nunca é eliminada (R6), então Eliminada e Correta não se misturam.

**Modo de alto contraste do Windows (`forced-colors: active`):**
- A faixa vira retângulo (§7.4) e a hachura some (o padrão SVG é decorativo e fica oculto nesse modo).
- Continuam: o **texto riscado** (o risco é decoração de texto e usa a cor do sistema `GrayText`), a **palavra "Eliminada"** no selo e o estado desabilitado nativo, que o sistema pinta em `GrayText`.
- Como no alto contraste a faixa já é retângulo, aí pode usar borda tracejada `GrayText` de 3 px como reforço; ela não sofre recorte nesse modo.

**Leitor de tela:**
- O `input type="radio"` fica `disabled`, então o leitor diz "indisponível" (ou "esmaecido", conforme o leitor).
- Nome acessível completo: **"1, Tratado de Versalhes, eliminada pelas Cartas"**. Lido junto: "1, Tratado de Versalhes, eliminada pelas Cartas, botão de opção, indisponível".
- O selo e o ícone ficam ocultos para o leitor (o texto já está no nome acessível), para não ler "Eliminada" duas vezes.
- No momento do uso, o anúncio da §9.4 continua: "2 alternativas eliminadas: 1 e 4."
- Setas e teclas `1`–`4` pulam as eliminadas; apertar a tecla de uma eliminada não faz nada e não muda o foco.

**Animação (A10, sem mudar o catálogo):** o "risco" de A10 é a linha sobre o texto, desenhada da esquerda para a direita (escala horizontal 0 → 1); o selo salta com `--ease-salto`. Com `prefers-reduced-motion`, risco e selo aparecem prontos.

- Altura mínima 68 px; texto quebra linha; as duas faixas da mesma linha ficam com a mesma altura.
- O cartão da pergunta (§7.3) continua com cantos arredondados de letreiro, de propósito: a pergunta é a placa do palco, e as faixas com pontas são o que o jogador escolhe.
- Área de toque mínima 48×48 px em qualquer largura.

### 7.5 Escada de prêmios

**Referência:** `millionaire-03` (escada à direita, degrau atual destacado em laranja); alvo de `cartoon-01` como marcador.

- Lista ordenada (`<ol>`) com 10 degraus de 44 px; o 10 fica no topo.
- Fundo da coluna: `noite`, com `--traco` à esquerda.
- Rodada 10 separada por linha dupla `amarelo` e rótulo "Milhão".
- Não interativa (sem foco).

| Estado do degrau | Visual | Texto para leitor de tela |
| :--- | :--- | :--- |
| Conquistado | "✓" + valor em `creme` | "R$ 5.000, conquistado" |
| Atual | Placa `amarelo`, `--raio-degrau`, `--traco`, texto `contorno`, alvo à esquerda | `aria-current="step"`: "R$ 10.000, rodada atual" |
| Futuro | Valor em `futuro` | "R$ 25.000" |
| Perdido (fim por erro) | Degrau atual vira `vermelho-escuro` com "✗" e texto `creme` | "R$ 10.000, não alcançado" |

```svg
<!-- ESPECIFICAÇÃO: alvo do degrau atual, 24×24 (cartoon-01) -->
<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="12" r="10.5" fill="#E8333A" stroke="#0A0F2E" stroke-width="2"/>
  <circle cx="12" cy="12" r="6.5"  fill="#FFFDF5"/>
  <circle cx="12" cy="12" r="3"    fill="#E8333A"/>
</svg>
```

### 7.6 Botões de ajuda e de ação

**Referência:** ajudas ovais de `millionaire-03` e `millionaire-05`; botões com ícone quadrado de `cartoon-02` e `cartoon-03`; faixa de perigo de `cartoon-01`.

| Botão | Forma | Normal | Detalhe |
| :--- | :--- | :--- | :--- |
| Pular | Pílula, `--traco`, `--sombra-dura` | Fundo `ciano`, texto `contorno`, ícone ⤴ | 3 lâmpadas SVG (acesa `amarelo`, apagada `desab`) + "2 restantes" |
| Cartas | Pílula | Fundo `ciano`, texto `contorno`, ícone de leque de cartas | "1 uso" |
| Parar | Pílula | Fundo `creme`, texto `contorno`, ícone de mão | Faixa de perigo de 8 px na base, valor no texto |
| Primário (Jogar, Confirmar, Próxima) | Pílula | Fundo `laranja`, texto `contorno` | Seta ▶ só no "Próxima pergunta" (`cartoon-03`) |
| Secundário (Mudar, Continuar jogando, Voltar) | Pílula | Fundo `creme`, texto `contorno` | — |

| Estado (todos) | Visual |
| :--- | :--- |
| Hover | `--sombra-dura-hover`, sobe 2 px (CSS 120 ms) |
| Foco | `--foco` |
| Pressionado | `--sombra-dura-press`, desce 4 px |
| Ocupado | Texto "Aguarde…", desabilitado, sem animação |
| Desabilitado | Fundo `desab`, texto `desab-texto`, sem sombra; **motivo escrito abaixo** em `--tipo-nota` `creme` |
| Usado (Cartas) | Desabilitado + "Cartas usadas" |
| Pulo devolvido (solver recusou) | Desabilitado só nesta rodada; lâmpadas **iguais** às de antes; selo "↩ Pulo devolvido" (`creme`/`contorno`) + motivo "Sem substituta válida nesta rodada". Volta ao normal na rodada seguinte |

```svg
<!-- ESPECIFICAÇÃO: ícones 24×24, traço contorno 2.5, pontas redondas -->
<!-- Pular: seta em arco com linhas de velocidade -->
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
     stroke="#0A0F2E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 18 C4 9 11 5 19 7"/><path d="M15 3 L19 7 L15 11"/>
  <path d="M2 12 H5"/><path d="M3 15 H6"/>
</svg>
<!-- Cartas: 3 cartas em leque -->
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"
     stroke="#0A0F2E" stroke-width="2" stroke-linejoin="round">
  <rect x="3"  y="6" width="9" height="13" rx="1.5" fill="#FFFDF5" transform="rotate(-15 7 12)"/>
  <rect x="7.5" y="5" width="9" height="13" rx="1.5" fill="#FFFDF5"/>
  <rect x="12" y="6" width="9" height="13" rx="1.5" fill="#FF8A1F" transform="rotate(15 16 12)"/>
</svg>
<!-- Parar: mão aberta -->
<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="#FFFDF5"
     stroke="#0A0F2E" stroke-width="2" stroke-linejoin="round">
  <path d="M7 12 V6 a1.5 1.5 0 0 1 3 0 V11 V4.5 a1.5 1.5 0 0 1 3 0 V11 V5.5 a1.5 1.5 0 0 1 3 0 V12
           l1.2-1.5 a1.5 1.5 0 0 1 2.3 1.9 L16 19 a4 4 0 0 1-3 1.5 H11 a4 4 0 0 1-4-4 Z"/>
</svg>
<!-- Lâmpada do contador de pulos: 12×12; acesa fill #FFD23F, apagada fill #3A4A80 -->
<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
  <circle cx="6" cy="6" r="5" fill="#FFD23F" stroke="#0A0F2E" stroke-width="2"/>
</svg>
<!-- Faixa de perigo (base do Parar e topo da Oficina): padrão 16×16 -->
<svg width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="perigo" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="16" fill="#FFD23F"/><rect x="8" width="8" height="16" fill="#0A0F2E"/>
    </pattern>
  </defs>
</svg>
```

### 7.7 Balões de diálogo

**Referência:** barra superior com nome do falante de `cartoon-02`, `cartoon-04`, `cartoon-05`; balão branco com rabicho de `cartoon-03`; faixa de parabéns de `millionaire-04`.

**Tipo 1: Barra do Apresentador** (topo da coluna do palco)
- Fundo `ciano`, base de 4 px `ciano-escuro`, `--raio-balao` só nos cantos inferiores, `--traco`.
- Nome do falante numa pílula `contorno` com texto `amarelo` em `--tipo-falante`. Fala em `--tipo-corpo` `contorno`.
- Região `aria-live="polite"`.

**Tipo 2: Balão de fala** (espaço reservado acima da mesa)
- Corpo: fundo `creme`, `--traco`, `--raio-balao`, `--sombra-dura`, texto `ciano-escuro` ou `contorno`.
- Rabicho SVG apontando para cima, na direção da alternativa citada (ou centralizado).
- Nome do falante à esquerda na pílula `contorno`/`amarelo`.

| Variante | Falante | Ícone | Borda esquerda extra | Botões | Papel ARIA |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Confirmação | Apresentador | — | — | Confirmar, Mudar | — (foco vai para Confirmar) |
| Acerto | Apresentador | ✓ em círculo `verde` | 8 px `verde` | Próxima pergunta ▶ | `role="status"` |
| Erro | Apresentador | ✗ em círculo `vermelho` | 8 px `vermelho` | Ver resultado | `role="status"` |
| Solver trocou | Solver CLP(FD) | ⤴ | 8 px `ciano` | — | `role="status"` |
| Solver recusou | Solver CLP(FD) | ⊘ | 8 px `contorno` | — | `role="status"` |
| Cartas | Solver CLP(FD) | leque de cartas | 8 px `laranja` | — | `role="status"` |
| Erro técnico | Sistema | ⚠ | 8 px `vermelho` | Tentar de novo | `role="alert"`, recebe foco |

```svg
<!-- ESPECIFICAÇÃO: rabicho do balão, 28×18, encaixado na borda de cima do corpo (sobreposição de 4 px) -->
<svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" focusable="false">
  <path d="M2 18 L14 2 L26 18" fill="#FFFDF5" stroke="#0A0F2E" stroke-width="4" stroke-linejoin="round"/>
  <rect x="4" y="15" width="20" height="4" fill="#FFFDF5"/>
</svg>
<!-- Ícones de estado 20×20 -->
<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><!-- ✓ -->
  <circle cx="10" cy="10" r="9" fill="#29C25A" stroke="#0A0F2E" stroke-width="2"/>
  <path d="M5.5 10.5 L8.5 13.5 L14.5 6.5" fill="none" stroke="#0A0F2E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><!-- ✗ -->
  <circle cx="10" cy="10" r="9" fill="#E8333A" stroke="#0A0F2E" stroke-width="2"/>
  <path d="M6.5 6.5 L13.5 13.5 M13.5 6.5 L6.5 13.5" stroke="#FFFDF5" stroke-width="2.5" stroke-linecap="round"/>
</svg>
<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><!-- ⊘ recusa do solver -->
  <circle cx="10" cy="10" r="8" fill="#FFFDF5" stroke="#0A0F2E" stroke-width="2.5"/>
  <path d="M4.5 15.5 L15.5 4.5" stroke="#0A0F2E" stroke-width="2.5" stroke-linecap="round"/>
</svg>
```

### 7.8 Diálogo de Parar
- `<dialog>` nativo, fundo `creme`, `--traco`, `--raio-cartao`, `--sombra-dura`, faixa de perigo de 8 px no topo.
- Fundo atrás: `noite` a 70% de opacidade (cor chapada, sem desfoque).

### 7.9 Estrelas do "ganhou o milhão"

```svg
<!-- ESPECIFICAÇÃO: estrela de 5 pontas, 32×32; 16 cópias, cores amarelo, laranja, rosa, ciano -->
<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <path d="M16 2 L20 12 L30 12.5 L22 19 L25 30 L16 24 L7 30 L10 19 L2 12.5 L12 12 Z"
        fill="#FFD23F" stroke="#0A0F2E" stroke-width="2.5" stroke-linejoin="round"/>
</svg>
```

---

## 8. Animações GSAP

### 8.1 Regras gerais
- **GSAP 3**, servido localmente (sem CDN; a demo pode rodar sem internet). Só os eases nativos, sem plugins. A Alane liberou o Software Architect para definir o caminho local (exemplo dela: `web/js/gsap.min.js`) e a ordem de carregamento.
- Toda animação usa `gsap.matchMedia()` com duas condições: `(prefers-reduced-motion: no-preference)` e `(prefers-reduced-motion: reduce)`.
- **Interrompível:** qualquer tecla ou clique durante uma animação chama `timeline.progress(1)` e aplica o estado final. O jogador nunca espera.
- **Estado vem do DOM, não da animação:** a classe de estado (`.selecionada`, `.correta`…) é aplicada antes; a animação só enfeita. Se o GSAP não carregar, o jogo funciona igual, sem movimento.
- Anima só `transform` e `opacity` (e `stroke-dashoffset` no risco das eliminadas).
- Nada pisca mais de 3 vezes por segundo (WCAG 2.3.1). Nada se move sozinho por mais de 5 s (WCAG 2.2.2).

### 8.2 Catálogo

| ID | O que anima | Gatilho | Duração | Easing | Estado final | Com `reduced-motion` | Referência |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Holofotes acendem (opacidade 0 → 0,10, rotação −20° → 0) e título cai | Abrir o Início (única sequência automática) | 900 ms, escalonado 120 ms | `--ease-elastico` no título, `--ease-suave` nas luzes | Palco aceso, título parado | Tudo aparece direto, sem movimento | `millionaire-01` |
| A2 | Cartão da pergunta cai (y −60 → 0) e alternativas surgem (escala 0,6 → 1) | Nova pergunta | 700 ms + 4×80 ms | `--ease-elastico` | Cartão e placas no lugar | Troca direta; opacidade 0 → 1 em 120 ms | `millionaire-02` |
| A3 | Alternativa estica e volta (scaleX 1,08 / scaleY 0,9 → 1) | Escolher alternativa (clique ou 1–4) | 700 ms | `--ease-elastico` | Estado Selecionada | Só a troca de cor | cartoon (esticar e encolher) |
| A4 | Lâmpadas da mesa acendem em sequência; holofotes 2 e 3 apontam ao centro | Confirmar | 800 ms (1 volta; cada lâmpada acende uma única vez, em sequência; nenhuma região pisca mais de 3 vezes por segundo) | linear | Lâmpadas apagadas, resultado revelado | Sem lâmpadas nem holofotes; pausa de 300 ms com o texto "Conferindo…" | `cartoon-04`, `millionaire-01` |
| A5 | Correta faz "boing" (escala 1 → 1,12 → 1); ✓ entra girando (−30° → 0); balão salta do rabicho (escala 0 → 1) | Resposta correta | 700 ms | `--ease-elastico` (placa), `--ease-salto` (balão) | Correta verde, balão aberto | Só cores e balão; sem escala | `millionaire-04`, `cartoon-03` |
| A6 | Alvo sobe 1 degrau (y −44 px); degrau novo pinta de amarelo | Resposta correta, depois de A5 | 600 ms | `--ease-elastico` | Novo degrau atual | Troca direta | `millionaire-03`, `cartoon-01` |
| A7 | Errada treme (x: −10, 10, −6, 6, 0); certa pisca verde 1 vez | Resposta errada | 450 ms | `power1.inOut` | Errada vermelha, certa verde, balão aberto | Sem tremor; cores e balão direto | cartoon |
| A8 | Cartão sai (x → −110%, scaleX 1,25) e o novo entra (x 110% → 0) | Pulo aceito pelo solver | 250 ms saída + 700 ms entrada | `--ease-saida` / `--ease-elastico` | Nova pergunta, foco no enunciado | Troca direta do texto | cartoon (saída em disparada) |
| A9 | Cartão balança "não, não" (rotação 0, −4°, 4°, −2°, 0) | Pulo recusado pelo solver | 500 ms | `power1.inOut` | Mesma pergunta, balão do Solver aberto | Sem balanço; só o balão | cartoon |
| A10 | 3 cartas viram (rotationY 180 → 0); nas eliminadas, risco desenha (stroke-dashoffset 100% → 0) e a placa encolhe para 0,96 | Usar Cartas | 3×150 ms + 400 ms | `--ease-salto` | Placas eliminadas riscadas | Cartas não aparecem; placas já riscadas | `cartoon-02` (fliperama) |
| A11 | Diálogo de Parar salta (escala 0,8 → 1, opacidade 0 → 1) | Clicar em Parar | 400 ms | `--ease-salto` | Diálogo aberto, foco em "Continuar jogando" | Abre direto | `cartoon-03` |
| A12 | Valor conta de R$ 0 a R$ 1.000.000; 16 estrelas explodem do centro e caem | Ganhou o milhão | 1500 ms, uma vez | `power2.out` (contagem), `--ease-salto` (estrelas) | Valor final, estrelas somem | Valor final direto, sem estrelas | `millionaire-04` |
| A13 | Holofotes baixam (opacidade 0,10 → 0,04) | Fim por erro ou parada | 600 ms | `--ease-suave` | Palco à meia-luz | Troca direta | `millionaire-01` |
| A14 | Carimbos ✓/✗ da Inspeção aparecem (escala 1,4 → 1, rotação −8° → −3°) | Abrir a Inspeção | 4 × 150 ms | `--ease-salto` | Carimbos inclinados −3° | Aparecem direto, sem inclinação animada | `cartoon-05` |
| A16 | Lâmpada do pulo apaga (opacidade 1 → 0,3) e volta acesa (0,3 → 1, escala 1,4 → 1); selo "Pulo devolvido" salta | Pulo recusado pelo solver, junto com A9 | 600 ms | `power1.in` (apagar) / `--ease-elastico` (voltar) | Lâmpada acesa, contador igual, selo visível | Sem piscada; selo e balão aparecem direto | `millionaire-05`, cartoon |
| A15 | Engrenagens giram | Montando a partida / rodando benchmark | Enquanto carrega (para em 10 s) | linear | Engrenagens paradas | Paradas; só o texto | `cartoon-01` |

### 8.3 Trechos de especificação

```js
// ESPECIFICAÇÃO — não é arquivo de produção
const mm = gsap.matchMedia();

mm.add({ movimento: "(prefers-reduced-motion: no-preference)",
         reduzido:  "(prefers-reduced-motion: reduce)" }, (ctx) => {
  const { reduzido } = ctx.conditions;

  // A3 — escolher alternativa
  window.animarSelecao = (placa) => reduzido ? null :
    gsap.fromTo(placa, { scaleX: 1.08, scaleY: 0.9 },
                       { scaleX: 1, scaleY: 1, duration: 0.7, ease: "elastic.out(1, 0.4)" });

  // A5 + A6 — acerto
  window.animarAcerto = (placa, balao, alvo) => {
    if (reduzido) return null;
    return gsap.timeline()
      .to(placa, { scale: 1.12, duration: 0.15, ease: "power2.out" })
      .to(placa, { scale: 1, duration: 0.55, ease: "elastic.out(1, 0.4)" })
      .from(balao, { scale: 0, transformOrigin: "50% 0%", duration: 0.4, ease: "back.out(1.8)" }, 0.1)
      .to(alvo, { y: "-=44", duration: 0.6, ease: "elastic.out(1, 0.4)" }, 0.3);
  };

  // A9 — solver recusou o pulo
  window.animarRecusa = (cartao) => reduzido ? null :
    gsap.to(cartao, { keyframes: { rotation: [0, -4, 4, -2, 0] },
                      transformOrigin: "50% 100%", duration: 0.5, ease: "power1.inOut" });
});

// Interromper: qualquer tecla ou clique leva a animação ativa ao fim
function concluirAnimacaoAtiva(tl) { if (tl && tl.isActive()) tl.progress(1); }
```

---

## 9. Acessibilidade

### 9.1 Estrutura
- Alternativas: `fieldset` + `legend` + `input type="radio"` nativos. Nada de `div` clicável.
- Landmarks: `header` (barra do Apresentador), `main` (palco), `aside` com rótulo "Escada de prêmios".
- `<dialog>` nativo para Parar: prende o foco, `Esc` fecha, foco volta para Parar.
- Todo SVG decorativo: `aria-hidden="true"` e `focusable="false"`.
- `lang="pt-BR"`, UTF-8.

### 9.2 Teclado

| Tecla | Ação | Quando |
| :--- | :--- | :--- |
| `Tab` / `Shift+Tab` | Alternativas → balão (Confirmar/Mudar ou Próxima) → Pular → Cartas → Parar | Sempre |
| Setas | Muda a alternativa no grupo | Foco no grupo |
| `1`–`4` | Escolhe a alternativa N | Atalhos ligados |
| `Enter` | Confirma / Próxima pergunta | Balão visível |
| `Esc` | Cancela a confirmação ou fecha o diálogo | Confirmação ou diálogo aberto |
| `P` / `C` | Pular / Cartas | Atalhos ligados |
| Qualquer tecla | Leva a animação ativa ao estado final | Durante animação |

### 9.3 Foco visível
- Um padrão só: anel `contorno` de 3 px + anel `amarelo` de 4 px por fora (`--foco`). O amarelo contrasta 10,95:1 com o palco e 5,70:1 com o azul das faixas. Nas alternativas, o anel segue a forma da faixa com pontas (§7.4, camadas 0 e 0b).
- Nunca remover sem substituir. Nenhum `tabindex` positivo.
- Animações não movem o foco nem escondem o anel.

### 9.4 O que anunciar

| Evento | Foco vai para | Texto anunciado |
| :--- | :--- | :--- |
| Nova pergunta | Enunciado (h2) | "Rodada 4 de 10, nível médio, tema História, valendo R$ 10.000. [enunciado]" |
| Alternativa escolhida | Botão Confirmar | "Confirma a resposta 2, Tratado de Tordesilhas?" |
| Suspense | — | "Conferindo a resposta." |
| Acerto | Próxima pergunta | "Correta! Você agora tem R$ 10.000." |
| Erro | Ver resultado | "Errada. A resposta certa era 2, Tratado de Tordesilhas. Você leva R$ 2.500." |
| Pulo aceito | Enunciado novo | "Pergunta trocada pelo solver. Restam 2 pulos." + nova pergunta |
| Pulo recusado | 1ª alternativa (o botão Pular fica desabilitado) | "O solver recusou a troca: nenhuma pergunta respeita as regras desta rodada. Seu pulo não foi gasto. Você continua com 2 pulos." |
| Cartas | 1ª alternativa ativa | "2 alternativas eliminadas: 1 e 4." |
| Erro técnico | Balão de erro (`role="alert"`) | Texto completo do erro |

- Botões de ajuda com nome completo: "Pular pergunta, 2 de 3 restantes", "Usar as Cartas, 1 uso na partida".
- Alternativa eliminada: `disabled` + "eliminada" no nome acessível.

### 9.5 Cor, contraste e modos especiais
- Texto ≥ 4,5:1; componentes e foco ≥ 3:1 (§4.2).
- Estado nunca só por cor: ícone + palavra em todos (✓ Correta, ✗ Sua resposta, ● Escolhida, Eliminada, ⊘).
- `forced-colors: active` (alto contraste do Windows): SVG decorativo some; bordas e textos continuam; o palco vira fundo do sistema.
- Zoom de 200% sem perder conteúdo nem rolar na horizontal.

---

## 10. Responsivo

| Largura | Layout |
| :--- | :--- |
| **≥ 1024 px** | Palco com 4 holofotes e plateia; coluna central + escada de 264 px. Teste obrigatório: **1280×720 sem rolar**. |
| **640–1023 px** | Palco com 2 holofotes, sem plateia. Escada vira faixa no topo ("Rodada 4 de 10, R$ 10.000") com botão "Ver escada". Alternativas 2×2. |
| **< 640 px** | Fundo `noite` chapado, sem palco desenhado. Alternativas empilhadas. Mesa vira barra fixa no rodapé com os 3 botões. Enunciado em 1,375 rem. Animações A1 e A12 desligadas (economia de bateria). |

- Alternativa longa quebra linha; a linha da grade acompanha a placa mais alta.
- O espaço do balão continua reservado em todas as larguras.

---

## 11. Critério anti-genérico e de direitos

- ✗ Degradê, brilho, desfoque, vidro fosco, sombra borrada.
- ✗ Personagens, logotipos, nomes, vinhetas ou cenários de programas de TV ou desenhos existentes. A inspiração é de **gênero e traço**, não de marca.
- ✗ Rótulos em caixa alta; sequências "A · B · C"; seta "→" em todo botão.
- ✗ Hero de landing page, grade de cartões de "recursos", dashboard decorativo.
- ✗ Animação que roda sozinha durante a pergunta; fade em cada seção.
- ✗ Emoji como ícone; os ícones são os SVG da §7.

---

## 12. Decisões e pontos em aberto

### Aprovação
**A Alane aprovou o Design System "Auditório Cartoon" em 03/12/2026**, com os ajustes abaixo, e liberou a fase do Software Architect.

### Decisões tomadas pela Alane
1. **Alternativas em faixa com pontas cartoon:** formato inspirado no programa, com traço grosso de desenho, sem logotipo e sem degradê (§7.4).
2. **Fontes:** Lilita One e Atkinson Hyperlegible já estão em `web/fonts/` (6 arquivos `.woff2`, conferidos em 03/12) (§4.3).
3. **GSAP local:** o Software Architect define o caminho (exemplo: `web/js/gsap.min.js`) (§8.1).
4. **Cartas: 1 uso por partida**, liberadas também na rodada 10 (§6.8).
5. **Pulo não é gasto quando a troca não é possível.** O jogador continua com o pulo; a tela mostra isso nas lâmpadas, no selo "Pulo devolvido" e no balão do Solver (§6.7, §7.6, anim. A9 e A16).
6. **Benchmark na interface com dados de teste (mock)** e selo "Dados de teste" até a Laura entregar o `benchmark.pl` (§6.12).
7. **Prazo:** aplicar o Design System hoje (03/12), antes da entrega de 05/12.

### Em aberto (com o Software Architect, não com a Alane)
1. Caminho e carregamento do GSAP local.
2. Formato dos dados de teste do benchmark e como trocar para os dados reais quando o `benchmark.pl` existir.

---

## 13. Handoff

- **Issue / Card (GitHub Projects):** sem issue criada — Fase 1 (revisão), Design System "Auditório Cartoon"
- **Origem:** Product Designer
- **Próxima equipe:** Tech Lead → Software Architect (liberado pela Alane em 03/12)
- **Status:** ok (aprovado pela Alane com ajustes, já incorporados)
- **Artefatos alterados/criados:**
  - `docs/design-guide.md` (Design System, versão 2.1)
- **Premissas e decisões:**
  - Game show (palco, mesa, escada, 2×2, ajudas) + traço de cartoon (contorno grosso, cor chapada, balões, animação elástica), sem personagens nem marcas de terceiros.
  - Dois falantes sem rosto: Apresentador e Solver CLP(FD).
  - Animações GSAP só como resposta a ação, interrompíveis, com alternativa para `prefers-reduced-motion`.
  - Números 1–4 em vez de A–D; confirmação em 2 passos mantida.
  - Decisões da Alane registradas (§12): faixas com pontas cartoon; fontes em `web/fonts/`; GSAP local definido pelo Architect; Cartas 1 por partida, inclusive na rodada 10; pulo recusado não é gasto; benchmark com dados de teste e selo visível; aplicar hoje.
- **Comandos de validação rodados:**
  - Cálculo de contraste WCAG (script Python local, fora do repositório) → todo texto ≥ 4,5:1; `contorno` sobre `vermelho` = 4,43:1, por isso a errada usa `vermelho-escuro` com texto `creme`.
  - `ls web/fonts` → 6 arquivos `.woff2` presentes (Lilita One 400; Atkinson 400 e 700; latin e latin-ext).
- **O que falta / Motivo (se falhou ou devolvido):**
  - Software Architect: atualizar `docs/arquitetura.md` com o caminho do GSAP, a estrutura de `web/` para as camadas da faixa e o SVG do palco, e o formato dos dados de teste do benchmark.
