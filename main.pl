% ==============================================================================
% main.pl - Servidor HTTP do Jogo do Milhao (Papel B)
% Integrante B (Alane) - Grupo 6: Alane, Kalebe e Laura
% ==============================================================================
% Decisao de arquitetura (docs/arquitetura.md, secao 1.2): main.pl e um
% servidor HTTP do SWI-Prolog, nao o menu de terminal do PLANEJAMENTO.md.
% As 3 opcoes do menu viram rotas: Jogar, Inspecionar Trilha e Benchmark.
%
% Este arquivo so traduz JSON <-> termos Prolog. As regras do jogo ficam em
% motor_jogo.pl, que nao conhece HTTP.
%
% Como rodar (na pasta do projeto):
%   swipl main.pl                  -> http://localhost:8000/
%   swipl main.pl --porta=8080     -> outra porta
%   swipl main.pl --banco-teste    -> completa o banco com perguntas [TESTE]
% ==============================================================================

:- module(servidor, [
    iniciar_servidor/2,
    parar_servidor/1,
    usar_banco_teste/0
]).

:- encoding(utf8).

:- use_module(library(http/thread_httpd)).
:- use_module(library(http/http_dispatch)).
:- use_module(library(http/http_json)).
:- use_module(library(http/http_files)).
:- use_module(library(http/http_parameters)).
:- use_module(library(http/http_client)).
:- use_module(library(json)).
:- use_module(library(uuid)).
:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module(library(aggregate)).
:- use_module(motor_jogo).

% So sobe o servidor quando este e o arquivo executado (`swipl main.pl`).
% Carregado por outro arquivo (ex.: `swipl tests/test_rotas.pl`), nao
% registra o main/0, senao o processo nunca terminaria.
:- if(( prolog_load_context(source, Este),
        current_prolog_flag(associated_file, Executado),
        same_file(Este, Executado) )).
:- initialization(main, main).
:- endif.

% Fontes .woff2 (web/fonts/): o SWI 11 responde application/unknown sem isto,
% e o navegador pode recusar a fonte (arquitetura secao 13.1).
:- multifile mime:mime_extension/2.
mime:mime_extension(woff2, 'font/woff2').

:- dynamic partida_salva/3.         % partida_salva(Id, Estado, UltimoUso)
:- dynamic benchmark_fonte/2.          % benchmark_fonte(real|exemplo, Modulo)

% Pasta do projeto, gravada na carga deste arquivo.
:- dynamic pasta_projeto/1.
:- prolog_load_context(directory, Dir),
   retractall(pasta_projeto(_)),
   assertz(pasta_projeto(Dir)).

porta_padrao(8000).
limite_partidas(50).
motivo_benchmark("Benchmark ainda não conectado ao servidor").

% Arquivo de exemplo do benchmark (arquitetura secao 13.5). Dinamico para o
% teste R8b apontar para um caminho inexistente.
:- dynamic caminho_benchmark_exemplo/1.
caminho_benchmark_exemplo('tests/fixture_benchmark_exemplo.pl').

% ------------------------------------------------------------------------------
% 1. INICIO, OPCOES E PARADA
% ------------------------------------------------------------------------------

% main/0: chamado por `swipl main.pl [opcoes]`. Fica rodando ate Ctrl+C.
main :-
    current_prolog_flag(argv, Argv),
    porta_das_opcoes(Argv, Porta),
    (   memberchk('--banco-teste', Argv)
    ->  usar_banco_teste
    ;   true
    ),
    iniciar_servidor(Porta, PortaUsada),
    format("Jogo do Milhão em http://localhost:~w/  (Ctrl+C para sair)~n",
           [PortaUsada]),
    thread_get_message(_).

porta_das_opcoes(Argv, Porta) :-
    member(Opcao, Argv),
    atom_concat('--porta=', Texto, Opcao),
    atom_number(Texto, Porta),
    integer(Porta), !.
porta_das_opcoes(_, Porta) :-
    porta_padrao(Porta).

