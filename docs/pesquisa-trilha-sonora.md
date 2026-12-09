# Pesquisa: trilha sonora sincronizada para o Jogo do Milhão

**Próxima ação:** escolher entre as 3 opções da seção 3 (recomendo a opção B). Nada disso está publicado nem implementado.

Data da pesquisa: 2026-12-09. Fontes: busca na web, API do GitHub e registro do npm. Tudo que não consegui confirmar está na seção 7.

## 1. Referências de jogos do tipo

- **Who Wants to Be a Millionaire** (música de Keith e Matthew Strachan). Uma wiki de fãs diz que a música de pergunta era sincronizada com um relógio que faz tique-taque. Não achei fonte confiável sobre o som de "resposta final".
- **Bibliotecas de "tension bed"** vendem música no estilo do programa (a página da Shockwave-Sound compara com Milhão e *The Weakest Link*). Servem como referência de timbre, não como arquivo para usar.
- **Kahoot:** tem biblioteca fixa de música de contagem por duração do timer. Quem hospeda pode silenciar ou baixar o volume. Usuários pedem para poder trocar a música, o que mostra que **controle de som é requisito**, não enfeite.
- **Jackbox** (série de jogos de festa): a equipe de áudio diz que a música deve reforçar o clima sem tirar atenção da partida. Existem faixas de "timer" próprias por rodada.
- **Técnicas de áudio adaptativo** (Epic/Fortnite, Winifred Phillips no GDC 2021): *vertical layering* (somar e tirar camadas da mesma música) e *horizontal resequencing* (trocar trechos). Para quiz, camadas combinam melhor: não fragmentam a composição e aumentam a tensão por rodada.

## 2. O que o jogo já oferece para sincronizar

O guia de design (`docs/design-guide.md`, seção 8.2) já define 16 animações (A1 a A16) com gatilho e duração. São o gancho natural: **cada animação ganha um "cue" de áudio**, e a função `animar()` do `web/js/app.js` vira o único ponto de disparo. O jogo já respeita `prefers-reduced-motion` e nada pisca mais de 3 vezes por segundo; o áudio precisa de regra equivalente.

| Animação | Quando acontece | Cue sugerido |
|---|---|---|
| A1 | Abrir o início (acontece antes de qualquer toque) | Sem som na 1ª abertura; abertura curta (≤ 2 s) só se a pessoa já tocou na página |
| A2 | Nova pergunta (700 ms) | "Whoosh" suave + a camada de tensão da rodada sobe |
| A3 | Escolher alternativa | Clique/pluck curto |
| A4 | Confirmar (800 ms, lâmpadas em sequência) | Pulso de suspense, **a música abaixa** |
| A5 + A6 | Resposta correta, depois sobe 1 degrau | Acorde de acerto; subida de nota por degrau |
| A7 | Resposta errada (450 ms) | Nota grave curta; música para |
| A8 | Pulo aceito | Whoosh lateral |
| A9 + A16 | Pulo recusado | "Não, não" curto + lâmpada apagando |
| A10 | Cartas (3×150 ms + 400 ms) | 3 viradas e um risco por alternativa eliminada |
| A11 | Diálogo de Parar | Som de pergunta importante; música abaixa |
| A12 | Ganhou o milhão (1,5 s) | Fanfarra única, contagem subindo |
| A13 | Fim por erro ou parada | Música some em fade de 600 ms |
| A14, A15 | Inspeção e "montando a partida" | Carimbos (4 batidas); engrenagem baixa e discreta |

Tensão por rodada (camadas somadas): rodadas 1–3 só *drone*; 4–6 + pulso; 7–9 + percussão e notas agudas; rodada 10 (Milhão) todas as camadas.

## 3. Três opções

- **A. Só efeitos (SFX), sem trilha.** Menor risco. ~20 efeitos curtos sintetizados com a Web Audio API nativa (sem biblioteca, ~3 KB de JS). Cobre todo o mapa acima, exceto a camada de tensão.
- **B. Trilha adaptativa sintetizada + SFX (recomendada).** Tone.js gera as camadas em tempo real, sem arquivos de áudio. Peso: o `Tone.js` minificado tem 345 KB (cerca de 80 KB comprimido), MIT. Fica em `web/js/vendor/` como o GSAP. Não há risco de licença de música.
- **C. Trilha gravada de qualidade profissional.** Stems e stingers gerados com ferramenta de IA ou compostos num editor, tocados com Howler.js (36 KB, MIT). Melhor timbre, mas exige decidir licença comercial e orçar o peso dos arquivos (meta: abaixo de 1,5 MB no celular).

