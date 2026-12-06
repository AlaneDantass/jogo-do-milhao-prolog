# Arquitetura — Papel B (motor do jogo, servidor HTTP e interface web)

> **Próxima ação:** a Alane aprova a revisão 2 (§13) no canal. Depois, o Software Engineer começa pelo Lote 5 (§13.8).

- **Autor:** Software Architect · **Data:** 02/12/2026 · **Revisão 2:** 03/12/2026, Design System "Auditório Cartoon" (§13) · **Status:** v1 aprovada e implementada (commits `5978f63`…`672d85f`); revisão 2 aguardando aprovação da Alane
- **Escopo:** `motor_jogo.pl`, `main.pl`, `web/` e os testes desses três. Nada mais.
- **Fontes da verdade:** `PLANEJAMENTO.md` (regras, §6 escada, §7 contrato) e `docs/design-guide.md` (interface). Este documento não contradiz nenhum dos dois.
- **Só leitura:** `csp_solver.pl` (Kalebe), `banco_perguntas.pl`, `benchmark.pl` e `testes.pl` (Laura).

---

## 0. Decisões em 6 linhas

1. **`main.pl` vira servidor HTTP**, não menu de terminal (§1.2). As 3 opções do menu original viram telas e rotas: Jogar, Inspecionar Trilha, Benchmark.
2. **Regras do jogo só em `motor_jogo.pl`**, sem nenhuma dependência de HTTP. `main.pl` só traduz JSON ↔ termos Prolog.
3. **Estado da partida fica no servidor**, em memória, identificado por um `partida_id`. O navegador guarda só esse id (§4.3).
4. **Uma ação = uma requisição = um passo do loop recursivo** `aplicar_acao/4`. O mesmo passo roda em lista no `jogar/3`, que é o loop com acumulador do planejamento.
5. **Banco parcial não quebra nada:** pergunta sem fato aparece como "não cadastrada", e o pulo nunca escolhe pergunta não cadastrada (§7.2).
6. **Benchmark tem rota e contrato já definidos.** Sem `benchmark.pl`, o servidor usa **dados de exemplo** marcados como tal (`"fonte": "exemplo"`); com o arquivo da Laura, usa os dados reais sem mudar a interface (§2.4, revisão 2).
7. **Revisão 2 (03/12):** o Design System "Auditório Cartoon" muda só `web/` e um detalhe de `main.pl`. Motor e contrato do jogo ficam iguais (§13).

---

## 1. Visão geral

### 1.1 Diagrama

```mermaid
flowchart LR
    NAV["Navegador<br/>web/index.html + css + js<br/>(guarda só partida_id)"]
    MAIN["main.pl<br/>servidor HTTP SWI-Prolog<br/>rotas, JSON, erros HTTP,<br/>tabela de partidas em memória"]
    MOTOR["motor_jogo.pl<br/>regras: estado, escada,<br/>responder, pular, cartas, parar,<br/>inspeção da trilha"]
    CSP["csp_solver.pl<br/>(Kalebe, só leitura)<br/>gerar_partida/2<br/>substituir_pergunta/6<br/>eliminar_cartas/3<br/>carregar_metadados_perguntas/2"]
    BANCO["banco_perguntas.pl<br/>(só leitura)<br/>pergunta/6, tema_nome/2"]
    BENCH["benchmark.pl<br/>(Laura, ainda não existe)"]

    NAV -- "HTTP + JSON<br/>localhost:8000" --> MAIN
    MAIN -- "termos Prolog" --> MOTOR
    MOTOR --> CSP
    MOTOR --> BANCO
    CSP --> BANCO
    MAIN -. "carrega só se existir" .-> BENCH
    MAIN -- "arquivos estáticos" --> NAV
```

### 1.2 Decisão: `main.pl` é servidor HTTP, não menu de terminal

- **O que muda:** o `PLANEJAMENTO.md` §6 e §8 descrevem `main.pl` como menu com `read/1`. Aqui ele sobe um servidor com `library(http/thread_httpd)`, `library(http/http_dispatch)` e `library(http/http_json)`, e serve a pasta `web/`.
- **Por quê:** a Alane aprovou uma interface web (`docs/design-guide.md`). O servidor HTTP é a forma nativa do SWI-Prolog de falar com o navegador, sem outra linguagem no meio.
- **O que se mantém:** as 3 funções do menu original.

| Menu original (§6) | Tela no guia | Rota |
| :--- | :--- | :--- |
| `1.` Jogar | Início → Pergunta → Fim (§6.1–6.10) | `POST /api/partida/nova` + rotas de ação |
| `2.` Inspecionar Trilha CLP(FD) | Inspeção da Trilha (§6.11) | `GET /api/trilha` |
| `3.` Benchmark | Benchmark (§6.12) | `GET /api/benchmark` + `POST /api/benchmark/rodar` |

- **Como rodar (fase 4):** `swipl main.pl` na pasta do projeto, depois abrir `http://localhost:8000/`. Opções: `--porta=8080` e `--banco-teste` (§7.2).
- **Rede:** o servidor escuta só em `localhost`. Não precisa de internet (requisito da apresentação).

### 1.3 Fronteiras de pastas

```text
prolog/
├── main.pl                 # Papel B · servidor HTTP, rotas, JSON, tabela de partidas
├── motor_jogo.pl           # Papel B · regras do jogo (sem HTTP)
├── web/                    # Papel B · interface (§6)
├── tests/                  # Papel B · testes do motor e das rotas (§8)
│   ├── test_motor_jogo.pl
│   ├── test_rotas.pl
│   └── fixture_banco_teste.pl
├── csp_solver.pl           # Papel A · só leitura
├── banco_perguntas.pl      # consolidado · só leitura
├── benchmark.pl            # Papel C · só leitura (ainda não existe)
├── testes.pl               # Papel C · só leitura (ainda não existe)
└── docs/
    ├── design-guide.md
    └── arquitetura.md      # este arquivo
```

- **Regra de dependência:** `web/` → `main.pl` → `motor_jogo.pl` → (`csp_solver.pl`, `banco_perguntas.pl`). Nunca no sentido contrário.
- `motor_jogo.pl` **não** importa nada de `library(http/...)`. `main.pl` **não** chama `csp_solver` direto, só o motor.
- `tests/` é nome novo de pasta para não colidir com `testes.pl` da Laura.

---

## 2. Rotas HTTP

### 2.1 Regras gerais

- Prefixo `/api/` para dados; todo o resto é arquivo estático de `web/`.
- Entrada e saída em JSON UTF-8 (`Content-Type: application/json; charset=UTF-8`). Acentos chegam intactos.
- Toda rota de ação recebe `partida_id` e `rodada` no corpo. A `rodada` evita clique duplo e resposta para a pergunta errada (§7).
- Todo erro tem o mesmo formato (§2.5). Status HTTP e `codigo` são estáveis; a `mensagem` é para mostrar na tela.

### 2.2 Tabela de rotas

| # | Método | Caminho | Corpo de entrada | Saída (200/201) | Erros possíveis |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/` e `/<arquivo>` | — | arquivo de `web/` (`index.html` em `/`) | 404 arquivo inexistente |
| 2 | `GET` | `/api/saude` | — | `{"ok": true, "banco": {...}, "benchmark_disponivel": false}` | 500 |
| 3 | `POST` | `/api/partida/nova` | `{"seed": 7}` (opcional) | **201** `{"estado": Estado}` | 400 `campo_invalido`, 503 `solver_sem_solucao`, 503 `solver_tempo_esgotado` |
| 4 | `GET` | `/api/partida/estado?partida_id=…` | — | `{"estado": Estado}` | 400, 404 `partida_inexistente` |
| 5 | `POST` | `/api/partida/responder` | `{"partida_id", "rodada", "alternativa": 1..4}` | `{"estado", "resultado"}` | 400, 404, 409 (§7) |
| 6 | `POST` | `/api/partida/pular` | `{"partida_id", "rodada"}` | `{"estado", "resultado"}` — inclui **pulo recusado** com 200 | 400, 404, 409, 503 `solver_tempo_esgotado` |
| 7 | `POST` | `/api/partida/cartas` | `{"partida_id", "rodada"}` | `{"estado", "resultado"}` | 400, 404, 409 |
| 8 | `POST` | `/api/partida/parar` | `{"partida_id", "rodada"}` | `{"estado", "resultado"}` | 400, 404, 409 |
| 9 | `GET` | `/api/trilha?partida_id=…` | — | `Trilha` da partida encerrada (com pulos) | 404, 409 `partida_em_andamento` |
| 10 | `GET` | `/api/trilha?seed=…` | — (seed opcional) | `Trilha` nova, sem partida | 400, 503 |
| 11 | `GET` | `/api/benchmark` | — | `{"disponivel": false, ...}` (§2.4) | 500 |
| 12 | `POST` | `/api/benchmark/rodar` | `{}` | hoje: nunca 200 | **503 `benchmark_indisponivel`** |

- **Sem rota "próxima pergunta":** ao acertar, o estado devolvido já está na rodada seguinte. A interface mostra o feedback de acerto e só desenha a nova pergunta quando a pessoa clica em **Próxima pergunta** (guia §6.5). Isso economiza uma requisição e um estado intermediário no servidor.
- **Confirmação em 2 passos (guia §6.4)** é só da interface: a requisição `responder` sai depois de **Confirmar**.
- **Diálogo de Parar (guia §6.9)** é só da interface: a requisição `parar` sai depois de **Parar e levar R$ X**.
- `GET /api/trilha?partida_id=` só funciona com a partida encerrada, para não revelar as próximas perguntas durante o jogo.
- Método errado em rota existente: 405 (o `http_dispatch` faz isso com a opção `method/1`).

### 2.3 Serviço dos arquivos estáticos

- `http_handler(root(.), http_reply_from_files(web, []), [prefix])`. O `http_dispatch` escolhe o prefixo mais longo, então `/api/...` tem prioridade.
- `/` entrega `web/index.html`.
- Caminhos com `..` não saem de `web/` (proteção da própria biblioteca). Teste obrigatório em §8.2.
- Conferir o `Content-Type` de `.woff2` e `.js`. Se o SWI não reconhecer, declarar `mime:mime_extension/2` em `main.pl`.

### 2.4 Benchmark: especificação fechada (revisão 3, 04/12/2026)

> **Mudança de dono:** em 04/12 a Alane assumiu o benchmark no lugar da Laura. `benchmark.pl` passa a ser da nossa equipe. `csp_solver.pl` continua só leitura: o benchmark **chama** `gerar_partida/2` e `carregar_metadados_perguntas/2`, nunca altera o arquivo.
>
> Esta seção substitui a "proposta para a Laura" da v1. A ordem real → exemplo → indisponível e o campo `fonte` continuam como em §13.5. O bloco "v1" no fim desta seção vale só quando não há nem `benchmark.pl` nem dados de exemplo.

#### 2.4.1 O problema: o Generate-and-Test não termina no jogo inteiro

- Uma partida tem 10 rodadas sobre 24 IDs. Gerando cada rodada com `between(1, 24, X)` e testando só no fim, o espaço é 24¹⁰ ≈ **6,3 × 10¹³** candidatos.
- **Medido em 04/12** (protótipo de rascunho, fora do repositório): o Generate-and-Test da partida inteira **não terminou em 20 s**, depois de 1,1 a 1,6 × 10⁸ inferências. O CLP(FD) resolveu a mesma partida em ~0,2 s.
- **Solução: instâncias em escada.** Os dois métodos resolvem sempre o **mesmo** problema, com as **mesmas** regras R1–R4 sobre as 10 rodadas. Só muda quantas rodadas cada um precisa decidir:
  - **Trilha de referência:** `csp_solver:gerar_partida(1, Ref)`, semente fixa 1.
  - **Instância com F rodadas livres:** as 10 − F primeiras rodadas ficam fixas com os IDs de `Ref`. O método decide as F últimas.
  - Espaço do Generate-and-Test: 24^F. Nenhuma regra é afrouxada; a instância só fica menor.
