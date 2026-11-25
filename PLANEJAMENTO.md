# Planejamento do Projeto de Prolog — Jogo do Milhão com Constraint Programming

> **Disciplina:** Lógica Aplicada à Computação (`GDCOC0079` — UFPB / CI)  
> **Professora:** Tatiana Araújo Simões | **Monitor:** Miguel  
> **Grupo 6:** Alane, Kalebe e Laura  
> **Base Teórica:** Apostila *MC336 – Prolog* (João Meidanis / Clocksin & Mellish) + `library(clpfd)` (SWI-Prolog)

---

## 1. Princípio do Projeto e Alinhamento

- **Filosofia do grupo ("Simples por dentro, impressionante por fora"):** construir o sistema a partir de blocos simples, limpos e fáceis de explicar (os fundamentos da apostila + restrições diretas em `clpfd`), combinados de forma inteligente para produzir um resultado sofisticado e convincente na demonstração.
- **Técnica principal validada:** **Constraint Programming (`library(clpfd)`)** — única técnica avançada necessária, já aprovada pela Prof. Tatiana (confirmado por Laura em 24/11).
- **Sem web scraping / banco enxuto:** nada de raspagem de dados. Usaremos um **banco mínimo e suficiente de 24 perguntas** (8 por integrante), calculado exatamente para exercitar 100% das restrições, os 3 Pulos, variedade entre partidas e o benchmark comparativo.
- **Diretriz do monitor Miguel (13/11):** o foco da avaliação é **a modelagem lógica e o método** (como o problema virou um CSP e como o solver trabalha), sem perder tempo dando aula básica de Prolog.
- **Prazos oficiais (SIGAA) e margem de 2 dias:**
  - **Trabalho Escrito + Código:** término interno em **03/12/2026** (**2 dias de margem** antes do prazo oficial de **05/12 às 23h59**).
  - **Slides + Ensaio:** término interno em **07/12/2026** (**2 dias de margem** antes da apresentação presencial em **09/12/2026**).

---

## 2. Como a Apostila da Professora se Conecta ao Projeto

O projeto usa deliberadamente os recursos simples ensinados na apostila (*MC336 – Prolog*) como fundação, e aplica `library(clpfd)` por cima para gerar o efeito de alta complexidade:

| Capítulo da Apostila | Conceito Simples | Onde Entra no Jogo do Milhão |
| :--- | :--- | :--- |
| **Cap. 1–2** | Fatos, regras, unificação (`=`), estruturas e `_` | Representação das 24 perguntas (`pergunta/6`) e extração de campos por unificação. |
| **Cap. 3** | Aritmética (`is`, `=<`, `>=`, `=\=`) | Escada de prêmios, contagem de rodadas e controle de pulos/cartas. |
| **Cap. 4** | Listas `[H|T]`, recursão e **acumuladores** | Loop recursivo da partida carregando o estado acumulado (rodada, prêmio, usadas, puladas, ajudas). |
| **Cap. 5** | **Backtracking**, **corte (`!`)** e negação (`\+`) | Validação determinística de menus/jogadas e base do comparativo *Generate-and-Test*. |
| **Cap. 6** | E/S (`read/1`, `write/1`, `nl`, `consult/1`) | Interface de terminal limpa e carregamento modular dos arquivos `.pl`. |
| **Cap. 7** | `findall/3`, `member/2`, `delete/3`, `random/1` | Extração das listas de níveis/temas para o CSP e variedade entre partidas. |
| **Cap. 8** | Estilo e depuração (`trace`/`spy`) | Código limpo (cláusulas agrupadas, uso de `_`, sem `;` desnecessário, zero warnings). |
| **Extensão CSP** | **`library(clpfd)`** (validada com Tatiana) | Motor que gera a partida ótima, recalcula o Pulo dinamicamente e filtra as Cartas. |

---

## 3. Como Juntar Jogo do Milhão + Constraint Programming

Em vez de sortear perguntas aleatórias (o que seria apenas um quiz trivial), o **Jogo do Milhão** usa **Constraint Programming (`library(clpfd)`)** em 3 pontos concretos, simples de codificar e impressionantes de demonstrar:

1. **CSP 1 — Geração Válida e Balanceada da Partida (Núcleo):**  
   Gera uma trilha completa de **10 rodadas** (de R\$ 1.000 até R\$ 1.000.000) satisfazendo simultaneamente unicidade, escalada de dificuldade, anti-repetição adjacente de tema e balanceamento global entre todos os temas.