## 4. Ferramentas e plugins encontrados

Nenhum foi instalado ou testado. Ver seção 7.

| Ferramenta | Serve para | Licença / estado (verificado) | Veredito |
|---|---|---|---|
| **Tone.js** 15.1.22 | Trilha adaptativa e agenda de notas no navegador | MIT, atualizado em dez/2026 | Usar na opção B |
| **Howler.js** 2.2.4 | Tocar arquivos e sprites de SFX | MIT, última atualização nov/2025 | Usar na opção C |
| **Kenney** (UI Audio, Sci-Fi, Music Jingles etc.) | Efeitos prontos | CC0 segundo a página de suporte do Kenney | Bom para SFX; conferir o arquivo de licença de cada pacote |
| **ElevenLabs MCP hospedado** (`https://api.elevenlabs.io/v1/mcp`) | Gerar efeitos e música por texto dentro do Claude | O servidor local antigo foi **arquivado** e substituído pelo hospedado. Efeitos custam cerca de US$ 0,12 por minuto; licença comercial só em plano pago (a partir de ~US$ 6/mês, segundo fontes de terceiros) | Possível para a opção C, depende de conta e licença |
| **live-coding-music-mcp** (Strudel) | Compor padrões de música com o Claude | **AGPL-3.0**; o Strudel também é AGPL-3.0-or-later. Beta, 28 ferramentas, atualizado em dez/2026 | Bom para prototipar ideias; não embutir código dele no jogo sem avaliar a AGPL |
| **Mubert MCP** | Gerar música | Endpoint hospedado, 21 ferramentas (segundo a página da Mubert) | Preços e licença não verificados |
| **Lots of Sounds MCP** | Buscar e baixar efeitos CC0 | Listagem diz CC0 | Útil para opção A ou C, conferir licença por arquivo |
| mcp-wave (SuperCollider), suno-mcp, sound-effects-mcp | — | Sem licença declarada ou sem manutenção recente | **Evitar** |
| AudioGen MCP | Gerar áudio local | MIT, mas baixa modelo de ~2 GB e foi feito para Mac com Apple Silicon | Não serve para este computador |

## 5. Riscos que mudam o desenho

- **Som só depois de um toque.** Navegadores bloqueiam áudio automático. O som começa quando a pessoa toca em Jogar.
- **Botão de som visível sempre** (WCAG 1.4.2, nível A: áudio automático acima de 3 s precisa de pausar/silenciar ou volume próprio). Estado salvo no `localStorage`, ao lado do botão "Atalhos de teclado".
- **iPhone no modo silencioso:** relatos no WebKit dizem que o Web Audio fica mudo com a chave de silêncio ligada, e as soluções variam por versão do iOS. Preciso testar em iPhone real e, no mínimo, mostrar um aviso "som mudo".
- **Mixagem:** música abaixo dos efeitos, e abaixar durante A4 e A11 para o suspense funcionar.
- **Sem CSP no jogo** hoje (conferi `main.pl` e `web/index.html`), então não há bloqueio de scripts; se o projeto ganhar CSP depois, o Tone.js pode precisar de ajuste para worklets.

## 6. Plano sem publicar (opção B)

1. Criar `web/js/som.js` com um `cue(nome)` e o botão de som. **Estimativa minha: 1 dia.**
2. Ligar `cue()` aos pontos de `animar()` e às mudanças de estado do `app.js`. **Estimativa minha: meio dia.**
3. Camadas de tensão por rodada e mixagem. **Estimativa minha: 1 dia.**
4. Teste no celular (Android e iPhone), com som ligado e desligado. **Estimativa minha: meio dia.**
5. Só publicar com sua aprovação: o Render hoje serve a branch `deploy/vercel-render`, e o trabalho fica em branch separada.

## 7. O que não verifiquei

- Não instalei nem testei nenhum plugin ou MCP desta lista.
- Preço e licença da ElevenLabs (música), da Mubert e do Lots of Sounds vêm de páginas de terceiros ou de listagens: confirmar nas páginas oficiais antes de decidir.
- Não achei fonte confiável sobre o som exato de "resposta final" do programa original.
- Não testei áudio em iPhone real; o comportamento do modo silencioso é de relatos de bugs, não de teste meu.
- Não estimei o peso final de uma trilha gravada (opção C).