% iniciar_servidor(?Porta, -PortaUsada): so em localhost. Porta livre -> o
% sistema escolhe (usado nos testes).
iniciar_servidor(Porta, Porta) :-
    detectar_benchmark,
    http_server(http_dispatch, [port(localhost:Porta)]).

parar_servidor(Porta) :-
    http_stop_server(Porta, []).

% --banco-teste: carrega tests/fixture_banco_teste.pl, salvo se o banco
% real ja tiver as 24 perguntas.
usar_banco_teste :-
    situacao_banco(Cad, Esp, _),
    Cad >= Esp, !,
    print_message(warning,
        format("Banco real já tem ~w perguntas; --banco-teste ignorado.", [Cad])).
usar_banco_teste :-
    pasta_projeto(Dir),
    directory_file_path(Dir, 'tests/fixture_banco_teste.pl', Arquivo),
    load_files(Arquivo, [if(not_loaded)]).

% Origem dos dados do benchmark, nesta ordem (arquitetura secao 13.5):
%   1. benchmark.pl exporta executar_benchmark/1            -> fonte real
%   2. senao, o arquivo de exemplo existe                    -> fonte exemplo
%   3. nenhum dos dois                                       -> indisponivel (503)
% O servidor sobe nos 3 casos. benchmark.pl so e lido, nunca alterado.
detectar_benchmark :-
    retractall(benchmark_fonte(_, _)),
    (   carregar_benchmark('benchmark.pl', benchmark)
    ->  assertz(benchmark_fonte(real, benchmark))
    ;   caminho_benchmark_exemplo(Relativo),
        carregar_benchmark(Relativo, benchmark_exemplo)
    ->  assertz(benchmark_fonte(exemplo, benchmark_exemplo))
    ;   true
    ).

carregar_benchmark(Relativo, Modulo) :-
    pasta_projeto(Dir),
    directory_file_path(Dir, Relativo, Arquivo),
    exists_file(Arquivo),
    catch(load_files(Arquivo, [if(not_loaded)]), Erro,
          ( print_message(warning, Erro), fail )),
    current_predicate(Modulo:executar_benchmark/1).

benchmark_disponivel :-
    benchmark_fonte(_, _).

% ------------------------------------------------------------------------------
% 2. ROTAS
% ------------------------------------------------------------------------------
:- http_handler(root(api/saude),            api(saude),     [method(get)]).
:- http_handler(root(api/partida/nova),      api(nova),      [method(post)]).
:- http_handler(root(api/partida/estado),    api(estado),    [method(get)]).
:- http_handler(root(api/partida/responder), api(responder), [method(post)]).
:- http_handler(root(api/partida/pular),     api(pular),     [method(post)]).
:- http_handler(root(api/partida/cartas),    api(cartas),    [method(post)]).
:- http_handler(root(api/partida/parar),     api(parar),     [method(post)]).
:- http_handler(root(api/trilha),            api(trilha),    [method(get)]).
:- http_handler(root(api/benchmark),         api(benchmark), [method(get)]).
:- http_handler(root(api/benchmark/rodar),   api(benchmark_rodar), [method(post)]).
:- http_handler(root(.),   arquivos_web('.'), [prefix]).
% A biblioteca do SWI ja registra css(.) e js(.) para arquivos dela.
% Registrar a mesma chave substitui o handler: /css/ e /js/ vem de web/.
:- http_handler(css(.), arquivos_web(css), [prefix]).
:- http_handler(js(.),  arquivos_web(js),  [prefix]).

% Arquivos estaticos de web/ ("/" entrega index.html; ".." nao sai de web/).
% A biblioteca recusa ".." com permission_error (viraria 500 no formato do
% SWI); aqui vira 404 `arquivo_inexistente` no formato da secao 2.5.
% So erros error(_,_) sao capturados: a resposta de sucesso pode vir por
% throw(http_reply(...)) e precisa passar.
arquivos_web(Sub, Request) :-
    pasta_projeto(Dir),
    directory_file_path(Dir, web, Web),
    directory_file_path(Web, Sub, Pasta),
    catch(http_reply_from_files(Pasta, [indexes(['index.html'])], Request),
          error(Formal, Contexto),
          erro_arquivo(error(Formal, Contexto))),
    !.
