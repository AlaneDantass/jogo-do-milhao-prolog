% ==============================================================================
% benchmark.pl - Benchmark Generate-and-Test x CLP(FD) do Jogo do Milhao
% Grupo 6: Alane, Kalebe e Laura (benchmark assumido pela Alane em 04/12)
% ==============================================================================
% Especificacao: docs/arquitetura.md, secao 2.4 (revisao 3).
%
% Os dois metodos resolvem SEMPRE o mesmo problema: as regras R1 a R4 do
% PLANEJAMENTO.md (secao 5) sobre as 10 rodadas. Como o Generate-and-Test nao
% termina no jogo inteiro (24^10 candidatos), cada cenario fixa as 10 - F
% primeiras rodadas com a trilha de referencia (gerar_partida(1, Ref), do
% csp_solver.pl) e o metodo decide so as F ultimas.
%
% csp_solver.pl (Kalebe) so e CHAMADO aqui, nunca alterado. O modelo CLP(FD)
% abaixo e proprio do benchmark porque precisa de rodadas fixas e da
% restricao impossivel, que gerar_partida/2 nao aceita.
%
% Uso no terminal (na pasta do projeto):
%   swipl -g "[benchmark], executar_benchmark(L), maplist(writeln, L), halt."
% ==============================================================================

:- module(benchmark, [
    executar_benchmark/1,   % -Linhas
    benchmark_limite_s/1,   % -Segundos
    trilha_referencia/1,    % -Trilha
    cenarios_benchmark/1,   % -Cenarios
    resolver/4,             % +Metodo, +Cenario, +Referencia, -Trilha
    modelo_clpfd/3,         % +Cenario, +Referencia, -Trilha
    trilha_valida/2         % +Tipo, +Trilha
]).

:- use_module(library(clpfd)).
:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module(library(statistics)).
:- use_module(library(time)).
:- use_module(csp_solver, [gerar_partida/2, carregar_metadados_perguntas/2]).

% ------------------------------------------------------------------------------
% 1. PARAMETROS
% ------------------------------------------------------------------------------

% Limite de relogio por execucao, igual para os dois metodos (secao 2.4.1).
benchmark_limite_s(10).

% Seed fixa da trilha de referencia (secao 2.4.1).
seed_referencia(1).

% 4 cenarios x 2 metodos = 8 linhas, nesta ordem (secao 2.4.2).
cenarios_benchmark([ cenario(partida_valida, 4),
                     cenario(partida_valida, 10),
                     cenario(restricao_impossivel, 4),
                     cenario(restricao_impossivel, 10) ]).

metodos([clpfd, generate_and_test]).

% R2: escada de niveis das 10 rodadas (3 Faceis, 3 Medias, 3 Dificeis, Milhao).
escada_niveis([1, 1, 1, 2, 2, 2, 3, 3, 3, 4]).

% R4: quantas vezes cada um dos 4 temas pode aparecer.
% No cenario impossivel, cada tema aparece exatamente 2 vezes: 4 x 2 = 8,
% mas a partida tem 10 rodadas. Nao existe solucao em nenhum banco (2.4.3).
cota_temas(partida_valida,       2, 3).
cota_temas(restricao_impossivel, 2, 2).

% ------------------------------------------------------------------------------
% 2. INSTANCIA: 10 - F rodadas fixas da referencia, F rodadas livres
% ------------------------------------------------------------------------------

trilha_referencia(Trilha) :-
    seed_referencia(Seed),
    once(gerar_partida(Seed, Trilha)).

% instancia(+F, +Ref, -Trilha): as 10 - F primeiras posicoes vem de Ref; as F
% ultimas sao variaveis novas.
instancia(F, Ref, Trilha) :-
    integer(F),
    between(1, 10, F),
    length(Ref, 10),
    Fixas is 10 - F,
    length(Prefixo, Fixas),
    append(Prefixo, _, Ref),
    length(Livres, F),
    append(Prefixo, Livres, Trilha).

% ------------------------------------------------------------------------------
% 3. METODO CLP(FD): mesmas R1-R4 do csp_solver.pl, com rodadas fixas
% ------------------------------------------------------------------------------

% modelo_clpfd(+cenario(Tipo, F), +Ref, -Trilha): posta todas as restricoes e
% devolve a trilha com as F ultimas posicoes ainda livres. Falha se a
% propagacao ja provar, sem busca, que nao ha solucao.
modelo_clpfd(cenario(Tipo, F), Ref, Trilha) :-
    cota_temas(Tipo, Min, Max),
    instancia(F, Ref, Trilha),
    carregar_metadados_perguntas(Niveis, Temas),
    Trilha ins 1..24,
    all_different(Trilha),                                   % R1
    escada_niveis(Escada),
    maplist(canalizar(Niveis), Trilha, Escada),              % R2
    length(TemasTrilha, 10),
    maplist(canalizar(Temas), Trilha, TemasTrilha),
    temas_vizinhos_diferentes(TemasTrilha),                  % R3
    Contagens = [C1, C2, C3, C4],
    Contagens ins Min..Max,
    global_cardinality(TemasTrilha, [1-C1, 2-C2, 3-C3, 4-C4]).  % R4

canalizar(Tabela, ID, Valor) :-
    element(ID, Tabela, Valor).

temas_vizinhos_diferentes([_]).
temas_vizinhos_diferentes([T1, T2 | Resto]) :-
    T1 #\= T2,
    temas_vizinhos_diferentes([T2 | Resto]).

