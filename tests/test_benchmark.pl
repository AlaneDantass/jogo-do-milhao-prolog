% ==============================================================================
% tests/test_benchmark.pl - Testes plunit do benchmark (Generate-and-Test x CLP(FD))
% Casos B1 a B4 de docs/arquitetura.md, secao 2.4.10.
% B1-B3 rodam no banco de teste (24 fatos) e no banco real (projecao do
% planejamento enquanto houver menos de 24 perguntas). B4 leva ~30 s.
% Rodar na raiz do projeto:
%   swipl -g run_tests -t halt tests/test_benchmark.pl
% ==============================================================================

:- encoding(utf8).

:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module('../benchmark').
:- use_module(fixture_banco_teste).

:- dynamic arquivo_fixture/1.
:- module_property(fixture_banco_teste, file(F)),
   retractall(arquivo_fixture(_)),
   assertz(arquivo_fixture(F)).

usar_banco_teste :-
    arquivo_fixture(F),
    load_files(F, [if(not_loaded)]).

usar_banco_real :-
    arquivo_fixture(F),
    unload_file(F).

% Todas as solucoes de um metodo, sem repeticao e em ordem.
solucoes(Metodo, Cenario, Ref, Conjunto) :-
    findall(T, resolver(Metodo, Cenario, Ref, T), Lista),
    sort(Lista, Conjunto).

% --- B1-B3: valem para qualquer banco -----------------------------------------

b1_referencia :-
    trilha_referencia(T),
    length(T, 10),
    trilha_valida(partida_valida, T).

% B2: com F = 3 e F = 4, os dois metodos acham exatamente o mesmo conjunto de
% trilhas. F = 4 e o tamanho medido na tabela; nele as 4 regras fazem
% diferenca nos 2 bancos (no banco de teste, com F = 3, tirar a R1 nao muda
% o conjunto, achado do QA).
% Partida valida: conjunto nao vazio, e cada trilha passa nas regras R1-R4.
b2_mesmo_problema(partida_valida, F) :-
    trilha_referencia(Ref),
    Cenario = cenario(partida_valida, F),
    solucoes(clpfd, Cenario, Ref, SolCLP),
    solucoes(generate_and_test, Cenario, Ref, SolGT),
    SolCLP == SolGT,
    SolCLP = [_|_],
    memberchk(Ref, SolCLP),
    forall(member(T, SolCLP), trilha_valida(partida_valida, T)).
% Restricao impossivel: os dois conjuntos sao vazios.
b2_mesmo_problema(restricao_impossivel, F) :-
    trilha_referencia(Ref),
    Cenario = cenario(restricao_impossivel, F),
    solucoes(clpfd, Cenario, Ref, SolCLP),
    solucoes(generate_and_test, Cenario, Ref, SolGT),
    SolCLP == [],
    SolGT == [].

% B3: no impossivel, o modelo CLP(FD) falha ja na montagem, antes do labeling.
% No cenario valido, o mesmo modelo monta e deixa as F rodadas livres.
b3_falha_sem_busca :-
    trilha_referencia(Ref),
    \+ modelo_clpfd(cenario(restricao_impossivel, 10), Ref, _),
    \+ modelo_clpfd(cenario(restricao_impossivel, 4), Ref, _),
    modelo_clpfd(cenario(partida_valida, 4), Ref, T),
    term_variables(T, Livres),
    length(Livres, 4).

% ------------------------------------------------------------------------------
:- begin_tests(benchmark_banco_teste, [setup(usar_banco_teste)]).

test(b1_referencia) :-
    b1_referencia.

test(b2_mesmo_problema, forall(( member(Tipo, [partida_valida, restricao_impossivel]),
                                  member(F, [3, 4]) ))) :-
    b2_mesmo_problema(Tipo, F).

test(b3_falha_sem_busca) :-
    b3_falha_sem_busca.

test(trilha_valida_rejeita) :-
    trilha_referencia([A, B, C, D | Resto]),
    \+ trilha_valida(partida_valida, [D, B, C, A | Resto]),    % R2: Media na rodada 1
    \+ trilha_valida(partida_valida, [A, A, C, D | Resto]),    % R1: repetida
    \+ trilha_valida(restricao_impossivel, [A, B, C, D | Resto]),  % tema = 2 x 4 = 8
    \+ trilha_valida(partida_valida, [A, B]).                  % 10 rodadas

% B4: execucao completa, ~30 s.
test(b4_execucao_completa) :-
    executar_benchmark(Linhas),
    length(Linhas, 8),
    findall(C-M-F, member(linha(C, M, F, _, _, _), Linhas), Ordem),
    Ordem == [ partida_valida-clpfd-4,        partida_valida-generate_and_test-4,
               partida_valida-clpfd-10,       partida_valida-generate_and_test-10,
               restricao_impossivel-clpfd-4,  restricao_impossivel-generate_and_test-4,
               restricao_impossivel-clpfd-10, restricao_impossivel-generate_and_test-10 ],
    forall(member(linha(_, _, F, I, Ms, R), Linhas),
           ( integer(F), integer(I), I >= 0, float(Ms), Ms >= 0,
             memberchk(R, [solucao, falha_detectada, tempo_esgotado]) )),
    memberchk(linha(partida_valida, generate_and_test, 10, _, _, tempo_esgotado), Linhas),
    memberchk(linha(restricao_impossivel, generate_and_test, 10, _, _, tempo_esgotado), Linhas),
    \+ memberchk(linha(_, clpfd, _, _, _, tempo_esgotado), Linhas),
    memberchk(linha(partida_valida, clpfd, 4, _, _, solucao), Linhas),
    memberchk(linha(partida_valida, clpfd, 10, _, _, solucao), Linhas),
    memberchk(linha(restricao_impossivel, clpfd, 4, _, _, falha_detectada), Linhas),
    memberchk(linha(restricao_impossivel, clpfd, 10, _, _, falha_detectada), Linhas),
    benchmark_limite_s(Limite),
    forall(member(linha(_, _, _, _, Ms, tempo_esgotado), Linhas),
           Ms >= Limite * 1000).

:- end_tests(benchmark_banco_teste).

% ------------------------------------------------------------------------------
% Banco real (hoje 8 de 24: o solver usa a projecao do planejamento). O
% fixture volta no fim, para os outros testes do mesmo processo.
:- begin_tests(benchmark_banco_real, [setup(usar_banco_real), cleanup(usar_banco_teste)]).

test(b1_referencia) :-
    b1_referencia.

test(b2_mesmo_problema, forall(( member(Tipo, [partida_valida, restricao_impossivel]),
                                  member(F, [3, 4]) ))) :-
    b2_mesmo_problema(Tipo, F).

test(b3_falha_sem_busca) :-
    b3_falha_sem_busca.

:- end_tests(benchmark_banco_real).