arquivos_web(_, _) :-
    responder_erro(erro_api(arquivo_inexistente, _{})).

erro_arquivo(error(permission_error(_, _, _), _)) :- !,
    responder_erro(erro_api(arquivo_inexistente, _{})).
erro_arquivo(error(existence_error(_, _), _)) :- !,
    responder_erro(erro_api(arquivo_inexistente, _{})).
erro_arquivo(Erro) :-
    responder_erro(Erro).

responder_erro(Erro) :-
    erro_para_resposta(Erro, Status, Corpo),
    reply_json_dict(Corpo, [status(Status)]).

% api(+Rota, +Request): toda rota da API passa por aqui e por catch/3.
api(Rota, Request) :-
    catch(rota(Rota, Request, Status, Corpo), Erro,
          erro_para_resposta(Erro, Status, Corpo)),
    reply_json_dict(Corpo, [status(Status)]).

% --- saude e partida ----------------------------------------------------------
rota(saude, _, 200, _{ok: true, banco: Banco, benchmark_disponivel: Bench,
                      benchmark_fonte: Fonte}) :-
    banco_json(Banco),
    booleano(benchmark_disponivel, Bench),
    fonte_benchmark(Fonte).

rota(nova, Request, 201, _{estado: Estado}) :-
    ler_corpo(Request, Corpo),
    seed_do_corpo(Corpo, Seed),
    nova_partida(Seed, E),
    uuid(Id),
    with_mutex(partidas, guardar_nova(Id, E)),
    estado_json(Id, E, Estado).

rota(estado, Request, 200, _{estado: Estado}) :-
    http_parameters(Request, [partida_id(IdTexto, [optional(true)])]),
    id_valido(IdTexto, Id),
    with_mutex(partidas, buscar_partida(Id, E)),
    estado_json(Id, E, Estado).

rota(responder, Request, 200, Corpo) :-
    ler_corpo(Request, Dados),
    campo_inteiro(Dados, alternativa, 1, 4, N),
    acao_na_partida(Dados, responder(N), Corpo).
rota(pular, Request, 200, Corpo) :-
    ler_corpo(Request, Dados),
    acao_na_partida(Dados, pular, Corpo).
rota(cartas, Request, 200, Corpo) :-
    ler_corpo(Request, Dados),
    acao_na_partida(Dados, cartas(_), Corpo).
rota(parar, Request, 200, Corpo) :-
    ler_corpo(Request, Dados),
    acao_na_partida(Dados, parar, Corpo).

% --- trilha e benchmark ---------------------------------------------------------
rota(trilha, Request, 200, Trilha) :-
    http_parameters(Request, [ partida_id(IdTexto, [optional(true)]),
                               seed(SeedTexto, [optional(true)]) ]),
    origem_trilha(IdTexto, SeedTexto, Origem),
    inspecionar_trilha(Origem, Trilha).

% "fonte": "real" (benchmark.pl) ou "exemplo" (dados de exemplo,
% nao sao medicoes). A tela usa o campo para avisar por escrito.
rota(benchmark, _, 200, _{disponivel: true, fonte: Fonte, motivo: null,
                          limite_s: Limite, linhas: []}) :-
    benchmark_fonte(Fonte, Modulo), !,
    limite_benchmark(Modulo, Limite).
rota(benchmark, _, 200, _{disponivel: false, fonte: null, motivo: Motivo,
                          limite_s: null, linhas: []}) :-
    motivo_benchmark(Motivo).

% Um benchmark por vez (arquitetura secao 2.4.8): dois ao mesmo tempo
% falseariam os tempos. O segundo pedido recebe 409 na hora, sem esperar.
rota(benchmark_rodar, _, 200, Corpo) :-
    benchmark_fonte(Fonte, Modulo), !,
    (   mutex_trylock(benchmark)
    ->  call_cleanup(rodar_benchmark(Fonte, Modulo, Corpo),
                     mutex_unlock(benchmark))
    ;   throw(erro_api(benchmark_em_execucao, _{}))
    ).