2. **CSP 2 — Re-solving Dinâmico no "Pular Pergunta":**  
   Ao usar um dos **3 Pulos**, o solver CLP(FD) busca na hora uma pergunta substituta do mesmo nível que **preserva todas as restrições da partida** (não repetida, nem já pulada, tema diferente da anterior e da próxima, respeitando o limite de perguntas por tema).
3. **CSP 3 — Ajuda das "Cartas" por Restrição:**  
   Dado o número $K \in \{1, 2, 3\}$ sorteado nas cartas, o solver seleciona $K$ índices distintos (`all_different`) de alternativas incorretas (`Idx #\= CorretaIdx`) para eliminar da tela.

---

## 4. Banco de Dados Enxuto (24 Perguntas — Zero Web Scraping)

### Estrutura do Fato
```prolog
% pergunta(ID, Nivel, TemaID, Enunciado, [Alt1, Alt2, Alt3, Alt4], CorretaIdx).
% Nivel:  1 = Facil | 2 = Medio | 3 = Dificil | 4 = Milhao
% TemaID: 1 = Computacao/Logica | 2 = Ciencia | 3 = Historia | 4 = Cultura Geral
```

### Prova de Suficiência dos 24 Dados
Para uma partida de **10 rodadas** (3 Fáceis + 3 Médias + 3 Difíceis + 1 Milhão):

| Nível | Usadas na Partida | Cadastradas no Banco | Folga para os 3 Pulos + Variedade |
| :--- | :---: | :---: | :---: |
| **1 – Fácil** | 3 | **7** | +4 perguntas livres |
| **2 – Médio** | 3 | **7** | +4 perguntas livres |
| **3 – Difícil** | 3 | **7** | +4 perguntas livres |
| **4 – Milhão** | 1 | **3** | +2 finais diferentes (sem pulo no Milhão) |
| **Total** | **10** | **24** | **8 perguntas por integrante** (6 de cada tema!) |

> **Distribuição exata de temas nas 24 perguntas (6 por tema):**
> - **Fácil (7):** Temas `1, 2, 3, 4, 1, 2, 3`
> - **Médio (7):** Temas `1, 2, 3, 4, 2, 3, 4`
> - **Difícil (7):** Temas `1, 2, 3, 4, 1, 3, 4`
> - **Milhão (3):** Temas `1, 2, 4`
> - **Total por tema:** Tema 1 = 6 | Tema 2 = 6 | Tema 3 = 6 | Tema 4 = 6.  
> Isso garante solução sempre válida para `global_cardinality` com `2..3` perguntas de cada tema por partida ($2+2+3+3 = 10$), com folga garantida para até 3 pulos!

---

## 5. Modelagem Formal do CSP (`csp_solver.pl`)

### Variáveis e Canalização (*Channeling*)
- $P = [P_1, \dots, P_{10}]$, com $P_i \in \{1..24\}$ (ID da pergunta da rodada $i$).
- $D = [D_1, \dots, D_{10}]$: dificuldade de $P_i$, ligada por `element(P_i, ListaNiveis, D_i)`.
- $T = [T_1, \dots, T_{10}]$: tema de $P_i$, ligado por `element(P_i, ListaTemas, T_i)`.

### Restrições (Simples, Declarativas e Fáceis de Explicar)
| ID | Restrição | Código em `clpfd` | Efeito |
| :-: | :--- | :--- | :--- |
| **R1** | Unicidade | `all_different(P)` | Nenhuma pergunta se repete na partida. |
| **R2** | Escalada de Dificuldade | `D_1..D_3 #= 1`, `D_4..D_6 #= 2`, `D_7..D_9 #= 3`, `D_10 #= 4` | Progressão fixa de dificuldade. |
| **R3** | Anti-repetição Adjacente | `T_i #\= T_{i+1}` ($i = 1..9$) | Nunca caem duas perguntas seguidas do mesmo tema. |
| **R4** | Balanceamento Global | `global_cardinality(T, [1-C1, 2-C2, 3-C3, 4-C4])`, `Ci in 2..3` | Todos os 4 temas aparecem de forma equilibrada (2 ou 3 vezes). |
| **R5** | Re-solving no Pulo | `NovaP #\= Usadas`, `NovoD #= NivelAtual`, `NovoT #\= TemaAnt`, `NovoT #\= TemaProx`, `ContagemTema #=< 3` | Troca a pergunta em tempo real sem quebrar as regras da partida. |
| **R6** | Cartas | `all_different(Eliminadas)`, `Eliminadas ins 1..4`, cada `E #\= Correta` | Elimina $K$ alternativas erradas distintas garantindo a correta intacta. |