% ------------------------------------------------------------------------------
% 4. OS DOIS METODOS
% ------------------------------------------------------------------------------

% resolver(+Metodo, +cenario(Tipo, F), +Ref, -Trilha): todas as solucoes no
% retrocesso; falha se nao houver. Sem limite de tempo aqui (fica na medicao).
resolver(clpfd, Cenario, Ref, Trilha) :-
    modelo_clpfd(Cenario, Ref, Trilha),
    term_variables(Trilha, Livres),
    labeling([ff], Livres).
resolver(generate_and_test, cenario(Tipo, F), Ref, Trilha) :-
    cota_temas(Tipo, _, _),
    instancia(F, Ref, Trilha),
    carregar_metadados_perguntas(Niveis, Temas),
    gerar(Trilha),                                  % gera as F livres...
    valida(Tipo, Niveis, Temas, Trilha).            % ...e so depois testa

% Generate: cada rodada livre recebe um ID de 1 a 24, da esquerda para a
% direita, sem olhar nenhuma regra.
gerar([]).
gerar([ID | Resto]) :-
    (   var(ID)
    ->  between(1, 24, ID)
    ;   true
    ),
    gerar(Resto).

% ------------------------------------------------------------------------------
% 5. VERIFICACAO EM PROLOG PURO (Test do Generate-and-Test e dos testes)
% ------------------------------------------------------------------------------

% trilha_valida(+Tipo, +Trilha): semidet. R1-R4 e, no impossivel, tema = 2.
trilha_valida(Tipo, Trilha) :-
    carregar_metadados_perguntas(Niveis, Temas),
    valida(Tipo, Niveis, Temas, Trilha).

% Mesma conferencia, com as tabelas ja carregadas: o Generate-and-Test chama
% esta para nao reler o banco a cada candidato.
valida(Tipo, Niveis, Temas, Trilha) :-
    cota_temas(Tipo, Min, Max),
    length(Trilha, 10),
    sem_repeticao(Trilha),                                   % R1
    escada_niveis(Escada),
    maplist(tem_nivel(Niveis), Trilha, Escada),              % R2
    maplist(tema_de(Temas), Trilha, TemasTrilha),
    vizinhos_diferentes(TemasTrilha),                        % R3
    forall(between(1, 4, Tema),                              % R4
           ( contar(Tema, TemasTrilha, N),
             N >= Min, N =< Max )),
    !.

sem_repeticao([]).
sem_repeticao([ID | Resto]) :-
    integer(ID),
    \+ memberchk(ID, Resto),
    sem_repeticao(Resto).

tem_nivel(Niveis, ID, Nivel) :-
    nth1(ID, Niveis, Nivel).

tema_de(Temas, ID, Tema) :-
    nth1(ID, Temas, Tema).

vizinhos_diferentes([_]).
vizinhos_diferentes([T1, T2 | Resto]) :-
    T1 \== T2,
    vizinhos_diferentes([T2 | Resto]).

contar(_, [], 0).
contar(X, [Y | Ys], N) :-
    contar(X, Ys, N0),
    (   X == Y
    ->  N is N0 + 1
    ;   N = N0
    ).

% ------------------------------------------------------------------------------
% 6. MEDICAO (secao 2.4.6)
% ------------------------------------------------------------------------------

% executar_benchmark(-Linhas): 8 termos
%   linha(Cenario, Metodo, RodadasLivres, Inferencias, TempoMs, Resultado)
% na ordem da secao 2.4.2 (CLP(FD) antes do Generate-and-Test em cada cenario).
executar_benchmark(Linhas) :-
    (   trilha_referencia(Ref)
    ->  true
    ;   throw(benchmark_erro(sem_referencia))
    ),
    aquecer(Ref),
    cenarios_benchmark(Cenarios),
    metodos(Metodos),
    findall(Linha,
            ( member(Cenario, Cenarios),
              member(Metodo, Metodos),
              medir(Metodo, Cenario, Ref, Linha) ),
            Linhas).

% A primeira chamada carrega bibliotecas sob demanda; o resultado e descartado.
aquecer(Ref) :-
    ignore(once(resolver(clpfd, cenario(partida_valida, 10), Ref, _))).

% Inferencias: medida principal (nao depende da maquina).
% Tempo: relogio (wall), porque a CPU do SWI no Windows anda em degraus de
% 15,625 ms. Com tempo_esgotado, os dois valores sao os de ate o corte.
medir(Metodo, cenario(Tipo, F), Ref,
      linha(Tipo, Metodo, F, Inferencias, TempoMs, Resultado)) :-
    benchmark_limite_s(Limite),
    call_time(call_with_time_limit(Limite,
                  once(resolver(Metodo, cenario(Tipo, F), Ref, _))),
              Medida, Saida),
    resultado(Saida, Resultado),
    get_dict(inferences, Medida, Inf0),
    get_dict(wall, Medida, Segundos),
    Inferencias is max(0, Inf0),
    TempoMs is round(Segundos * 10000) / 10.0.

resultado(true, solucao) :- !.
resultado(false, falha_detectada) :- !.
resultado(throw(time_limit_exceeded), tempo_esgotado) :- !.
resultado(exception(time_limit_exceeded), tempo_esgotado) :- !.
resultado(throw(Erro), _) :- !, throw(Erro).
resultado(exception(Erro), _) :- throw(Erro).