rota(benchmark_rodar, _, _, _) :-
    throw(erro_api(benchmark_indisponivel, _{})).

rodar_benchmark(Fonte, Modulo, _{disponivel: true, fonte: Fonte, limite_s: Limite,
                                  referencia: Referencia, linhas: Linhas}) :-
    limite_benchmark(Modulo, Limite),
    once(Modulo:executar_benchmark(Termos)),
    maplist(linha_benchmark, Termos, Linhas),
    referencia_benchmark(Modulo, Referencia).

% ------------------------------------------------------------------------------
% 3. TABELA DE PARTIDAS (memoria, mutex `partidas`, limite de 50)
% ------------------------------------------------------------------------------

% Uma acao = ler estado -> conferir rodada -> aplicar_acao/4 -> gravar.
acao_na_partida(Dados, Acao, _{estado: Estado, resultado: Resultado}) :-
    campo_id(Dados, Id),
    campo_inteiro(Dados, rodada, 1, 10, Rodada),
    with_mutex(partidas, passo_da_partida(Id, Rodada, Acao, E, Res)),
    estado_json(Id, E, Estado),
    resultado_publico(Res, Resultado).

passo_da_partida(Id, Rodada, Acao, E, Res) :-
    buscar_partida(Id, E0),
    conferir_rodada(E0, Rodada),
    aplicar_acao(Acao, E0, E, Res),
    gravar_partida(Id, E).

guardar_nova(Id, E) :-
    gravar_partida(Id, E),
    limitar_partidas.

gravar_partida(Id, E) :-
    get_time(Agora),
    retractall(partida_salva(Id, _, _)),
    assertz(partida_salva(Id, E, Agora)).

buscar_partida(Id, E) :-
    partida_salva(Id, E, _), !,
    gravar_partida(Id, E).
buscar_partida(Id, _) :-
    throw(erro_api(partida_inexistente, _{partida_id: Id})).

% Acima do limite, sai a partida usada ha mais tempo.
limitar_partidas :-
    limite_partidas(Max),
    aggregate_all(count, partida_salva(_, _, _), N),
    N > Max, !,
    aggregate_all(min(Uso, Id), partida_salva(Id, _, Uso), min(_, Antiga)),
    retractall(partida_salva(Antiga, _, _)),
    limitar_partidas.
limitar_partidas.

% ------------------------------------------------------------------------------
% 4. ENTRADA: corpo JSON e campos
% ------------------------------------------------------------------------------

% Corpo vazio vale {}. Texto que nao e JSON -> json_invalido.
ler_corpo(Request, Dict) :-
    catch(http_read_data(Request, Texto, [to(string), input_encoding(utf8)]),
          _, throw(erro_api(json_invalido, _{}))),
    texto_para_dict(Texto, Dict).

texto_para_dict(Texto, _{}) :-
    split_string(Texto, "", " \t\r\n", [""]), !.
texto_para_dict(Texto, Dict) :-
    catch(atom_json_dict(Texto, Dict0, []), _,
          throw(erro_api(json_invalido, _{}))),
    (   is_dict(Dict0)
    ->  Dict = Dict0
    ;   throw(erro_api(json_invalido, _{}))
    ).

seed_do_corpo(Corpo, Seed) :-
    get_dict(seed, Corpo, Seed), !,
    (   integer(Seed)
    ->  true
    ;   throw(erro_api(campo_invalido, _{campo: seed}))
    ).
seed_do_corpo(_, Seed) :-
    seed_aleatoria(Seed).

% Seed pelo relogio: o solver troca a semente aleatoria da thread.
seed_aleatoria(Seed) :-
    get_time(T),
    Seed is integer(T * 1000) mod 1000000 + 1.

campo_id(Dados, Id) :-
    (   get_dict(partida_id, Dados, Valor)
    ->  true
    ;   Valor = _
    ),
    id_valido(Valor, Id).