- **Limite explícito:** cada execução tem limite de **10 s** de relógio, igual para os dois métodos. Estourar o limite é um **resultado** (`tempo_esgotado`), não um erro.

#### 2.4.2 Cenários: 4 cenários × 2 métodos = 8 linhas, nesta ordem

| # | `cenario` | F (`rodadas_livres`) | Espaço do ingênuo (24^F) | CLP(FD), esperado | Generate-and-Test, esperado |
| :-: | :--- | :-: | ---: | :--- | :--- |
| 1 | `partida_valida` | 4 | 331.776 | `solucao`, ~10⁵ inferências, ~0,1 s | `solucao`, ~10⁶–10⁷ inferências, ~1–3 s |
| 2 | `partida_valida` | 10 | 6,3 × 10¹³ | `solucao`, ~10⁵, ~0,2 s | `tempo_esgotado` em 10 s, ~10⁸ inferências até o corte |
| 3 | `restricao_impossivel` | 4 | 331.776 | `falha_detectada` **sem busca**, ~10⁵, ~0,1 s | `falha_detectada` depois de testar os 331.776 candidatos, ~10⁷, ~5–7 s |
| 4 | `restricao_impossivel` | 10 | 6,3 × 10¹³ | `falha_detectada` sem busca, ~10⁵, ~0,1 s | `tempo_esgotado` em 10 s |

- **Tempo total no pior caso:** ~30 s (2 cortes de 10 s + ~7 s do cenário 3 + o resto abaixo de 4 s). A tela já tem o estado "Carregando" com contador de segundos para isso.
- **Por que F = 4:** é a maior instância em que o ingênuo **termina** com folga dentro de 10 s nos dois bancos medidos. Com F = 5, ele já estourou 20 s nos dois cenários.
- **Medições do rascunho (04/12, SWI-Prolog 11.0.0, esta máquina, com o servidor da Alane rodando ao lado).** São só ordem de grandeza; os números do relatório vêm do `benchmark.pl` final.

| Cenário | Banco | CLP(FD) | Generate-and-Test |
| :--- | :--- | :--- | :--- |
| válida, F=4 | projeção (8 reais) | 322.806 inf · 82 ms | 7.899.166 inf · 3.208 ms |
| válida, F=4 | `--banco-teste` (24) | 323.016 inf · 74 ms | 2.852.797 inf · 1.070 ms |
| válida, F=10 | os dois | ~435.000 inf · 145–213 ms | não terminou em 20 s (1,1–1,3 × 10⁸ inf) |
| impossível, F=4 | os dois | ~300.000 inf · 78–123 ms | **falha** depois de ~16.070.000 inf · 5,5–7,1 s |
| impossível, F=10 | os dois | ~357.000 inf · 64–140 ms | não terminou em 20 s (1,5–1,6 × 10⁸ inf) |

- **Achado honesto para o relatório (não vai para a tela):** com F = 3, o ingênuo empata ou vence (178.578 contra 308.006 inferências no banco de teste). O CLP(FD) paga um custo fixo de ~3 × 10⁵ inferências para montar as restrições (`element/3` e `global_cardinality/2`). A partir de F = 4, esse custo se paga e a diferença cresce muito rápido.

#### 2.4.3 A restrição impossível

- **Restrição extra:** cada um dos 4 temas aparece **exatamente 2 vezes** (`C1..C4 in 2..2` no `global_cardinality`). Isso dá 4 × 2 = 8 perguntas, mas a partida tem 10 rodadas. Não existe solução, em qualquer banco.
- Vale só dentro do modelo do benchmark. `csp_solver.pl` não muda.
- **CLP(FD):** a propagação do `global_cardinality` falha já na hora de montar o modelo, **antes** do `labeling`. Conferido no rascunho para F = 10: o modelo falhou ainda na montagem.
- **Generate-and-Test:** não tem como saber antes de testar. Gera todos os 24^F candidatos e rejeita um por um. Com F = 4 termina com falha; com F = 10 estoura o limite.
- É o caso que o `PLANEJAMENTO.md` §6 pede: "CLP(FD) detecta falha na hora".

#### 2.4.4 Os dois métodos

| | CLP(FD) | Generate-and-Test (ingênuo) |
| :--- | :--- | :--- |
| Dados | `csp_solver:carregar_metadados_perguntas/2` (níveis e temas por ID) | os mesmos |
| Modelo | **próprio do `benchmark.pl`**, com as mesmas R1–R4 do `PLANEJAMENTO.md` §5: `all_different`, canalização com `element/3`, escada de níveis fixa, `T_i #\= T_{i+1}`, `global_cardinality` com `Ci in 2..3` | Prolog puro, sem `clpfd` |
| Busca | `labeling([ff], Livres)` | cada rodada livre com `between(1, 24, X)`, da esquerda para a direita; **só depois** de gerar as F testa R1–R4 com `trilha_valida/2` |
| Aleatoriedade | nenhuma | nenhuma |

- **Por que um modelo próprio, e não `gerar_partida/2`:** o cenário precisa de rodadas fixas e da restrição impossível, e `gerar_partida/2` não aceita nenhuma das duas. O modelo do benchmark repete as R1–R4, e o teste B2 (§2.4.10) prova que os dois métodos resolvem o mesmo problema.
- `gerar_partida/2` continua sendo usado, para gerar a trilha de referência.

#### 2.4.5 Assinaturas de `benchmark.pl`

```prolog
:- module(benchmark, [
    executar_benchmark/1,   % -Linhas
    benchmark_limite_s/1,   % -Segundos
    trilha_referencia/1,    % -Trilha
    cenarios_benchmark/1,   % -Cenarios
    resolver/4,             % +Metodo, +Cenario, +Referencia, -Trilha
    modelo_clpfd/3,         % +Cenario, +Referencia, -Trilha
    trilha_valida/2         % +Tipo, +Trilha
]).
```

| Predicado | Entrada → saída | Comportamento |
| :--- | :--- | :--- |
| `executar_benchmark(-Linhas)` | → lista de 8 termos `linha/6` | Determinístico. Faz 1 aquecimento descartado e mede os 4 cenários × 2 métodos na ordem da §2.4.2 (CLP(FD) antes do ingênuo em cada cenário). Lança `benchmark_erro(sem_referencia)` se `gerar_partida(1, _)` falhar. |
| `benchmark_limite_s(-S)` | → inteiro | Fato: `benchmark_limite_s(10).` |
| `trilha_referencia(-T)` | → lista de 10 IDs | `once(csp_solver:gerar_partida(1, T))`. |
| `cenarios_benchmark(-Cs)` | → lista | `[cenario(partida_valida,4), cenario(partida_valida,10), cenario(restricao_impossivel,4), cenario(restricao_impossivel,10)]` |
| `resolver(+Metodo, +cenario(Tipo,F), +Ref, -Trilha)` | `Metodo` ∈ `clpfd`, `generate_and_test` → trilha de 10 IDs | **Não determinístico:** devolve todas as soluções no retrocesso; falha se não houver. Sem limite de tempo (o limite fica na medição). |
| `modelo_clpfd(+cenario(Tipo,F), +Ref, -Trilha)` | → trilha com as F últimas posições ainda livres e todas as restrições postadas | Falha se a propagação já provar que não há solução. Separado para o teste B3. |
| `trilha_valida(+Tipo, +Trilha)` | `Tipo` ∈ `partida_valida`, `restricao_impossivel` | Semidet. Confere R1–R4 em Prolog puro (e, no impossível, cada tema = 2). Usado pelo ingênuo e pelos testes. |

**Termo de resultado:**

```prolog
linha(Cenario, Metodo, RodadasLivres, Inferencias, TempoMs, Resultado)
```

| Campo | Tipo | Valores | Exemplo |
| :--- | :--- | :--- | :--- |
| `Cenario` | átomo | `partida_valida` \| `restricao_impossivel` | `partida_valida` |
| `Metodo` | átomo | `clpfd` \| `generate_and_test` | `generate_and_test` |
| `RodadasLivres` | inteiro | 1..10 (tamanho da instância) | `4` |
| `Inferencias` | inteiro ≥ 0 | sempre preenchido; com `tempo_esgotado`, é o total **até o corte** | `2852797` |
| `TempoMs` | número, 1 casa decimal | tempo de relógio; com `tempo_esgotado`, ≈ limite × 1000 | `1070.1` |
| `Resultado` | átomo | `solucao` (sucesso) \| `falha_detectada` (sem solução, provado) \| `tempo_esgotado` (limite estourado) | `solucao` |

O método se chama `generate_and_test`, e não `ingenuo`, porque a tela e o arquivo de exemplo já usam esse nome. Na tela, o rótulo é "Generate-and-Test".

#### 2.4.6 Como medir

- **Envoltório:** `call_time(Objetivo, Medida, R)`, de `library(statistics)`. Conferido no SWI-Prolog 11.0.0 desta máquina: devolve `time{inferences:I, cpu:C, wall:W}`, e `R` é `true`, `false` ou `exception(E)`, sem perder a medida quando o objetivo falha.
- **Objetivo:** `call_with_time_limit(10, once(resolver(M, Cenario, Ref, _)))`, de `library(time)`.
  - `R = true` → `solucao`; `R = false` → `falha_detectada`; `R = exception(time_limit_exceeded)` → `tempo_esgotado`.
  - Qualquer outra exceção sobe como erro (500 `erro_interno`).
- **Inferências = `Medida.inferences`** (a diferença de `statistics(inferences, _)` antes e depois, na thread que mede). É a **métrica principal**: não depende da máquina nem de outros programas abertos. Inclui o trabalho dos propagadores, porque `clpfd` é escrito em Prolog.
- **Tempo = `Medida.wall` × 1000**, arredondado a 1 casa. **Por que o tempo de relógio, e não a CPU:** no Windows, o tempo de CPU do SWI anda em degraus de 15,625 ms. Medido em 04/12: todos os valores de `cpu` foram múltiplos de 0,015625. Uma execução de 70 ms do CLP(FD) apareceria como 62,5, 78,1 ou até 0 ms. O relógio tem resolução abaixo de 1 ms. O custo: ele inclui a carga de outros programas, então rode o benchmark com a máquina parada.
- **Aquecimento:** antes de medir, rodar 1 vez `resolver(clpfd, cenario(partida_valida,10), Ref, _)` e descartar. A primeira chamada carrega bibliotecas sob demanda: medi 0,26 s de relógio num `numlist/3` trivial.
- Cada linha é medida **uma vez**, sem repetição, para o total caber em ~30 s.

#### 2.4.7 JSON entregue à tela