### Estratégia de Busca
- `labeling([ff], P)` (heurística *first-fail*) combinada com um deslocamento/semente aleatória simples para que partidas diferentes gerem trilhas diferentes.

---

## 6. Fluxo do Jogo e Escada de Prêmios (10 Rodadas)

| Rodada | Nível | Acertar | Parar | Errar |
| :-: | :--- | ---: | ---: | ---: |
| 1 | Fácil (1) | R\$ 1.000 | R\$ 0 | R\$ 0 |
| 2 | Fácil (1) | R\$ 2.000 | R\$ 1.000 | R\$ 500 |
| 3 | Fácil (1) | R\$ 5.000 | R\$ 2.000 | R\$ 1.000 |
| 4 | Médio (2) | R\$ 10.000 | R\$ 5.000 | R\$ 2.500 |
| 5 | Médio (2) | R\$ 25.000 | R\$ 10.000 | R\$ 5.000 |
| 6 | Médio (2) | R\$ 50.000 | R\$ 25.000 | R\$ 12.500 |
| 7 | Difícil (3) | R\$ 100.000 | R\$ 50.000 | R\$ 25.000 |
| 8 | Difícil (3) | R\$ 250.000 | R\$ 100.000 | R\$ 50.000 |
| 9 | Difícil (3) | R\$ 500.000 | R\$ 250.000 | R\$ 125.000 |
| 10 | **Milhão (4)** | **R\$ 1.000.000** | **R\$ 500.000** | **R\$ 0** |

### Menu Principal (`main.pl`)
- **`1.`** Jogar Jogo do Milhão (ações em cada rodada: responder `1..4`, `pular`, `cartas` ou `parar`).
- **`2.`** Inspecionar Trilha CLP(FD) — imprime a tabela das 10 rodadas (ID, Nível, Tema) provando visualmente R1–R4.
- **`3.`** Benchmark: *CLP(FD)* vs. *Backtracking Ingênuo (Generate-and-Test)* — mostra `inferences` e tempo (`ms`) lado a lado (incluindo teste com restrição impossível, onde CLP(FD) detecta falha na hora!).

---

## 7. Contrato de Interface (Para Trabalhar em Paralelo Sem Bloqueios)

Definir e congelar estas **4 assinaturas** logo no início (**25–26/11**) permite que os três avancem em paralelo sem um ficar parado esperando o outro:

```prolog
% 1. Base de dados (banco_perguntas.pl)
pergunta(ID, Nivel, TemaID, Enunciado, [A1, A2, A3, A4], CorretaIdx).
tema_nome(TemaID, NomeTema).

% 2. Geracao da partida completa (csp_solver.pl)
% Retorna lista com 10 IDs validos satisfazendo R1..R4
gerar_partida(Seed, Lista10IDs).

% 3. Re-solving dinamico do Pulo (csp_solver.pl)
% Retorna NovoID satisfazendo R5 (ou falha se nao houver substituto valido)
substituir_pergunta(NivelAtual, IDsBloqueados, TemaAnt, TemaProx, ContagensTemas, NovoID).

% 4. Ajuda das Cartas (csp_solver.pl)
% Retorna lista com K indices distintos de alternativas incorretas (R6)
eliminar_cartas(CorretaIdx, K, ListaIndicesEliminados).
```

---

## 8. Arquitetura de Arquivos (`workspace/prolog/`)

```text
prolog/
├── PLANEJAMENTO.md        # Este documento
├── main.pl                # Menu principal (Jogar / Inspecionar / Benchmark) e carregamento dos modulos
├── banco_perguntas.pl     # 24 perguntas estruturadas (8 por integrante) + nomes dos 4 temas
├── csp_solver.pl          # Motor CLP(FD): gerar_partida/2, substituir_pergunta/6, eliminar_cartas/3
├── motor_jogo.pl          # Loop recursivo com acumulador de estado, escada de premios, ajudas e modo Inspecao
├── benchmark.pl           # Comparativo Generate-and-Test (Prolog puro) vs. CLP(FD) (tempo e inferencias)
├── testes.pl              # Testes unitarios (plunit) validando R1..R6 e caso insatisfativel
└── docs/
    ├── relatorio.pdf      # Trabalho escrito (pronto em 03/12; entrega SIGAA ate 05/12)
    └── slides.pdf         # Slides com cores solidas (prontos em 07/12; apresentacao em 09/12)
```

---

## 9. Divisão Igualitária de Funções e Dependências

> Os papéis abaixo estão equilibrados em esforço técnico, escrita e apresentação. **Alane** assume o **Papel B**; os papéis **A** e **C** ficam em aberto para **Kalebe** e **Laura** escolherem entre si.