id_valido(Valor, Id) :-
    (   string(Valor) ; atom(Valor) ),
    Valor \== '', Valor \== "", !,
    atom_string(Id, Valor).
id_valido(_, _) :-
    throw(erro_api(campo_invalido, _{campo: partida_id})).

campo_inteiro(Dados, Campo, Min, Max, Valor) :-
    get_dict(Campo, Dados, Valor),
    integer(Valor),
    between(Min, Max, Valor), !.
campo_inteiro(_, Campo, _, _, _) :-
    throw(erro_api(campo_invalido, _{campo: Campo})).

origem_trilha(IdTexto, _, partida(E)) :-
    nonvar(IdTexto), !,
    id_valido(IdTexto, Id),
    with_mutex(partidas, buscar_partida(Id, E)).
origem_trilha(_, SeedTexto, seed(Seed)) :-
    nonvar(SeedTexto), !,
    (   atom_number(SeedTexto, Seed),
        integer(Seed)
    ->  true
    ;   throw(erro_api(campo_invalido, _{campo: seed}))
    ),
    with_mutex(partidas, seed_livre(Seed)).
origem_trilha(_, _, seed(Seed)) :-
    seed_aleatoria(Seed).

% Bloqueado: a mesma seed gera a mesma trilha, entao ?seed= de uma partida
% em andamento revelaria as proximas perguntas (mesma regra do ?partida_id=).
seed_livre(Seed) :-
    partida_salva(_, estado(Seed, _, _, _, _, _, _, _, em_andamento), _), !,
    throw(erro_api(partida_em_andamento, _{seed: Seed})).
seed_livre(_).

% ------------------------------------------------------------------------------
% 5. SAIDA: estado, banco, benchmark
% ------------------------------------------------------------------------------
estado_json(Id, E, Estado) :-
    estado_publico(E, Estado0),
    atom_string(Id, IdTexto),
    put_dict(partida_id, Estado0, IdTexto, Estado).

banco_json(_{cadastradas: Cad, esperadas: Esp, modo: Modo, parcial: Parcial}) :-
    situacao_banco(Cad, Esp, Modo),
    booleano(Cad < Esp, Parcial).

limite_benchmark(Modulo, Limite) :-
    current_predicate(Modulo:benchmark_limite_s/1),
    once(Modulo:benchmark_limite_s(Limite)), !.
limite_benchmark(_, null).

fonte_benchmark(Fonte) :-
    benchmark_fonte(Fonte, _), !.
fonte_benchmark(null).

% linha/6 da secao 2.4.5. espaco_busca = 24^F, os candidatos que o
% Generate-and-Test precisa gerar (cabe no inteiro seguro do JavaScript).
linha_benchmark(linha(Cenario, Metodo, RodadasLivres, Inferencias, TempoMs, Resultado),
                _{cenario: Cenario, metodo: Metodo, rodadas_livres: RodadasLivres,
                  espaco_busca: Espaco, inferencias: Inferencias,
                  tempo_ms: TempoMs, resultado: Resultado}) :-
    Espaco is 24 ^ RodadasLivres.

% Trilha de referencia (seed fixa 1) que fixou as primeiras rodadas.
referencia_benchmark(Modulo, _{seed: 1, trilha: Trilha}) :-
    current_predicate(Modulo:trilha_referencia/1),
    once(Modulo:trilha_referencia(Trilha)), !.
referencia_benchmark(_, _{seed: 1, trilha: null}).

booleano(Objetivo, true) :- call(Objetivo), !.
booleano(_, false).

% ------------------------------------------------------------------------------
% 6. ERROS: {"erro": {"codigo", "mensagem", ...detalhes}} (secao 2.5)
% ------------------------------------------------------------------------------
erro_para_resposta(milhao_erro(Codigo, Detalhes), Status, Corpo) :- !,
    corpo_erro(Codigo, Detalhes, Status, Corpo).
erro_para_resposta(erro_api(Codigo, Detalhes), Status, Corpo) :- !,
    corpo_erro(Codigo, Detalhes, Status, Corpo).