```json
POST /api/benchmark/rodar  →  200
{
  "disponivel": true,
  "fonte": "real",
  "limite_s": 10,
  "referencia": { "seed": 1, "trilha": [2, 10, 9, 4, 13, 11, 23, 6, 22, 16] },
  "linhas": [
    { "cenario": "partida_valida", "metodo": "clpfd", "rodadas_livres": 4,
      "espaco_busca": 331776, "inferencias": 323016, "tempo_ms": 74.0, "resultado": "solucao" },
    { "cenario": "partida_valida", "metodo": "generate_and_test", "rodadas_livres": 4,
      "espaco_busca": 331776, "inferencias": 2852797, "tempo_ms": 1070.1, "resultado": "solucao" },
    { "cenario": "partida_valida", "metodo": "generate_and_test", "rodadas_livres": 10,
      "espaco_busca": 63403380965376, "inferencias": 132325723, "tempo_ms": 10000.0,
      "resultado": "tempo_esgotado" }
  ]
}
```

> Exemplo encurtado: são sempre 8 linhas. Os números vêm das medições do rascunho; o da linha cortada foi ajustado para o limite de 10 s e é **ilustrativo**.

| Campo | Tipo | Origem |
| :--- | :--- | :--- |
| `disponivel`, `fonte`, `limite_s` | como em §13.5 | sem mudança |
| `referencia.seed` | inteiro | fixo `1` |
| `referencia.trilha` | lista de 10 inteiros \| `null` | `trilha_referencia/1`; `null` se o módulo não exportar (arquivo de exemplo antigo) |
| `linhas[].cenario`, `.metodo`, `.resultado` | string | átomos da `linha/6` |
| `linhas[].rodadas_livres` | inteiro 1..10 | `RodadasLivres` |
| `linhas[].espaco_busca` | inteiro | calculado em `main.pl`: 24^F (cabe no limite seguro do JavaScript, 2⁵³) |
| `linhas[].inferencias` | inteiro | nunca `null` agora |
| `linhas[].tempo_ms` | número | `TempoMs` |

#### 2.4.8 Compatibilidade: o que muda e o que fica

**Fica igual:** as 2 rotas, a ordem real → exemplo → indisponível, o campo `fonte`, os átomos de `cenario`, `metodo` e `resultado`, e os 4 estados da tela (guia §6.12).

**`main.pl`** (~30 min):
1. `linha_benchmark/2` passa a converter `linha/6` e acrescenta `rodadas_livres` e `espaco_busca`. Hoje ele só aceita `linha/5`.
2. `POST /api/benchmark/rodar` acrescenta `referencia`, chamando `Modulo:trilha_referencia/1` se existir.
3. **Uma execução por vez:** o benchmark roda dentro de um mutex `benchmark`. Um segundo pedido no meio de uma execução recebe **409 `benchmark_em_execucao`** (código novo na §2.5), porque duas execuções juntas falseiam os tempos.
4. A exceção `benchmark_erro(sem_referencia)` vira 503 `solver_sem_solucao` (código que já existe).

**`tests/fixture_benchmark_exemplo.pl`:** passa para `linha/6`, com 8 linhas, e exporta `trilha_referencia/1`. Continua marcado como dados de exemplo.

**`web/`** (~30 min):
1. `js/api.js`: `rodarBenchmark` precisa de limite próprio de **90 s**. Hoje toda chamada é cortada em 10 s (`TEMPO_LIMITE_MS = 10000`), e o benchmark real leva até ~30 s: a tela cairia no estado de erro.
2. `js/app.js`, rótulo do cenário: incluir o tamanho, sem coluna nova. Exemplos: "Partida válida · 4 de 10 rodadas" e "Partida válida · jogo inteiro".
3. `js/app.js`, linha `tempo_esgotado`: mostrar "≥" antes das inferências e do tempo, porque são valores até o corte, não o total.
4. `js/app.js`, barras: usar só as linhas de `partida_valida` com o maior `rodadas_livres` em que os 2 métodos deram `solucao` (hoje, F = 4). Sem isso, a barra do ingênuo cortado em 10 s pareceria um resultado completo. A regra da escala logarítmica não muda.
5. `index.html`: sem mudança. A tabela passa de 4 para 8 linhas; ela já fica numa região com rolagem. O QA confere se cabe em 1280×720.

O balão do Solver ("detectei a falha por propagação, sem testar combinações") continua certo: a medição confirmou que a falha acontece antes do `labeling`.

#### 2.4.9 Banco parcial e banco de 24

- O benchmark usa **só níveis e temas**, de `carregar_metadados_perguntas/2`, e a trilha de `gerar_partida/2`. Nunca lê enunciado nem alternativa.
- Com isso, roda sem mudar código nos 3 casos:

| Banco | O que o solver usa | Trilha de referência (seed 1, medida em 04/12) |
| :--- | :--- | :--- |
| real, 8 de 24 | projeção do planejamento | `[2,5,4,8,12,10,21,15,20,23]` |
| `--banco-teste` (24 fatos) | fatos do banco | `[2,10,9,4,13,11,23,6,22,16]` |
| real, 24 de 24 | fatos do banco | será outra |

- Como a instância muda com o banco, os números também mudam; nos dois bancos medidos, a ordem de grandeza foi a mesma. Por isso o JSON traz `referencia`.
- **Para o relatório e os slides:** rodar com o banco final de 24 perguntas e citar a trilha de referência.
- Se um banco novo não tiver trilha válida, `gerar_partida/2` falha e a rota responde 503 `solver_sem_solucao`. O servidor não cai.

#### 2.4.10 Testes do benchmark

**`tests/test_benchmark.pl` (plunit):**

| # | Caso | Pronto quando |
| :-: | :--- | :--- |
| B1 | Referência | `trilha_referencia(T)` tem 10 IDs e passa em `trilha_valida(partida_valida, T)` |
| B2 | Mesmo problema | com F = 3, o conjunto de **todas** as soluções do CLP(FD) e do ingênuo é igual (`findall` + `sort`), nos 2 tipos de cenário |
| B3 | Falha sem busca | `modelo_clpfd(cenario(restricao_impossivel, 10), Ref, _)` falha (falha na montagem, sem `labeling`) |
| B4 | Execução completa | `executar_benchmark(L)`: 8 linhas na ordem da §2.4.2, tipos da §2.4.5; ingênuo com F = 10 = `tempo_esgotado`; CLP(FD) nunca `tempo_esgotado`; CLP(FD) no impossível = `falha_detectada`. Leva ~30 s. |

**Rotas (`tests/test_rotas.pl`):**
- **R8c:** com `benchmark.pl` presente, `GET` traz `fonte = "real"`, e `POST` → 200 com 8 linhas, `rodadas_livres` e `espaco_busca`.
- **R8d:** dois `POST` ao mesmo tempo: um 200 e um 409 `benchmark_em_execucao`.
- R8a e R8b já se desligam sozinhos quando `benchmark.pl` existe (condição `sem_benchmark_real`). Continuam valendo para o caminho de exemplo.

**Manual (QA):** a tela mostra as 8 linhas sem cair no erro de tempo; o selo "dados de teste" some com `fonte = "real"`; "≥" aparece nas linhas cortadas; 1280×720 sem rolar a página.

#### 2.4.11 Lote 9 — Benchmark real · ~2,5–3,5 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 9.1 | Os dois métodos | `benchmark.pl` com `trilha_referencia/1`, `cenarios_benchmark/1`, `modelo_clpfd/3`, `resolver/4`, `trilha_valida/2` | B1, B2 e B3 passam; `csp_solver.pl` com o mesmo SHA-256 de antes |
| 9.2 | Medição e servidor | `executar_benchmark/1` com `call_time/3`, limite e aquecimento; `main.pl` (§2.4.8, itens 1–4); arquivo de exemplo em `linha/6` | B4, R8c e R8d passam; os 41 testes do motor e os de rota continuam passando; `swipl main.pl --banco-teste` responde o `POST` em menos de 40 s |
| 9.3 | Tela | `api.js` com 90 s; rótulos com tamanho, "≥" e regra das barras em `app.js` | no navegador, "Rodar benchmark" mostra as 8 linhas reais, sem erro de tempo; QA confere os 4 estados e 1280×720 |

---

**v1, só para quando não houver `benchmark.pl` nem dados de exemplo:**

```json
GET /api/benchmark  →  200
{
  "disponivel": false,
  "motivo": "Benchmark ainda não conectado ao servidor",
  "limite_s": null,
  "linhas": []
}
```

```json
POST /api/benchmark/rodar  →  503
{ "erro": { "codigo": "benchmark_indisponivel",
            "mensagem": "Benchmark ainda não conectado ao servidor" } }
```

- A interface usa o `GET` ao abrir a tela e deixa o botão **Rodar benchmark** desabilitado com o `motivo` (guia §6.12, estado "Back-end ainda não integrado").
- **Detecção:** na partida do servidor, `main.pl` tenta carregar `benchmark.pl` dentro de `catch/3` e confere se existe `benchmark:executar_benchmark/1`. Sem arquivo ou sem predicado → `disponivel: false`. O servidor sobe nos dois casos.

> A antiga "proposta para a Laura" (`linha/5`, limite de 30 s) foi substituída pela especificação acima, em 04/12.

### 2.5 Formato de erro

```json
{
  "erro": {
    "codigo": "rodada_fora_de_ordem",
    "mensagem": "Esta ação é da rodada 4, mas a partida está na rodada 5.",
    "rodada_atual": 5
  }
}
```

| `codigo` | HTTP | Quando |
| :--- | :-: | :--- |
| `json_invalido` | 400 | corpo não é JSON |
| `campo_invalido` | 400 | campo faltando ou com tipo errado (`alternativa` fora de 1..4, `seed` não inteiro, `rodada` fora de 1..10) |
| `partida_inexistente` | 404 | `partida_id` desconhecido (inclusive depois de reiniciar o servidor) |
| `rodada_fora_de_ordem` | 409 | `rodada` do corpo ≠ rodada atual |
| `partida_encerrada` | 409 | ação depois de ganhar, errar ou parar |
| `pulo_proibido_rodada_10` | 409 | pular na pergunta do milhão |
| `sem_pulos` | 409 | 0 pulos restantes |
| `pulo_recusado_nesta_rodada` | 409 | segundo pulo na mesma rodada depois de uma recusa do solver |
| `cartas_ja_usadas` | 409 | segundo uso de Cartas na partida |
| `alternativa_eliminada` | 409 | responder uma alternativa riscada pelas Cartas |
| `pergunta_nao_cadastrada` | 409 | responder ou usar Cartas numa pergunta sem fato no banco (§7.2) |
| `partida_em_andamento` | 409 | pedir a trilha de uma partida que não acabou, **ou** `GET /api/trilha?seed=S` quando há partida em andamento com a mesma seed (a mesma seed revelaria as próximas perguntas; incluído na fase 5, commit `672d85f`) |
| `arquivo_inexistente` | 404 | arquivo estático fora de `web/` ou que não existe, inclusive `/../main.pl` e `/%2e%2e/…` (fase 5, commit `672d85f`) |
| `solver_sem_solucao` | 503 | `gerar_partida/2` falhou |
| `solver_tempo_esgotado` | 503 | solver passou de 5 s |
| `benchmark_indisponivel` | 503 | `benchmark.pl` não carregado |
| `benchmark_em_execucao` | 409 | `POST /api/benchmark/rodar` enquanto outra execução ainda roda (§2.4.8; entra no Lote 9) |
| `erro_interno` | 500 | qualquer exceção não prevista (detalhe vai só para o log do terminal) |

---

## 3. Contrato de dados JSON (motor → interface)

### 3.1 `Estado` — exemplo completo (rodada 4, depois de usar 1 pulo)