### Papel A — **Integrante A** *(a definir)* — *Núcleo Lógico: Solver CLP(FD)*
- **Código:** `csp_solver.pl` (R1–R4 em `gerar_partida/2`, R5 em `substituir_pergunta/6`, R6 em `eliminar_cartas/3`).
- **Dados:** 8 perguntas no padrão `pergunta/6` (Fácil: 3, Médio: 2, Difícil: 2, Milhão: 1).
- **Relatório:** Seção de **Modelagem Formal do CSP e Restrições (R1–R6)**.
- **Slides / Demo:** Explicação da modelagem $(X, D, C)$ e do código do solver.

### Papel B — **Alane** — *Motor do Jogo + CLI + Inspeção*
- **Código:** `motor_jogo.pl` e `main.pl` (menu, loop recursivo com acumulador, escada de prêmios, ações Responder/Parar/Pular/Cartas, Modo Inspeção da Trilha).
- **Dados:** 8 perguntas no padrão `pergunta/6` (Fácil: 2, Médio: 3, Difícil: 2, Milhão: 1).
- **Relatório:** Seção de **Arquitetura, Predicados Prolog (Apostila) e Fluxo do Jogo**.
- **Slides / Demo:** Condução da demonstração ao vivo (partida curta + Pulo com re-solving + Inspeção).

### Papel C — **Integrante C** *(a definir)* — *Banco Consolidado + Benchmark + Testes + Edição Final*
- **Código:** Consolidação do `banco_perguntas.pl` (juntar e validar as 24 perguntas), `benchmark.pl` (implementação *Generate-and-Test* em Prolog puro + coleta de `inferences`/`walltime`) e `testes.pl` (`plunit` para R1–R6 + caso insatisfatível).
- **Dados:** 8 perguntas no padrão `pergunta/6` (Fácil: 2, Médio: 2, Difícil: 3, Milhão: 1).
- **Relatório:** **Introdução, Resultados do Benchmark, Conclusão** e consolidação/formatação do PDF final.
- **Slides / Demo:** Explicação do Benchmark (*Generate-and-Test* vs. *CLP(FD)*) e fechamento visual dos slides.

### Mapa de Dependências (Como Evitamos Gargalos)
```text
[26/11] Todos: Contrato + 8 perguntas cada ──▶ Integrante C consolida banco_perguntas.pl
                                                      │
         ┌────────────────────────────────────────────┼───────────────────────────────────────────┐
         ▼                                            ▼                                           ▼
[27–29/11] Integrante A: csp_solver.pl  [27–29/11] Alane: motor_jogo.pl + main.pl   [27–29/11] Integrante C: Generate-and-Test
           (usa banco_perguntas.pl)                (usa stub do solver ate 29/11)              + testes.pl (baseado no contrato)
         │                                            │                                           │
         └──────────────▶ [29/11 20h: Entrega do csp_solver.pl desbloqueia integracao] ◀──────────┘
                                                      │
         ┌────────────────────────────────────────────┴───────────────────────────────────────────┐
         ▼                                                                                        ▼
[30/11] Alane: integra solver no motor_jogo.pl                                     [30/11] Integrante C: roda benchmark.pl + testes.pl
        (com suporte do Integrante A)                                                      reais e extrai tabela de resultados
                                                      │
[01/12] Todos em paralelo: cada um escreve sua secao do Trabalho Escrito
[02/12] Revisao cruzada do codigo (Cap. 8 da apostila) + revisao conjunta do texto
[03/12] MARCO INTERNO: Codigo v1.0 congelado + PDF do Trabalho Escrito PRONTO (2 dias de margem!)
[04–05/12] MARGEM DE SEGURANCA (2 dias) ──▶ Envio no SIGAA ate 05/12 23h59
[06–07/12] Slides (cores solidas!) + Ensaio cronometrado PRONTO em 07/12 (2 dias de margem!)
[08/12] MARGEM DE SEGURANCA ──▶ [09/12] Apresentacao Presencial (Grupo 6)
```

---

## 10. Cronograma Detalhado por Integrante (Com 2 Dias de Margem)