% benchmark.pl: gerar_partida(1, _) falhou, nao ha trilha de referencia.
erro_para_resposta(benchmark_erro(sem_referencia), Status, Corpo) :- !,
    corpo_erro(solver_sem_solucao, _{}, Status, Corpo).
erro_para_resposta(Erro, 500, Corpo) :-
    print_message(error, Erro),
    corpo_erro(erro_interno, _{}, _, Corpo).

corpo_erro(Codigo, Detalhes, Status, _{erro: Erro}) :-
    status_erro(Codigo, Status),
    mensagem_erro(Codigo, Detalhes, Mensagem),
    dict_pairs(Detalhes, _, Pares0),
    include(par_json, Pares0, Pares),
    dict_pairs(Base, erro, Pares),
    put_dict(_{codigo: Codigo, mensagem: Mensagem}, Base, Erro).

par_json(_-V) :- number(V), !.
par_json(_-V) :- atom(V), !.
par_json(_-V) :- string(V).

status_erro(json_invalido,              400).
status_erro(campo_invalido,             400).
status_erro(partida_inexistente,        404).
status_erro(arquivo_inexistente,        404).
status_erro(rodada_fora_de_ordem,       409).
status_erro(partida_encerrada,          409).
status_erro(pulo_proibido_rodada_10,    409).
status_erro(sem_pulos,                  409).
status_erro(pulo_recusado_nesta_rodada, 409).
status_erro(cartas_ja_usadas,           409).
status_erro(alternativa_eliminada,      409).
status_erro(pergunta_nao_cadastrada,    409).
status_erro(partida_em_andamento,       409).
status_erro(benchmark_em_execucao,      409).
status_erro(solver_sem_solucao,         503).
status_erro(solver_tempo_esgotado,      503).
status_erro(benchmark_indisponivel,     503).
status_erro(erro_interno,               500).

mensagem_erro(rodada_fora_de_ordem, D, Msg) :-
    get_dict(rodada_recebida, D, Recebida),
    get_dict(rodada_atual, D, Atual), !,
    format(string(Msg), "Esta ação é da rodada ~w, mas a partida está na rodada ~w.",
           [Recebida, Atual]).
mensagem_erro(campo_invalido, D, Msg) :-
    get_dict(campo, D, Campo), !,
    format(string(Msg), "Campo inválido ou ausente: ~w.", [Campo]).
mensagem_erro(Codigo, _, Msg) :-
    texto_erro(Codigo, Msg).

texto_erro(json_invalido,              "O corpo da requisição não é um JSON válido.").
texto_erro(campo_invalido,             "Campo inválido ou ausente.").
texto_erro(partida_inexistente,        "Partida não encontrada. Jogar de novo?").
texto_erro(arquivo_inexistente,        "Arquivo não encontrado.").
texto_erro(rodada_fora_de_ordem,       "Esta ação não é da rodada atual.").
texto_erro(partida_encerrada,          "A partida já terminou.").
texto_erro(pulo_proibido_rodada_10,    "Não é possível pular a pergunta do milhão.").
texto_erro(sem_pulos,                  "Você não tem mais pulos.").
texto_erro(pulo_recusado_nesta_rodada, "Sem substituta válida nesta rodada.").
texto_erro(cartas_ja_usadas,           "As Cartas já foram usadas nesta partida.").
texto_erro(alternativa_eliminada,      "Essa alternativa foi eliminada pelas Cartas.").
texto_erro(pergunta_nao_cadastrada,    "Esta pergunta ainda não está no banco.").
texto_erro(partida_em_andamento,       "A trilha só aparece depois que a partida termina.").
texto_erro(solver_sem_solucao,         "O solver não encontrou uma partida válida.").
texto_erro(solver_tempo_esgotado,      "O solver passou do limite de tempo.").
texto_erro(benchmark_indisponivel,     "Benchmark ainda não conectado ao servidor").
texto_erro(benchmark_em_execucao,      "Já existe um benchmark rodando. Espere ele terminar.").
texto_erro(erro_interno,               "Erro interno do servidor. Detalhe no terminal.").