```json
{
  "partida_id": "b7e2c9d4-1f3a-4c55-9a0e-2d6f8b1c7a90",
  "seed": 7,
  "status": "em_andamento",
  "rodada": 4,
  "total_rodadas": 10,
  "nivel": { "id": 2, "nome": "Médio" },
  "tema":  { "id": 3, "nome": "História" },
  "pergunta": {
    "id": 4,
    "cadastrada": true,
    "enunciado": "Qual tratado assinado em 1494 dividiu as terras descobertas fora da Europa entre Portugal e Espanha?",
    "alternativas": [
      { "indice": 1, "texto": "Tratado de Versalhes",   "eliminada": false },
      { "indice": 2, "texto": "Tratado de Tordesilhas", "eliminada": false },
      { "indice": 3, "texto": "Tratado de Madri",       "eliminada": false },
      { "indice": 4, "texto": "Tratado de Utrecht",     "eliminada": false }
    ]
  },
  "valores": { "acertar": 10000, "parar": 5000, "errar": 2500 },
  "premio_atual": 5000,
  "acertos": 3,
  "pulos": {
    "restantes": 2,
    "total": 3,
    "permitido": true,
    "bloqueio": null
  },
  "cartas": {
    "usos_restantes": 1,
    "total": 1,
    "permitido": true,
    "bloqueio": null,
    "k": null,
    "eliminadas": [],
    "rodada_uso": null
  },
  "escada": [
    { "rodada": 1,  "nivel": 1, "acertar": 1000,    "parar": 0,      "errar": 0,      "situacao": "concluida" },
    { "rodada": 4,  "nivel": 2, "acertar": 10000,   "parar": 5000,   "errar": 2500,   "situacao": "atual" },
    { "rodada": 10, "nivel": 4, "acertar": 1000000, "parar": 500000, "errar": 0,      "situacao": "futura" }
  ],
  "banco": { "cadastradas": 8, "esperadas": 24, "modo": "real", "parcial": true },
  "fim": null
}
```

> `escada` foi encurtada no exemplo; o servidor sempre manda as 10 linhas.

### 3.2 `Estado` — campo por campo

| Campo | Tipo | Exemplo | Uso na interface (guia) |
| :--- | :--- | :--- | :--- |
| `partida_id` | string | `"b7e2…"` | guardado em `sessionStorage`; vai em toda ação |
| `seed` | inteiro | `7` | mostrado na Inspeção; reproduz a partida |
| `status` | `"em_andamento"` \| `"ganhou"` \| `"errou"` \| `"parou"` | `"em_andamento"` | decide entre tela de Pergunta e Fim (§6.10) |
| `rodada` | inteiro 1..10 | `4` | "RODADA 4 DE 10" (§6.3); vai em toda ação |
| `total_rodadas` | inteiro | `10` | "DE 10" |
| `nivel.id` / `nivel.nome` | inteiro 1..4 / string | `2` / `"Médio"` | cabeçalho do cartão; nível **da rodada** (escada) |
| `tema.id` / `tema.nome` | inteiro 1..4 / string | `3` / `"História"` | cabeçalho do cartão; vem de `tema_nome/2` |
| `pergunta.id` | inteiro 1..24 | `4` | Inspeção e anúncio de pulo |
| `pergunta.cadastrada` | booleano | `true` | `false` → aviso de banco parcial (§7.2) |
| `pergunta.enunciado` | string \| `null` | `"Qual tratado…"` | `legend` do `fieldset` (§9.1); `null` se não cadastrada |
| `pergunta.alternativas[]` | lista de 4 objetos (ou `[]`) | ver §3.1 | 4 rádios numerados 1–4 (§6.3, §7.2) |
| `…alternativas[].indice` | inteiro 1..4 | `2` | número da alternativa e tecla `1`–`4` |
| `…alternativas[].texto` | string | `"Tratado de Tordesilhas"` | rótulo |
| `…alternativas[].eliminada` | booleano | `false` | estado **eliminada** (§6.8, §7.2) |
| `valores.acertar` / `.parar` / `.errar` | inteiro (R$, sem centavos) | `10000` / `5000` / `2500` | linha "Se acertar · Se parar · Se errar" e botão "Parar com R$ X" |
| `premio_atual` | inteiro | `5000` | igual a `valores.parar`; valor garantido se parar agora |
| `acertos` | inteiro 0..10 | `3` | tela de Fim ("Acertos: 5 de 10") |
| `pulos.restantes` / `.total` | inteiro 0..3 / `3` | `2` / `3` | marcadores ■■□ e "2 restantes" (§6.7) |
| `pulos.permitido` | booleano | `true` | habilita o botão Pular |
| `pulos.bloqueio` | `null` \| `"rodada_10"` \| `"sem_pulos"` \| `"recusado_nesta_rodada"` \| `"partida_encerrada"` | `null` | texto do motivo ao lado do botão desabilitado |
| `cartas.usos_restantes` / `.total` | inteiro 0..1 / `1` | `1` / `1` | "Cartas · 1 uso" ou "Cartas usadas" |
| `cartas.permitido` | booleano | `true` | habilita o botão Cartas |
| `cartas.bloqueio` | `null` \| `"ja_usadas"` \| `"pergunta_nao_cadastrada"` \| `"partida_encerrada"` | `null` | motivo do botão desabilitado |
| `cartas.k` | inteiro 1..3 \| `null` | `2` | "Você tirou 2 carta(s)" |
| `cartas.eliminadas` | lista de inteiros 1..4 | `[1, 4]` | só tem itens na rodada em que as Cartas foram usadas |
| `cartas.rodada_uso` | inteiro \| `null` | `4` | tela de Fim |
| `escada[]` | 10 objetos | ver §3.1 | escada de prêmios (§7.3) |
| `escada[].situacao` | `"concluida"` \| `"atual"` \| `"futura"` | `"atual"` | ✓ concluída, ▶ ◀ atual, `aria-current="step"` |
| `banco.cadastradas` / `.esperadas` | inteiro / `24` | `8` / `24` | aviso "banco com 8 de 24 perguntas" |
| `banco.modo` | `"real"` \| `"teste"` | `"real"` | `"teste"` → faixa "Banco de teste: perguntas fictícias" |
| `banco.parcial` | booleano | `true` | mostra ou esconde o aviso |
| `fim` | `null` \| objeto | ver §3.4 | tela de Fim |

**Regra de segurança do contrato:** o `Estado` **nunca** traz o índice da alternativa correta enquanto `status = "em_andamento"`. A correta só aparece no `resultado` de `responder` e no `fim`.

### 3.3 `resultado` — um formato por ação

```json
{ "tipo": "acerto", "rodada": 4, "escolhida": 2, "correta": 2,
  "correta_texto": "Tratado de Tordesilhas", "valor": 10000 }
```
`valor` = novo prêmio garantido (coluna *Acertar*). Na rodada 10, o `estado.status` vira `"ganhou"`.

```json
{ "tipo": "erro", "rodada": 4, "escolhida": 3, "correta": 2,
  "correta_texto": "Tratado de Tordesilhas", "valor": 2500 }
```
`valor` = coluna *Errar*. `estado.status` vira `"errou"`.

```json
{ "tipo": "pulo_aceito", "rodada": 4, "id_anterior": 4, "id_novo": 12,
  "pulos_restantes": 1 }
```
O `estado.pergunta` já é a substituta. A interface mostra "Pergunta trocada pelo solver…" (guia §6.7).

```json
{ "tipo": "pulo_recusado", "rodada": 4, "motivo": "sem_substituta",
  "pulos_restantes": 2 }
```
**Pulo recusado (decisão da Alane):** status HTTP **200**, porque é um resultado previsto do jogo, não uma falha.
- `pulos_restantes` igual ao de antes: **o pulo não é gasto**.
- `estado.pulos.permitido = false` e `estado.pulos.bloqueio = "recusado_nesta_rodada"`, só até a rodada mudar.
- A pergunta continua a mesma. A interface mostra a faixa informativa ⊘ e deixa visível até a resposta (guia §6.7, §9.4).

```json
{ "tipo": "cartas", "rodada": 4, "k": 2, "eliminadas": [1, 4] }
```
`estado.pergunta.alternativas[i].eliminada` já vem marcado.

```json
{ "tipo": "parou", "rodada": 6, "valor": 25000 }
```
`valor` = coluna *Parar*. `estado.status` vira `"parou"`.

### 3.4 `fim` (quando `status ≠ "em_andamento"`)

```json
{
  "tipo": "parou",
  "rodada": 6,
  "valor": 25000,
  "acertos": 5,
  "pulos_usados": 1,
  "cartas": { "usadas": true, "eliminadas": 2 }
}
```
Atende as 3 variantes da tela de Fim (guia §6.10): `"ganhou"`, `"errou"`, `"parou"`.

### 3.5 `Trilha` (Inspeção, guia §6.11)

```json
{
  "origem": "partida",
  "seed": 7,
  "linhas": [
    { "rodada": 1, "id": 3, "nivel": {"id": 1, "nome": "Fácil"}, "tema": {"id": 3, "nome": "História"},
      "cadastrada": true, "tema_diferente_anterior": null, "pulos": [] },
    { "rodada": 4, "id": 12, "nivel": {"id": 2, "nome": "Médio"}, "tema": {"id": 3, "nome": "História"},
      "cadastrada": false, "tema_diferente_anterior": true,
      "pulos": [ { "id_pulado": 8, "resultado": "aceito" } ] }
  ],
  "verificacoes": {
    "r1_ids_distintos":   { "ok": true, "distintos": 10 },
    "r2_escalada":        { "ok": true },
    "r3_adjacentes":      { "ok": true },
    "r4_contagem_temas":  { "ok": true, "contagens": { "1": 3, "2": 2, "3": 3, "4": 2 } }
  }
}
```

- `origem`: `"partida"` (rota com `partida_id`) ou `"nova"` (rota com `seed`).
- `linhas` sempre tem 10 itens; o exemplo foi encurtado.
- `nivel` e `tema` da trilha vêm de `carregar_metadados_perguntas/2`, ou seja, **o que o solver usou** para provar R1–R4.
- `verificacoes` são recalculadas pelo motor a partir da trilha final. É a prova visual de R1–R4, independente do solver.
- `pulos[].resultado`: `"aceito"` ou `"recusado"` (recusa entra na trilha para a demo).

---

## 4. Estado da partida

### 4.1 Acumulador do loop recursivo

O estado é um termo composto `estado/9`. Foi escolhido termo composto, e não dict, porque é o formato da apostila e fica fácil de explicar no relatório.

```prolog
estado(Seed, Rodada, Trilha, PulosRestantes, Cartas, PuloRecusado, Pulos, Respostas, Status)
```

| Arg | Nome | Domínio | Significado |
| :-: | :--- | :--- | :--- |
| 1 | `Seed` | inteiro | semente usada em `gerar_partida/2` |
| 2 | `Rodada` | 1..10 | rodada atual |
| 3 | `Trilha` | lista de 10 IDs | trilha atual, já com as substitutas dos pulos |
| 4 | `PulosRestantes` | 0..3 | começa em 3 |
| 5 | `Cartas` | `nao_usadas` \| `usadas(Rodada, K, Eliminadas)` | 1 uso por partida |
| 6 | `PuloRecusado` | `nao` \| `sim` | `sim` só na rodada da recusa; volta a `nao` ao avançar |
| 7 | `Pulos` | lista de `pulo(Rodada, IdAntigo, IdNovo)` e `recusa(Rodada, Id)` | histórico de pulos, para a Inspeção |
| 8 | `Respostas` | lista de `resposta(Rodada, Id, Escolhida, Correta)` | acertos e o erro final |
| 9 | `Status` | `em_andamento` \| `ganhou` \| `errou` \| `parou` | situação da partida |