| Data | Integrante A (Papel A) | Alane (Papel B) | Integrante C (Papel C) | Dependência / Marco |
| :--- | :--- | :--- | :--- | :--- |
| **25/11 (Qua)** | Instalar SWI-Prolog; revisar contrato da Seção 7 | Instalar SWI-Prolog; revisar contrato da Seção 7 | Instalar SWI-Prolog; revisar contrato da Seção 7 | **Alinhamento rápido (15 min)** no grupo |
| **26/11 (Qui)** | Entregar suas **8 perguntas** (formato `pergunta/6`) | Entregar suas **8 perguntas** (formato `pergunta/6`) | Entregar suas **8 perguntas** + consolidar `banco_perguntas.pl` (24 fatos) | **Marco 1:** `banco_perguntas.pl` pronto às 21h |
| **27/11 – 28/11** | Codificar R1–R4 (`gerar_partida/2`) em `csp_solver.pl` | Codificar `motor_jogo.pl` (loop, prêmios, menu, stub do solver) | Codificar *Generate-and-Test* em `benchmark.pl` + esqueleto de `testes.pl` | Trabalho **100% em paralelo** |
| **29/11 (Dom)** | Finalizar R5 (Pulo) e R6 (Cartas) em `csp_solver.pl` | Finalizar `main.pl` + Modo Inspeção da Trilha | Finalizar suite `testes.pl` (casos válidos + caso insatisfatível) | **Marco 2 (20h):** `csp_solver.pl` entregue (desbloqueia integração) |
| **30/11 (Seg)** | Apoiar integração + iniciar texto de **Modelagem CSP** | Conectar `csp_solver.pl` ao `motor_jogo.pl` e testar partida completa | Rodar `testes.pl` e `benchmark.pl` reais + gerar tabela de inferências/tempo | **Marco 3 (22h):** Projeto rodando ponta a ponta + números do benchmark |
| **01/12 (Ter)** | Finalizar seção **Modelagem CSP** do relatório | Escrever seção **Arquitetura e Fluxo** do relatório | Escrever **Introdução, Resultados e Conclusão** do relatório | Todos os textos em rascunho até 22h |
| **02/12 (Qua)** | Revisar `motor_jogo.pl` + revisão do texto completo | Revisar `csp_solver.pl` e `benchmark.pl` (checklist Cap. 8) | Revisar `testes.pl` + montar PDF preliminar do relatório | **Revisão cruzada** (todos dominam todo o projeto) |
| **03/12 (Qui)** | Aprovação final do código e PDF | Aprovação final do código e PDF | Exportar **PDF final** do Trabalho Escrito | **TÉRMINO INTERNO (Código + Relatório) — 2 dias de margem!** |
| **04/12 – 05/12** | *Margem de segurança* (ajustes se necessário) | *Margem de segurança* (ajustes se necessário) | *Margem de segurança* + **submissão no SIGAA (05/12)** | **Prazo Oficial SIGAA:** 05/12 às 23h59 |
| **06/12 (Dom)** | Criar slides de Modelagem CSP e código do solver | Criar slides de Fluxo do Jogo e roteiro da demo ao vivo | Criar slides de Benchmark/Resultados + padronizar visual (cores sólidas!) | Slides em rascunho unificado |
| **07/12 (Seg)** | Ensaio cronometrado (~10–12 min) com o grupo | Ensaio cronometrado + testar demo ao vivo na máquina | Ensaio cronometrado + fechar PDF dos slides | **TÉRMINO INTERNO (Slides + Ensaio) — 2 dias de margem!** |
| **08/12 (Ter)** | *Margem de segurança* (descanso / revisão leve) | *Margem de segurança* (descanso / revisão leve) | *Margem de segurança* (descanso / revisão leve) | Buffer de segurança antes da apresentação |
| **09/12 (Qua)** | **Apresentação Presencial — Grupo 6** | **Apresentação Presencial — Grupo 6** | **Apresentação Presencial — Grupo 6** | **Entrega Final da Disciplina** |

---

## 11. Checklist Final (Baseado na Apostila + Dicas do Miguel)

- [ ] **Zero web scraping:** banco enxuto de exatamente 24 perguntas (6 por tema, 7F + 7M + 7D + 3M) cobrindo todos os cenários.
- [ ] **Código no estilo do Cap. 8 da apostila:** cláusulas do mesmo predicado agrupadas, linhas legíveis, uso de `_` para variáveis únicas, zero warnings no SWI-Prolog.
- [ ] **Foco no método (Miguel):** relatório e slides mostram claramente $(X, D, C)$, propagação de restrições em `clpfd`, re-solving no Pulo e benchmark *Generate-and-Test* vs. *CLP(FD)*.
- [ ] **Sem "Frankenstein" (Tatiana):** os 3 integrantes revisam e sabem explicar código, modelagem e demo.
- [ ] **Slides legíveis (lembrete do grupo em 16/11):** usar **cores sólidas** e alto contraste.