- **Valores não ficam no estado:** prêmio, acertos e IDs bloqueados são **derivados** (`premios_rodada/4`, contagem em `Respostas`, `Trilha` ∪ `Pulos`). Assim o estado não fica incoerente.
- **Loop com acumulador:** `jogar(+E0, +Acoes, -EFinal)` percorre uma lista de ações chamando `aplicar_acao/4`; o estado é o acumulador. Pára quando as ações acabam ou quando `Status ≠ em_andamento`.

```prolog
jogar(E, _, E)            :- estado_encerrado(E), !.
jogar(E, [], E).
jogar(E0, [A|As], E)      :- aplicar_acao(A, E0, E1, _), jogar(E1, As, E).
```

> Esse é o único trecho de código do documento: é a forma do loop, não a implementação.

### 4.2 Como o estado sobrevive entre requisições

- `main.pl` guarda `partida_salva(PartidaId, Estado, UltimoUso)` como fato dinâmico.
- Cada requisição de ação faz, **dentro de `with_mutex(partidas, …)`**: ler estado → `aplicar_acao/4` → gravar novo estado. O mutex é necessário porque o `thread_httpd` atende requisições em várias threads.
- `PartidaId` é um UUID (`library(uuid)`).
- Limite de 50 partidas guardadas; ao passar disso, sai a de `UltimoUso` mais antigo.
- Reiniciar o servidor apaga as partidas. A interface trata o `404 partida_inexistente` com "Partida não encontrada. Jogar de novo?".
- O navegador guarda só o `partida_id` em `sessionStorage`. Recarregar a página chama `GET /api/partida/estado` e continua de onde parou.

### 4.3 Por que o estado fica no servidor

**Escolha:** estado no servidor, com token (`partida_id`). **Motivo:** o estado contém o gabarito e a trilha futura; no cliente, a resposta certa ficaria visível no DevTools. É uma demo local de 1 jogador, então guardar em memória é suficiente e não precisa de banco de dados nem de cookie de sessão.

---

## 5. Predicados públicos de `motor_jogo.pl`

`:- module(motor_jogo, [...])` exporta só a lista abaixo. Nenhum deles sabe que existe HTTP.

| Predicado | Descrição |
| :--- | :--- |
| `nova_partida(+Seed, -Estado)` | Chama `gerar_partida/2` com limite de 5 s e monta o estado da rodada 1 com 3 pulos e Cartas não usadas. |
| `aplicar_acao(+Acao, +E0, -E, -Resultado)` | Um passo do jogo. `Acao` ∈ `responder(N)`, `pular`, `cartas(K)`, `parar`. Lança `milhao_erro(Codigo, Detalhes)` se a ação não for permitida. |
| `jogar(+E0, +Acoes, -EFinal)` | Loop recursivo com acumulador: aplica a lista de ações em ordem (usado nos testes e no relatório). |
| `conferir_rodada(+Estado, +Rodada)` | Lança `milhao_erro(rodada_fora_de_ordem, …)` se `Rodada` não for a atual. |
| `estado_publico(+Estado, -Dict)` | Monta o `Estado` JSON da §3.2, **sem** o gabarito enquanto a partida está em andamento. |
| `resultado_publico(+Resultado, -Dict)` | Monta o `resultado` JSON da §3.3. |
| `premios_rodada(+Rodada, -Acertar, -Parar, -Errar)` | Os 3 valores da rodada, conforme `PLANEJAMENTO.md` §6 (10 fatos). |
| `premio_final(+Estado, -Valor)` | Valor levado ao fim: 1.000.000, coluna *Errar* ou coluna *Parar*. |
| `inspecionar_trilha(+Origem, -Dict)` | `Origem` = `partida(Estado)` ou `seed(S)`. Monta a `Trilha` da §3.5 com as verificações R1–R4. |
| `situacao_banco(-Cadastradas, -Esperadas, -Modo)` | Quantas perguntas têm fato `pergunta/6` e se o banco de teste está ativo. |

**Regras internas que o Software Engineer precisa respeitar:**

- **Nível e tema da trilha** vêm de `carregar_metadados_perguntas/2`, igual ao solver. **Enunciado, alternativas e correta** vêm de `pergunta/6`.
- **Cabeçalho do cartão:** `nivel` = nível da rodada (escada). `tema` = tema do fato `pergunta/6` se cadastrada; senão, o tema dos metadados.
- **`responder(N)`:** acerto → `Rodada + 1` (ou `ganhou` na 10), `PuloRecusado = nao`. Erro → `errou`.
- **`pular`:** chama `substituir_pergunta(NivelDaRodada, Bloqueados, TemaAnt, TemaProx, Contagens, NovoID)` com limite de 5 s.
  - `Bloqueados` = os 10 IDs da `Trilha` + todos os IDs já pulados + **IDs sem fato `pergunta/6`** (assim o pulo nunca troca por pergunta não cadastrada).
  - `TemaAnt` = tema da rodada anterior (0 na rodada 1). `TemaProx` = tema da próxima (0 na rodada 10).
  - `Contagens` = `[C1,C2,C3,C4]` dos temas da trilha **sem** a pergunta que está saindo.
  - Solver falhou → `pulo_recusado`, pulos iguais, `PuloRecusado = sim`, registra `recusa/2`.
- **`cartas(K)`:** se `K` vier livre, o motor sorteia `K` em 1..3 (`random_between/3`). Testes passam `K` fixo. Chama `eliminar_cartas(Correta, K, Eliminadas)`.
- **`parar`:** sempre permitido em andamento, inclusive com pergunta não cadastrada.
- Toda chamada ao solver usa `once/1` (o solver deixa pontos de escolha) e `call_with_time_limit/2` (`library(time)`).

---

## 6. Estrutura de `web/`

> **Revisão 2:** a estrutura atualizada (GSAP local, `animacoes.js`, `tokens.css`, fontes Lilita One) está em §13.2. A tabela abaixo é a da v1, já implementada.

HTML, CSS e JavaScript puros. **Sem framework, sem build, sem CDN.** Tudo é servido por `main.pl` e funciona com a rede desligada.

```text
web/
├── index.html            # todas as telas como <section hidden>; landmarks, <dialog> de Parar
├── css/
│   └── estilo.css        # tokens do guia (§3–5), componentes e estados (§7), responsivo (§10)
├── js/
│   ├── api.js            # fetch das rotas da §2; converte erro HTTP em {codigo, mensagem}
│   ├── app.js            # máquina de telas, desenho a partir do Estado JSON, foco e anúncios (§9.4)
│   └── teclado.js        # atalhos 1–4, P, C, Enter, Esc e o interruptor de atalhos (§9.2)
└── fonts/
    ├── bitter-*.woff2                   # títulos (guia §4), licença OFL
    ├── atkinson-hyperlegible-*.woff2    # texto (guia §4), licença OFL
    └── LICENCAS.txt
```

| Arquivo | Responsabilidade | Não faz |
| :--- | :--- | :--- |
| `index.html` | Estrutura e textos fixos de Início, Carregando, Pergunta, Fim, Inspeção, Benchmark; `lang="pt-BR"` | lógica |
| `css/estilo.css` | Visual "Cordel de Auditório"; estados normal, foco, selecionado, correto, errado, eliminada, desabilitado; `prefers-reduced-motion`; `forced-colors` | conteúdo |
| `js/api.js` | Uma função por rota; timeout de 10 s; erro de rede vira "Não consegui falar com o servidor Prolog…" (guia §6.2) | desenhar tela |
| `js/app.js` | Guarda `partida_id` em `sessionStorage`; desenha **só** a partir do `Estado` recebido; confirmação em 2 passos; foco previsível | regras do jogo (nunca calcula prêmio nem decide se pode pular) |
| `js/teclado.js` | Atalhos e preferência ligada/desligada em `localStorage` | chamar a API direto |

- `js/*.js` carregados com `<script type="module">` (funciona porque a página vem de `http://localhost`, não de `file://`).
- **A interface não duplica regra:** botão habilitado ou não vem de `pulos.permitido` e `cartas.permitido`; valores vêm de `valores` e `escada`.
- As fontes precisam ser baixadas uma vez (Google Fonts / repositório oficial, licença OFL) e copiadas para `web/fonts/`. Se faltarem, o CSS cai para `Georgia` / `system-ui`.

---

## 7. Erros e casos de borda

### 7.1 Tabela de casos

| Caso | Onde é detectado | Resposta | O que a interface faz |
| :--- | :--- | :--- | :--- |
| Partida inexistente | `main.pl` (tabela) | 404 `partida_inexistente` | "Partida não encontrada. Jogar de novo?" e volta ao Início |
| Rodada fora de ordem (clique duplo, aba antiga) | motor, `conferir_rodada/2` | 409 `rodada_fora_de_ordem` + `rodada_atual` | busca `GET /estado` e redesenha, sem mensagem de erro |
| Resposta inválida (`alternativa` = 0, 5, `"b"`) | `main.pl` (validação do JSON) | 400 `campo_invalido` | não deveria acontecer pela UI; mostra faixa de erro técnico |
| Responder alternativa eliminada | motor | 409 `alternativa_eliminada` | não deveria acontecer (rádio desabilitado); redesenha |
| Pulo na rodada 10 | motor | 409 `pulo_proibido_rodada_10` | botão já vem desabilitado com "Não é possível pular a pergunta do milhão" |
| Pulo sem pulos restantes | motor | 409 `sem_pulos` | botão já vem desabilitado |
| Solver sem substituta | motor | **200** `pulo_recusado`, pulo não gasto | faixa informativa ⊘ (guia §6.7) |
| Segundo pulo após recusa na mesma rodada | motor | 409 `pulo_recusado_nesta_rodada` | botão já vem desabilitado com "Sem substituta válida nesta rodada" |
| Cartas já usadas | motor | 409 `cartas_ja_usadas` | botão já vem "Cartas usadas" |
| Ação depois do fim | motor | 409 `partida_encerrada` | mostra a tela de Fim |
| `gerar_partida/2` falha | motor | 503 `solver_sem_solucao` | erro da tela Carregando + **Tentar de novo** |
| Solver passa de 5 s | motor (`call_with_time_limit`) | 503 `solver_tempo_esgotado` | idem; no pulo, a pergunta fica e o pulo não é gasto |
| Servidor desligado | navegador | falha de rede | "Não consegui falar com o servidor Prolog. Confira se `main.pl` está rodando…" |
| Exceção não prevista | `main.pl` (`catch/3` em toda rota) | 500 `erro_interno` | faixa de erro técnico; detalhe só no terminal |

### 7.2 Banco parcial (hoje: 8 de 24 perguntas)

**Situação conferida em 02/12/2026** (rodando o solver sem alterar nada):
- `gerar_partida(1, T)` → `[2,5,4,8,12,10,21,15,20,23]`; só os IDs 2, 5, 4 e 8 têm fato `pergunta/6`.
- Com menos de 24 fatos, o solver usa a **projeção** do planejamento. Os IDs 4–8 reais têm nível e tema diferentes da projeção (ex.: ID 5 é Médio/Cultura no banco, Fácil/Comp. na projeção).
- As 8 perguntas da Alane estão em `minhas_perguntas/perguntas_alane.pl`, com IDs provisórios 1..8. **Não são carregadas** pelo servidor (colidiriam com os IDs 1..8 do banco).

**Comportamento definido:**
1. Pergunta sem fato → `pergunta.cadastrada = false`, `enunciado = null`, `alternativas = []`.
2. A interface mostra: "A pergunta ID 12 ainda não está no banco (8 de 24 cadastradas). Você pode pular ou parar."
3. Responder e Cartas → bloqueados (`pergunta_nao_cadastrada`). Pular e Parar → permitidos.
4. O pulo bloqueia IDs não cadastrados, então só troca por pergunta jogável. Com banco parcial, recusas ficam mais comuns; isso é esperado.
5. Quando o banco chegar a 24, nada muda no código: `cadastradas = 24`, `parcial = false`, e o aviso some.

**Banco de teste (opcional, desligado por padrão):**
- `swipl main.pl --banco-teste` carrega `tests/fixture_banco_teste.pl`, que acrescenta as perguntas que faltam (IDs 9..24) via `banco_perguntas:pergunta/6` (o predicado é `multifile`). Nada é editado em `banco_perguntas.pl`.
- Nível e tema de cada ID seguem os comentários do próprio `banco_perguntas.pl` (IDs 9..24). Conferi: dá 7/7/7/3 por nível e a mesma distribuição de temas do planejamento.
- Enunciados começam com `[TESTE]`. O `Estado` traz `banco.modo = "teste"` e a interface mostra a faixa "Banco de teste: perguntas fictícias".
- Se o banco real já tiver 24 perguntas, `main.pl` ignora a opção e avisa no terminal.
- Serve para jogar a partida inteira e para os testes do motor antes da consolidação.

---

## 8. Plano de testes do Papel B

Nada é implementado nesta fase. Os testes ficam em `tests/` e rodam com:
- `swipl -g run_tests -t halt tests/test_motor_jogo.pl`
- `swipl -g run_tests -t halt tests/test_rotas.pl`

### 8.1 Motor (`tests/test_motor_jogo.pl`, plunit, com o banco de teste)

| # | Caso | Pronto quando |
| :-: | :--- | :--- |
| M1 | `nova_partida/2` | rodada 1, 3 pulos, Cartas `nao_usadas`, trilha de 10 IDs, `status = em_andamento` |
| M2 | `premios_rodada/4` | as 10 linhas batem com `PLANEJAMENTO.md` §6 |
| M3 | Acerto | avança a rodada; `valor` = *Acertar*; acerto na 10 → `ganhou`, 1.000.000 |
| M4 | Erro | `errou`; `valor` = *Errar* (rodada 10 → 0) |
| M5 | Parar | `parou`; `valor` = *Parar* (rodada 1 → 0) |
| M6 | Pulo aceito | pulos −1; novo ID com mesmo nível, fora dos bloqueados, tema ≠ vizinhos, tema com ≤ 3 |
| M7 | Pulo recusado | estado montado sem substituta possível → pulos iguais, `PuloRecusado = sim`, segundo pulo lança `pulo_recusado_nesta_rodada`, próxima rodada volta a `nao` |
| M8 | Pulo proibido | rodada 10 → `pulo_proibido_rodada_10`; 0 pulos → `sem_pulos` |
| M9 | Cartas | `cartas(2)` elimina 2 índices sem a correta; segundo uso → `cartas_ja_usadas`; responder eliminada → `alternativa_eliminada` |
| M10 | Sigilo | `estado_publico/2` em andamento não contém a chave `correta` em nenhum nível |
| M11 | Banco parcial (sem fixture) | pergunta sem fato → `cadastrada = false`; responder → `pergunta_nao_cadastrada`; pulo nunca devolve ID sem fato |
| M12 | `jogar/3` | lista `[responder(..), pular, cartas(1), parar]` chega ao estado final esperado |
| M13 | Inspeção | `inspecionar_trilha(seed(S), _)` com `S` em 1..20 → as 4 verificações `ok = true` |
| M14 | Fora de ordem / encerrada | `conferir_rodada/2` errado → `rodada_fora_de_ordem`; ação após fim → `partida_encerrada` |

### 8.2 Rotas (`tests/test_rotas.pl`, plunit + `library(http/http_client)`)

O `setup` sobe o servidor numa porta livre com o banco de teste; o `cleanup` derruba.

| # | Caso | Pronto quando |
| :-: | :--- | :--- |
| R1 | Estáticos | `GET /` → 200 `text/html`; `GET /css/estilo.css` → 200; `GET /../main.pl` → não entrega o arquivo |
| R2 | Saúde | `GET /api/saude` → 200 com `banco.cadastradas` |
| R3 | Partida feliz | `nova` → 201; `responder` certo → 200 `acerto`; `parar` → 200 `parou` |
| R4 | Erros de entrada | JSON quebrado → 400 `json_invalido`; `alternativa: 7` → 400 `campo_invalido`; id inventado → 404 |
| R5 | Conflitos | `rodada` antiga → 409 `rodada_fora_de_ordem`; Cartas 2× → 409 `cartas_ja_usadas` |
| R6 | Pulo | aceito → 200 `pulo_aceito`; recusado (seed preparada) → **200** `pulo_recusado` com pulos iguais |
| R7 | Trilha | `?seed=3` → 200 com 10 linhas; `?partida_id=` em andamento → 409 |
| R8 | Benchmark | `GET` → 200 `disponivel: false`; `POST /rodar` → 503 `benchmark_indisponivel` |
| R9 | UTF-8 | `tema.nome` chega como `"Computação e Lógica"` |
| R10 | Sigilo | nenhuma resposta de `estado` em andamento contém `correta` |

### 8.3 Verificação manual (para o QA Engineer)

- Rede desligada: servidor sobe, fontes carregam, partida inteira joga.
- 1280 × 720: tela de pergunta cabe sem rolar (guia §10).
- Só teclado: partida inteira de Início até Fim (guia §9.2).
- Pulo recusado aparece com a faixa ⊘ e o contador não muda.

---

## 9. Lotes para a fase 4

Ordem obrigatória: Lote 1 → 2 → 3 → 4. Cada lote tem no máximo 3 tarefas e termina com handoff. A branch da fase 4 é decisão da Alane.

### Lote 1 — Motor puro (`motor_jogo.pl`, sem HTTP) · ~3–4 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 1.1 | Estado, escada e nova partida | `estado/9`, `premios_rodada/4`, `nova_partida/2`, `situacao_banco/3`, `tests/fixture_banco_teste.pl` | M1, M2 passam |
| 1.2 | Responder, parar e loop | `aplicar_acao/4` para `responder`/`parar`, `conferir_rodada/2`, `jogar/3`, `premio_final/2` | M3, M4, M5, M12, M14 passam |
| 1.3 | Pular, Cartas, visão pública e inspeção | `pular` (com recusa), `cartas(K)`, `estado_publico/2`, `resultado_publico/2`, `inspecionar_trilha/2` | M6–M11, M13 passam |

### Lote 2 — Servidor (`main.pl`) · ~2–3 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 2.1 | Esqueleto do servidor | `swipl main.pl` sobe em `localhost:8000`, serve `web/` (com `index.html` provisório), `/api/saude`, formato de erro, `--porta`, `--banco-teste` | R1, R2, R9 passam |
| 2.2 | Rotas da partida | `nova`, `estado`, `responder`, `pular`, `cartas`, `parar`; tabela com mutex e limite de 50 | R3–R6, R10 passam |
| 2.3 | Trilha e benchmark indisponível | `GET /api/trilha` (2 modos), `GET /api/benchmark`, `POST /api/benchmark/rodar`, detecção de `benchmark.pl` | R7, R8 passam |

### Lote 3 — Interface: jogo principal (`web/`) · ~4–5 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 3.1 | Base visual e Início | `index.html`, `estilo.css` (tokens, foco, responsivo), `fonts/`, `api.js`; telas Início e Carregando com erro de servidor | Início abre offline, foco no **Jogar**, contraste igual ao guia §3.2 |
| 3.2 | Pergunta, confirmação, acerto e erro | cartão, 4 rádios, escada, linha dos 3 valores, confirmação em 2 passos, feedback | partida jogável com o banco de teste até acertar ou errar; anúncios da §9.4 do guia |
| 3.3 | Fim de jogo | 3 variantes, **Jogar de novo**, **Ver trilha desta partida**; retomada após recarregar | as 3 variantes aparecem com valor certo; F5 no meio da partida continua nela |

### Lote 4 — Ajudas, Inspeção e Benchmark (`web/`) · ~3–4 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 4.1 | Pular, Cartas e Parar | botões com contadores e motivos, faixa de pulo recusado, alternativas eliminadas, `<dialog>` de Parar | guia §6.7–6.9 conferido item a item; recusa não muda o contador |
| 4.2 | Inspeção e Benchmark | tabela da trilha com R1–R4; tela de Benchmark com botão desabilitado e "Benchmark ainda não conectado ao servidor" | Inspeção mostra 10 linhas e 4 ✓; Benchmark mostra "—" e o motivo |
| 4.3 | Teclado e acessibilidade | `teclado.js`, interruptor de atalhos, ordem de foco, `aria-live`, banco parcial e banco de teste visíveis | verificação manual da §8.3 completa sem falhas |

**Fora dos lotes (depende da Laura):** ligar `POST /api/benchmark/rodar` ao `benchmark.pl` quando ele existir e o contrato da §2.4 for aceito. ~1 h.

---

## 10. Critérios de aceite da arquitetura

- [ ] `motor_jogo.pl` roda e passa nos testes sem carregar nenhuma biblioteca HTTP.
- [ ] Nenhuma resposta da API revela a alternativa correta antes da resposta do jogador.
- [ ] Pulo recusado devolve 200, mantém os pulos e bloqueia o Pular só naquela rodada.
- [ ] Servidor sobe e a partida funciona com o banco de 8, com o banco de teste e (depois) com o banco de 24, sem mudar código.
- [ ] Servidor sobe sem `benchmark.pl` e a tela de Benchmark mostra o estado "indisponível".
- [ ] Interface funciona sem internet e sem nenhum passo de build.
- [ ] Nenhum arquivo do Kalebe ou da Laura foi alterado.

---

## 11. Em aberto

> Situação em 03/12. Itens resolvidos ficam riscados para manter o histórico.

1. ~~Contrato do benchmark~~ — fechado em 04/12 na §2.4, agora com a Alane. Aguarda a aprovação dela antes do Lote 9.
2. ~~Banco de teste (`--banco-teste`)~~ — implementado e em uso desde o Lote 1.
3. **Consolidação do banco:** os comentários de `banco_perguntas.pl` reservam os IDs 9..16 para a Alane com nível/tema fixos, mas `perguntas_alane.pl` tem outra distribuição de temas. É o maior risco da demo (QA: 149 de 282 perguntas com nível errado no banco real). Não muda código do Papel B.
4. ~~Branch da fase 4~~ — `feat/papel-b-motor-web`. Branch da revisão 2: ver §13.9.
5. ~~Cartas na rodada 10~~ — **liberadas**, decisão da Alane em 03/12. O motor já faz assim.
6. **Revisão 2:** ver §13.10.

---

## 12. Handoff

- **Issue / Card (GitHub Projects):** sem issue criada — Fase 2, Arquitetura do Papel B
- **Origem:** Software Architect
- **Próxima equipe:** Tech Lead
- **Status:** ok (aguardando aprovação da Alane)
- **Artefatos alterados/criados:**
  - `docs/arquitetura.md`
- **Premissas e decisões:**
  - `main.pl` é servidor HTTP (não menu de terminal); as 3 opções do menu viram telas e rotas.
  - Estado no servidor, em memória, com `partida_id` e mutex; navegador guarda só o id.
  - Regras só em `motor_jogo.pl`; `aplicar_acao/4` é o passo e `jogar/3` é o loop com acumulador.
  - Pulo recusado = 200 `pulo_recusado`, pulo não gasto; pulo nunca escolhe pergunta não cadastrada.
  - Benchmark com rota e contrato definidos, respondendo "indisponível" até `benchmark.pl` existir.
- **Comandos de validação rodados:**
  - `swipl -g "gerar_partida(S,T) ..."` com seeds 1, 2, 42 → trilhas de 10 IDs; só 3 ou 4 IDs cadastrados por trilha.
  - `substituir_pergunta(4, [22,23,24], 0, 0, [2,2,2,2], N)` → falha (esperado: só 3 perguntas do milhão).
  - `git status --short` → só `docs/` novo e `.gitignore` já alterado antes; nenhum `.pl` tocado.
- **O que falta / Motivo (se falhou ou devolvido):**
  - Aprovação da Alane; depois, Lote 1 com o Software Engineer.
  - Itens da §11.

---

## 13. Revisão 2 (03/12/2026): Design System "Auditório Cartoon"

**Entrada:** aprovação da Alane em 03/12 com 6 ajustes: alternativas com pontas, fontes Lilita One + Atkinson já em `web/fonts/`, GSAP local, Cartas liberadas na rodada 10, benchmark com dados de exemplo, aplicar antes de 05/12. O visual é do `docs/design-guide.md` (v2); aqui fica só como montar.

### 13.1 O que muda e o que não muda

| Parte | Muda? | Detalhe |
| :--- | :-: | :--- |
| `motor_jogo.pl` | **não** | Cartas na rodada 10 já são permitidas e o pulo recusado já não é gasto (testes M7 e M9). |
| Contrato JSON do jogo (§3) | **não** | Todo elemento novo da tela usa um campo que já existe (§13.4). |
| `main.pl` | **sim, 2 pontos** | (1) tipo MIME do `.woff2`; (2) ordem de escolha do benchmark com dados de exemplo (§13.5). |
| `web/` | **sim** | Visual novo, SVG inline, GSAP (§13.2). |
| `tests/` | **sim** | 1 arquivo de exemplo do benchmark e testes de rota novos (§13.11). |

**Conferido em 03/12:** no SWI-Prolog 11.0.0 desta máquina, `file_mime_type('a.woff2', T)` devolve `application/unknown`. Sem declarar `font/woff2` em `main.pl`, o navegador pode recusar as fontes.

### 13.2 Estrutura de `web/` (revisão 2)

```text
web/
├── index.html              # telas + SVG inline (palco, mesa, escada, alvo) + sprite de ícones
├── css/
│   ├── tokens.css          # NOVO · @font-face + tokens do guia §4.8 (cores, tipo, raios, sombras, durações)
│   └── estilo.css          # reescrito · componentes, 9 estados, placas com pontas, responsivo, forced-colors
├── js/
│   ├── api.js              # sem mudança
│   ├── app.js              # muda · balões, selo "Pulo devolvido", benchmark com dados; chama animacoes.js
│   ├── teclado.js          # sem mudança (a interrupção de animação fica em animacoes.js)
│   ├── animacoes.js        # NOVO · único arquivo que usa o GSAP; catálogo A1–A16 do guia §8
│   └── vendor/
│       ├── gsap.min.js     # NOVO · GSAP 3.15.1, só o núcleo
│       └── LEIA-ME.txt     # NOVO · versão, origem, data, SHA-256, licença
└── fonts/
    ├── lilita-one-latin-400.woff2, lilita-one-latin-ext-400.woff2          # já copiadas pela Alane
    ├── atkinson-hyperlegible-latin{,-ext}-{400,700}.woff2                 # já copiadas pela Alane
    ├── OFL-LilitaOne.txt, OFL-AtkinsonHyperlegible.txt                    # FALTAM (licença OFL)
    └── LEIA-ME.txt         # atualizar: ainda fala de Bitter
```

| Arquivo | Responsabilidade | Não faz |
| :--- | :--- | :--- |
| `css/tokens.css` | Só variáveis e `@font-face`, copiados do guia §4.8 | componentes |
| `css/estilo.css` | Componentes e estados; usa só `var(--…)` de `tokens.css` | definir cor solta em hex |
| `js/animacoes.js` | Lê `window.gsap`; exporta as animações A1–A16; trata `prefers-reduced-motion`; interrompe com tecla ou clique | mudar estado do jogo, chamar a API |
| `js/app.js` | Aplica a classe de estado **antes** e só depois pede a animação | importar ou chamar `gsap` direto |

- Ordem no `index.html`: `tokens.css` → `estilo.css`; `<script src="/js/vendor/gsap.min.js" defer>` **antes** de `<script type="module" src="/js/app.js">`. Scripts `defer` e `module` rodam na ordem do documento, depois da leitura do HTML, então `window.gsap` já existe quando `app.js` começa.
- Continua: sem framework, sem build, sem CDN, sem internet na apresentação.

### 13.3 GSAP local

- **Caminho:** `web/js/vendor/gsap.min.js`. Fica em `vendor/` para separar código de terceiros do nosso.
- **Versão:** 3.15.1 (última no npm, conferido em 03/12). Só o arquivo principal: `elastic`, `back`, `power`, `keyframes` e `gsap.matchMedia()` já estão nele. Nenhum plugin.
- **Como obter (uma vez, com internet, ~5 min):** `npm pack gsap@3.15.1`, extrair `package/dist/gsap.min.js` e copiar para `web/js/vendor/`. Gravar no `LEIA-ME.txt` a versão, a data e o SHA-256 (`certutil -hashfile gsap.min.js SHA256`).
- **Licença:** "Standard no-charge license" da GSAP (gsap.com/standard-license), não MIT. Permite uso gratuito; a restrição é para ferramentas que concorram com o Webflow, o que não é o caso. Registrar o link no `LEIA-ME.txt`.
- **Contrato de `animacoes.js` (forma, não código):**
  - `animar(nome, alvos)` → devolve a animação ou `null`. `nome` é o ID do catálogo do guia (`"A3"`, `"A9"`…).
  - `concluirTudo()` → leva toda animação ativa ao estado final (`progress(1)`).
  - `movimentoReduzido()` → `true` se `prefers-reduced-motion: reduce`.
  - O guia §8.3 cria funções em `window` (`window.animarSelecao`…). Aqui elas viram exportações do módulo, com o mesmo comportamento, para não criar nomes globais.
- **Sem GSAP:** se o arquivo faltar ou não carregar, toda função devolve `null` sem erro. O jogo funciona igual, sem movimento (guia §8.1).
- **Interrupção:** `animacoes.js` registra um único ouvinte de `keydown` e `pointerdown` na fase de captura do `document`. Ele chama `concluirTudo()` antes de `teclado.js` e `app.js` tratarem a tecla. Assim, apertar `1` no meio da A2 termina a A2 e escolhe a alternativa 1.
- **Resposta nunca espera animação:** ao Confirmar, a requisição `responder` sai na hora. A revelação acontece quando chegarem os dois: a resposta do servidor e o fim da A4 (800 ms, ou 300 ms com "Conferindo…" em movimento reduzido). Qualquer tecla encerra a A4.

### 13.4 Elementos novos da tela × campos que já existem

| Elemento do Design System | Campo do contrato (§3) |
| :--- | :--- |
| Lâmpadas do Pular (●●○) | `pulos.restantes`, `pulos.total` |
| Selo "↩ Pulo devolvido", balão do Solver, A9 + A16 | `resultado.tipo = "pulo_recusado"`, `pulos.bloqueio = "recusado_nesta_rodada"` |
| Alvo na escada (A6) | `escada[].situacao` |
| Placas eliminadas (A10) | `pergunta.alternativas[].eliminada`, `resultado.k`, `resultado.eliminadas` |
| Cartas na rodada 10 | `cartas.permitido` já vem `true` na rodada 10 |
| Balão do Apresentador (acerto, erro, parar) | `resultado.valor`, `resultado.correta_texto`, `fim` |
| Estrelas do milhão (A12) / holofotes baixando (A13) | `status`, `fim.tipo` |
| Carimbos da Inspeção (A14) | `Trilha.verificacoes` |

Nenhum campo novo no jogo. O único campo novo é `fonte`, no benchmark (§13.5).

### 13.5 Benchmark com dados de exemplo

> **Atualizado em 04/12:** o formato das linhas passou para `linha/6`, e o `benchmark.pl` agora é da nossa equipe. A especificação fechada está na §2.4. A ordem de escolha abaixo continua valendo.

**Ordem de escolha, na partida do servidor:**

| # | Condição | `fonte` | Resposta |
| :-: | :--- | :--- | :--- |
| 1 | `benchmark.pl` existe e exporta `executar_benchmark/1` | `"real"` | dados da Laura |
| 2 | senão, `tests/fixture_benchmark_exemplo.pl` existe | `"exemplo"` | dados fixos de exemplo |
| 3 | nenhum dos dois | — | v1: `disponivel: false` e 503 `benchmark_indisponivel` (§2.4) |

- **Arquivo de exemplo:** `tests/fixture_benchmark_exemplo.pl`, módulo `benchmark_exemplo`, com as **mesmas** 2 assinaturas propostas à Laura (`executar_benchmark/1`, `benchmark_limite_s/1`). Ele serve também de modelo executável do contrato para ela.
- Usa as 4 linhas e os números de marcador do guia §6.12 (12.345 / 9.876.543 / 321 / tempo esgotado em 60 s) e espera ~1,5 s antes de responder, para o estado "Carregando" aparecer.
- **Campo novo** em `GET /api/benchmark` e `POST /api/benchmark/rodar`: `"fonte": "real" | "exemplo"`. Em `/api/saude`: `"benchmark_fonte"`.

```json
POST /api/benchmark/rodar  →  200
{ "disponivel": true, "fonte": "exemplo", "limite_s": 60,
  "linhas": [ {"cenario": "partida_valida", "metodo": "clpfd", "inferencias": 12345,
               "tempo_ms": 8, "resultado": "solucao"}, "… mais 3 linhas …" ] }
```

- **Na tela, com `fonte = "exemplo"`:** aviso fixo e escrito dentro do `<caption>` da tabela, para o leitor de tela ler junto: "Dados de exemplo, não são medições. Serão trocados pelos resultados do `benchmark.pl` quando ele existir." O visual do aviso é do Product Designer.
- **Troca para os dados reais:** a Laura coloca `benchmark.pl` na pasta e reinicia o servidor. Nada muda na interface. Se a assinatura dela for outra, muda só o adaptador em `main.pl`.
- **Cuidado acadêmico:** os números de exemplo não podem ir para o relatório nem para os slides como resultado.

### 13.6 Alternativas com pontas: técnica

A geometria (profundidade das pontas, se há faixa horizontal ligando as placas) é do guia §7.4. Aqui fica a técnica, escolhida para funcionar sem JavaScript, com texto que quebra linha e as duas placas da linha com a mesma altura.

- **Forma:** `clip-path: polygon(...)` misturando px e % (ex.: pontas com profundidade fixa em px nas duas laterais). A ponta fica igual em qualquer largura.
- **Camadas** (o `clip-path` corta borda e sombra, então elas viram camadas):
  1. camada de foco: só com `:focus-visible` no rádio; amarela, maior que a placa, mesma forma (anel `--foco` do guia);
  2. camada de contorno: cor `contorno`, forma da placa;
  3. camada de preenchimento: recuada 4 px (o `--traco`), com a cor do estado;
  4. texto e bolacha numerada por cima.
- **Sombra dura:** `filter: drop-shadow(6px 6px 0 var(--cor-contorno))` no elemento que contém as camadas. Ela segue as pontas. Hover e pressionado só trocam o deslocamento (8 px / 2 px).
- **Rádio nativo continua:** `<fieldset>` + 4 `<input type="radio">`, teclas 1–4, setas e confirmação em 2 passos iguais à v1.
- **Modo de alto contraste (`forced-colors`):** o Windows apaga fundos, e as camadas sumiriam. Nesse modo, desligar as camadas e usar borda retangular `3px solid CanvasText` e `outline` no foco. O estado continua legível pelo ícone e pela palavra.
- **Área de toque:** a área clicável é o retângulo inteiro do rótulo, inclusive as pontas recortadas. Mínimo 48×48 px.
- **Limitação:** borda **tracejada** não acompanha `clip-path`. O estado "Eliminada" do guia (§7.4, borda tracejada) precisa de outro sinal; sugestão: hachura no preenchimento + risco + palavra "Eliminada" (em aberto, §13.10).

### 13.7 SVG inline

| Tipo | Onde | Por quê |
| :--- | :--- | :--- |
| Peças animadas (holofotes, lâmpadas, alvo, estrelas, engrenagens) | inline no `index.html`, no lugar de uso, com `class` para o GSAP | o GSAP não alcança o interior de um `<use>` |
| Palco e mesa | inline no `index.html` | partes animadas (holofotes, lâmpadas) |
| Ícones repetidos e parados (✓ ✗ ⊘ ↩ ●) | 1 `<svg hidden>` com `<symbol id="ico-…">` no topo do `<body>`, usados com `<use href="#ico-ok">` | escreve uma vez, usa várias |

- Nada de `.svg` externo em `<img>`: não dá para colorir por CSS nem animar.
- Todo SVG decorativo com `aria-hidden="true"` e `focusable="false"` (guia §7).

### 13.8 Lotes da revisão 2

Ordem: Lote 5 → 6 → 7. Cada lote termina com testes e handoff. Total estimado: **~9–12 h**.

#### Lote 5 — Base técnica · ~2–3 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 5.1 | GSAP local e `animacoes.js` | `js/vendor/gsap.min.js` + `LEIA-ME.txt`; `animacoes.js` com `animar`, `concluirTudo`, `movimentoReduzido`, fallback e interrupção | `gsap.version` = `"3.15.1"` no console; com o arquivo renomeado, uma partida inteira ainda vai até o fim sem erro no console |
| 5.2 | Tokens e fontes | `css/tokens.css` com `@font-face` (6 `.woff2`, `unicode-range` latin/latin-ext, `font-display: swap`); MIME `font/woff2` em `main.pl`; licenças OFL; `fonts/LEIA-ME.txt` atualizado | teste R11 passa; títulos aparecem em Lilita One |
| 5.3 | Benchmark com dados de exemplo | `tests/fixture_benchmark_exemplo.pl`; ordem 1-2-3 da §13.5 em `main.pl`; campo `fonte` | R8a e R8b passam; os 24 testes de rota anteriores continuam passando |

#### Lote 6 — Tela de jogo · ~4–5 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 6.1 | Palco, mesa, cartão e escada | SVG inline do palco e da mesa; layout do guia §5; escada com alvo | em 1280×720, a tela de pergunta cabe sem rolar; contraste igual ao guia §4.2 |
| 6.2 | Alternativas com pontas | técnica da §13.6; os 9 estados do guia §7.4; `forced-colors` | os 9 estados vistos no navegador; `Tab`, `1`–`4`, `Enter` e `Esc` iguais à v1 |
| 6.3 | Ajudas, balões e Parar | botões de fliperama com lâmpadas, selo "Pulo devolvido", balões Apresentador e Solver, `<dialog>` de Parar | pulo recusado mostra os 3 sinais do guia §6.7 e o contador não muda; anúncios do guia §9.4 |

#### Lote 7 — Animações e demais telas · ~3–4 h

| # | Tarefa | Entrega | Pronto quando |
| :-: | :--- | :--- | :--- |
| 7.1 | Catálogo de animações | A1–A16 em `animacoes.js`, ligadas aos gatilhos do guia §8.2 | cada animação vista uma vez; qualquer tecla a encerra; com `prefers-reduced-motion`, nada se move |
| 7.2 | Início, Fim, Inspeção e Benchmark | visual v2; Inspeção "Arquivo do solver" com carimbos; Benchmark nos 4 estados com o aviso de dados de exemplo | Benchmark mostra a tabela de exemplo com o aviso no `<caption>`; Inspeção mostra 10 linhas e 4 carimbos |
| 7.3 | Regressão | `tests/` completos + verificação manual da §13.11 | 41 testes do motor e todos os de rota passam; handoff para o QA |

**Se o tempo apertar:** Lotes 5 e 6 cabem em 03/12; o Lote 7 em 04/12. Se precisar cortar, no 7.1 ficam primeiro as animações da demo: A2 (nova pergunta), A3 (seleção), A5 (acerto), A7 (erro), A9 + A16 (pulo recusado). As outras são acabamento.

### 13.9 Branch

Recomendo uma branch nova a partir de `672d85f`: `feat/papel-b-auditorio-cartoon`. Assim a v1 validada pelo QA continua intacta como plano B para a demo de 09/12. A decisão é da Alane.

### 13.10 Em aberto e riscos da revisão 2

1. **Licenças OFL das fontes:** os 6 `.woff2` estão em `web/fonts/`, mas os textos de licença OFL não. A OFL pede que a licença acompanhe a fonte redistribuída. Entra na tarefa 5.2.
2. **Alternativa "Eliminada":** a borda tracejada do guia não funciona com placa de pontas. Precisa do Product Designer escolher outro sinal (sugestão na §13.6).
3. **Prazo:** ~9–12 h de trabalho. Fazer tudo em 03/12 é arriscado; o plano realista é Lotes 5 e 6 hoje e Lote 7 em 04/12, com a lista de corte da §13.8.
4. **Benchmark:** os dados reais continuam dependendo do aceite da Laura ao contrato (§11, item 1).
5. **Fontes e GSAP versionados:** `web/fonts/*.woff2` ainda estão fora do Git, e `docs/` também. O commit é do Software Engineer no Lote 5; nada disso foi versionado nesta etapa.

### 13.11 Testes da revisão 2

**Rotas (`tests/test_rotas.pl`):**

| # | Caso | Pronto quando |
| :-: | :--- | :--- |
| R8a | Benchmark com dados de exemplo | `GET /api/benchmark` → 200, `fonte = "exemplo"`; `POST /rodar` → 200 com 4 linhas |
| R8b | Sem `benchmark.pl` e sem exemplo | o teste aponta a busca para um caminho inexistente → volta ao 503 `benchmark_indisponivel` |
| R11 | Fontes | `GET /fonts/lilita-one-latin-400.woff2` → 200, `Content-Type: font/woff2` |
| R12 | GSAP | `GET /js/vendor/gsap.min.js` → 200, `text/javascript` |

**Manual (para o QA Engineer):**
- `gsap.min.js` renomeado: partida inteira funciona, sem movimento.
- `prefers-reduced-motion` ligado: nenhuma animação se move; só cor e texto mudam.
- Tecla durante animação: a animação termina na hora e a tecla faz efeito.
- 1280×720 sem rolagem; contraste mínimo do guia §4.2; `forced-colors` com as placas legíveis.
- Rede desligada: fontes (DevTools: 200 `font/woff2`) e GSAP carregam do servidor local.

---

## 14. Handoff da revisão 2

- **Issue / Card (GitHub Projects):** sem issue criada — Revisão 2 da arquitetura, Design System "Auditório Cartoon"
- **Origem:** Software Architect
- **Próxima equipe:** Tech Lead
- **Status:** ok (aguardando aprovação da Alane)
- **Artefatos alterados/criados:**
  - `docs/arquitetura.md` (cabeçalho, §0, §2.4, §2.5, §6, §11, §13 e §14)
- **Premissas e decisões:**
  - Motor e contrato JSON do jogo não mudam; só `web/`, 2 pontos de `main.pl` e `tests/`.
  - GSAP 3.15.1 local em `web/js/vendor/gsap.min.js`, carregado com `defer` antes do `app.js`; só `animacoes.js` usa o GSAP; sem ele, o jogo funciona sem movimento.
  - Benchmark: real → exemplo → indisponível, com o campo `fonte` e aviso escrito na tabela.
  - Alternativas com pontas por `clip-path` em camadas, sombra por `drop-shadow`, retângulo em `forced-colors`.
  - Registrados na §2.5 os códigos `arquivo_inexistente` e o 409 da trilha por seed, criados na fase 5.
- **Comandos de validação rodados:**
  - `swipl … file_mime_type('a.woff2', T)` → `application/unknown` (por isso o MIME em `main.pl`).
  - `npm view gsap version license` → `3.15.1`, "Standard 'no charge' license".
  - `git status --short` → só `docs/`, `web/fonts/*.woff2` (da Alane) e `.gitignore` fora do Git; nenhum `.pl`, `.js`, `.css` ou `.html` alterado.
- **O que falta / Motivo (se falhou ou devolvido):**
  - Aprovação da Alane da revisão 2 e da branch (§13.9).
  - Product Designer: sinal da "Eliminada" com placa de pontas (§13.10, item 2).

---

## 15. Handoff da revisão 3 (benchmark)

- **Issue / Card (GitHub Projects):** #3 — contrato do benchmark (a issue ainda fala da Laura; não comentei nela)
- **Origem:** Software Architect
- **Próxima equipe:** Tech Lead
- **Status:** ok (aguardando aprovação da Alane)
- **Artefatos alterados/criados:**
  - `docs/arquitetura.md` (§2.4 reescrita; §2.5, §11 e §13.5 com 1 linha cada; esta §15)
- **Premissas e decisões:**
  - Instâncias em escada: rodadas fixas pela trilha de `gerar_partida(1, _)`; os métodos decidem F = 4 ou F = 10 rodadas; R1–R4 sempre inteiras.
  - Restrição impossível: cada tema exatamente 2 vezes (8 ≠ 10), só no modelo do benchmark.
  - Limite de 10 s de relógio por execução; estourar é resultado `tempo_esgotado`.
  - Medição com `call_time/3`: inferências como métrica principal; tempo de relógio, porque a CPU no Windows anda em degraus de 15,625 ms.
  - `linha/6` com `RodadasLivres`; átomos antigos mantidos; mudanças pequenas em `main.pl`, no arquivo de exemplo e em `web/` (§2.4.8).
- **Comandos de validação rodados:**
  - Protótipo de medição em `rascunho/medir_benchmark.pl`, no workspace do Software Architect (fora do repositório) → números da §2.4.2, com banco de 8 e com `tests/fixture_banco_teste.pl`.
  - `swipl -g "call_time(numlist(1,1000,_), T)"` → `time{cpu:0.015625, inferences:26482, wall:0.26}`.
  - Nenhum comando de git rodado; nenhum arquivo do repositório além deste `.md` alterado.
- **O que falta / Motivo (se falhou ou devolvido):**
  - Aprovação da Alane; depois, Lote 9 (§2.4.11) com o Software Engineer.
  - Decisões abertas: limite de 10 s (espera de ~30 s na demo) e quem faz a parte de `web/` agora que a Laura cuida do front.
