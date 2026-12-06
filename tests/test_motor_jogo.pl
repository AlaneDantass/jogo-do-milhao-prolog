% ==============================================================================
% tests/test_motor_jogo.pl - Testes plunit do motor (Papel B)
% Casos M1 a M14 de docs/arquitetura.md, secao 8.1.
% Rodar na raiz do projeto:
%   swipl -g "[tests/test_motor_jogo], run_tests, halt." -t "halt(1)"
% ==============================================================================

:- encoding(utf8).

:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module('../motor_jogo').
:- use_module('../banco_perguntas').
:- use_module('../csp_solver').
:- use_module(fixture_banco_teste).

% Caminho do fixture, guardado para descarregar (M11) e recarregar depois.
:- dynamic arquivo_fixture/1.
:- module_property(fixture_banco_teste, file(F)),
   retractall(arquivo_fixture(_)),
   assertz(arquivo_fixture(F)).

% ------------------------------------------------------------------------------
% Auxiliares
% ------------------------------------------------------------------------------
usar_banco_teste :-
    arquivo_fixture(F),
    load_files(F, [if(not_loaded)]).

usar_banco_real :-
    arquivo_fixture(F),
    unload_file(F).

correta_atual(estado(_, R, Trilha, _, _, _, _, _, _), C) :-
    nth1(R, Trilha, ID),
    once(pergunta(ID, _, _, _, _, C)).

errada_atual(E, N) :-
    correta_atual(E, C),
    N is C mod 4 + 1.

% avancar_ate(+Rodada, +E0, -E): responde certo ate chegar a Rodada.
avancar_ate(R, E, E) :-
    E = estado(_, R, _, _, _, _, _, _, _), !.
avancar_ate(R, E0, E) :-
    correta_atual(E0, C),
    aplicar_acao(responder(C), E0, E1, _),
    avancar_ate(R, E1, E).

partida_na_rodada(Seed, R, E) :-
    nova_partida(Seed, E0),
    avancar_ate(R, E0, E).

% contem_chave(+Termo, +Chave): Chave aparece em algum dict, em qualquer nivel.
contem_chave(Dict, Chave) :-
    is_dict(Dict), !,
    (   get_dict(Chave, Dict, _)
    ->  true
    ;   get_dict(_, Dict, V),
        contem_chave(V, Chave)
    ).
contem_chave(Lista, Chave) :-
    is_list(Lista),
    member(V, Lista),
    contem_chave(V, Chave), !.

metadados(ID, Nivel, Tema) :-
    carregar_metadados_perguntas(Niveis, Temas),
    nth1(ID, Niveis, Nivel),
    nth1(ID, Temas, Tema).

tema_rodada(Trilha, R, Tema) :-
    nth1(R, Trilha, ID),
    metadados(ID, _, Tema).

% ------------------------------------------------------------------------------
% Lote 1.1 - estado, escada, nova partida (M1, M2)
% ------------------------------------------------------------------------------
:- begin_tests(m01_m02_estado_escada, [setup(usar_banco_teste)]).

test(m1_nova_partida) :-
    nova_partida(7, E),
    E = estado(7, 1, Trilha, 3, nao_usadas, nao, [], [], em_andamento),
    length(Trilha, 10).

test(m1_seed_invalida, throws(milhao_erro(campo_invalido, _))) :-
    nova_partida(abc, _).

test(m1_situacao_banco_teste) :-
    situacao_banco(24, 24, teste).

test(m2_escada) :-
    findall(R-A-P-E, premios_rodada(R, A, P, E), Linhas),
    Linhas == [ 1-1000-0-0,           2-2000-1000-500,
                3-5000-2000-1000,     4-10000-5000-2500,
                5-25000-10000-5000,   6-50000-25000-12500,
                7-100000-50000-25000, 8-250000-100000-50000,
                9-500000-250000-125000, 10-1000000-500000-0 ].

:- end_tests(m01_m02_estado_escada).

% ------------------------------------------------------------------------------
% Lote 1.2 - responder, parar, loop, rodada (M3, M4, M5, M12, M14)
% ------------------------------------------------------------------------------
:- begin_tests(m03_m14_responder_parar, [setup(usar_banco_teste)]).

test(m3_acerto_avanca) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    aplicar_acao(responder(C), E0, E1, Res),
    Res = acerto(1, C, C, _, 1000),
    E1 = estado(5, 2, _, 3, _, nao, _, [resposta(1, _, C, C)], em_andamento).

test(m3_acerto_rodada_10_ganha) :-
    partida_na_rodada(5, 10, E0),
    correta_atual(E0, C),
    aplicar_acao(responder(C), E0, E, Res),
    Res = acerto(10, C, C, _, 1000000),
    E = estado(_, 10, _, _, _, _, _, _, ganhou),
    premio_final(E, 1000000).

test(m4_erro_rodada_4) :-
    partida_na_rodada(5, 4, E0),
    errada_atual(E0, N),
    aplicar_acao(responder(N), E0, E, Res),
    Res = erro(4, N, _, _, 2500),
    E = estado(_, 4, _, _, _, _, _, _, errou),
    premio_final(E, 2500).

test(m4_erro_rodada_10_zero) :-
    partida_na_rodada(5, 10, E0),
    errada_atual(E0, N),
    aplicar_acao(responder(N), E0, E, erro(10, N, _, _, 0)),
    premio_final(E, 0).

test(m4_resposta_invalida, throws(milhao_erro(campo_invalido, _))) :-
    nova_partida(5, E0),
    aplicar_acao(responder(7), E0, _, _).

test(m5_parar_rodada_1_zero) :-
    nova_partida(5, E0),
    aplicar_acao(parar, E0, E, parou(1, 0)),
    E = estado(_, 1, _, _, _, _, _, _, parou),
    premio_final(E, 0).

test(m5_parar_rodada_6) :-
    partida_na_rodada(5, 6, E0),
    aplicar_acao(parar, E0, E, parou(6, 25000)),
    premio_final(E, 25000).

test(m12_jogar_lista) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    jogar(E0, [responder(C), pular, cartas(1), parar], E),
    E = estado(5, 2, _, _, usadas(2, 1, [_]), _, [Pulo], [resposta(1, _, C, C)], parou),
    functor(Pulo, Tipo, _),
    memberchk(Tipo, [pulo, recusa]),
    arg(1, Pulo, 2),
    premio_final(E, 1000).

test(m12_jogar_para_no_fim) :-
    nova_partida(5, E0),
    jogar(E0, [parar, responder(1), pular], E),
    E = estado(_, 1, _, 3, nao_usadas, _, [], [], parou).

test(m14_conferir_rodada_ok) :-
    nova_partida(5, E),
    conferir_rodada(E, 1).

test(m14_rodada_fora_de_ordem,
     throws(milhao_erro(rodada_fora_de_ordem, _{rodada_atual: 1, rodada_recebida: 2}))) :-
    nova_partida(5, E),
    conferir_rodada(E, 2).

test(m14_acao_apos_fim, forall(member(A, [responder(1), pular, cartas(1), parar]))) :-
    nova_partida(5, E0),
    aplicar_acao(parar, E0, E, _),
    catch(aplicar_acao(A, E, _, _), milhao_erro(Codigo, _), true),
    Codigo == partida_encerrada.

:- end_tests(m03_m14_responder_parar).

% ------------------------------------------------------------------------------
% Lote 1.3 - pular, cartas, visao publica, inspecao (M6-M10, M13)
% ------------------------------------------------------------------------------
:- begin_tests(m06_m13_pular_cartas_inspecao, [setup(usar_banco_teste)]).

% Pulo na rodada 4 (tem vizinho antes e depois), seeds 1..20.
pulo_aceito_na_rodada_4(Seed, E0, E, Res) :-
    partida_na_rodada(Seed, 4, E0),
    aplicar_acao(pular, E0, E, Res),
    Res = pulo_aceito(_, _, _, _).

test(m6_pulo_aceito) :-
    findall(S, ( between(1, 20, S), pulo_aceito_na_rodada_4(S, _, _, _) ), Seeds),
    Seeds \== [],
    forall(member(S, Seeds), pulo_respeita_r5(S)).

pulo_respeita_r5(S) :-
    pulo_aceito_na_rodada_4(S, E0, E, pulo_aceito(4, Antigo, Novo, 2)),
    E0 = estado(_, 4, Trilha0, 3, _, _, _, _, _),
    E  = estado(_, 4, Trilha1, 2, _, nao, [pulo(4, Antigo, Novo)], _, em_andamento),
    nth1(4, Trilha0, Antigo),
    nth1(4, Trilha1, Novo),
    \+ memberchk(Novo, Trilha0),
    metadados(Novo, 2, TemaNovo),
    tema_rodada(Trilha1, 3, TemaAnt),
    tema_rodada(Trilha1, 5, TemaProx),
    TemaNovo =\= TemaAnt,
    TemaNovo =\= TemaProx,
    findall(T, ( member(ID, Trilha1), metadados(ID, _, T), T =:= TemaNovo ), Iguais),
    length(Iguais, NIguais),
    NIguais =< 3,
    once(pergunta(Novo, _, _, _, _, _)).

% Estado montado sem substituta: rodada 2, ID 2 (Facil, tema 2).
% Livres de nivel 1: 9 (tema 4, ja 3x), 10 (tema 1 = anterior),
% 17 (tema 2, ja 4x) e 18 (tema 3 = proximo).
estado_sem_substituta(estado(99, 2, [1, 2, 3, 11, 13, 20, 7, 14, 23, 8], 3,
                             nao_usadas, nao, [], [], em_andamento)).

test(m7_pulo_recusado) :-
    estado_sem_substituta(E0),
    aplicar_acao(pular, E0, E1, Res),
    Res == pulo_recusado(2, sem_substituta, 3),
    E1 = estado(99, 2, Trilha, 3, nao_usadas, sim, [recusa(2, 2)], [], em_andamento),
    E0 = estado(_, _, Trilha, _, _, _, _, _, _),
    estado_publico(E1, D),
    D.pulos.permitido == false,
    D.pulos.bloqueio == recusado_nesta_rodada,
    D.pulos.restantes == 3,
    resultado_publico(Res, RD),
    RD.tipo == pulo_recusado,
    RD.pulos_restantes == 3.

test(m7_segundo_pulo_na_mesma_rodada,
     throws(milhao_erro(pulo_recusado_nesta_rodada, _))) :-
    estado_sem_substituta(E0),
    aplicar_acao(pular, E0, E1, _),
    aplicar_acao(pular, E1, _, _).

test(m7_proxima_rodada_libera_pulo) :-
    estado_sem_substituta(E0),
    aplicar_acao(pular, E0, E1, _),
    correta_atual(E1, C),
    aplicar_acao(responder(C), E1, E2, _),
    E2 = estado(_, 3, _, 3, _, nao, _, _, em_andamento),
    estado_publico(E2, D),
    D.pulos.permitido == true.

test(m8_pulo_rodada_10, throws(milhao_erro(pulo_proibido_rodada_10, _))) :-
    partida_na_rodada(5, 10, E),
    aplicar_acao(pular, E, _, _).

test(m8_rodada_10_bloqueios_publicos) :-
    partida_na_rodada(5, 10, E),
    estado_publico(E, D),
    D.pulos.permitido == false,
    D.pulos.bloqueio == rodada_10,
    D.cartas.permitido == true.

test(m8_sem_pulos, throws(milhao_erro(sem_pulos, _))) :-
    nova_partida(5, estado(S, R, T, _, C, P, H, Rs, St)),
    aplicar_acao(pular, estado(S, R, T, 0, C, P, H, Rs, St), _, _).

test(m9_cartas_eliminam_sem_a_correta) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    aplicar_acao(cartas(2), E0, E, Res),
    Res = cartas(1, 2, Elim),
    length(Elim, 2),
    \+ memberchk(C, Elim),
    E = estado(_, 1, _, _, usadas(1, 2, Elim), _, _, _, em_andamento),
    estado_publico(E, D),
    findall(I, ( member(A, D.pergunta.alternativas), A.eliminada == true, I = A.indice ), Marcadas),
    Marcadas == Elim,
    D.cartas.bloqueio == ja_usadas.

test(m9_k_sorteado_entre_1_e_3) :-
    nova_partida(5, E0),
    aplicar_acao(cartas(K), E0, _, cartas(1, K, Elim)),
    between(1, 3, K),
    length(Elim, K).

test(m9_cartas_ja_usadas, throws(milhao_erro(cartas_ja_usadas, _))) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    aplicar_acao(cartas(1), E0, E1, _),
    aplicar_acao(responder(C), E1, E2, _),
    aplicar_acao(cartas(1), E2, _, _).

test(m9_responder_eliminada, throws(milhao_erro(alternativa_eliminada, _))) :-
    nova_partida(5, E0),
    aplicar_acao(cartas(3), E0, E1, cartas(1, 3, [X|_])),
    aplicar_acao(responder(X), E1, _, _).

test(m9_cartas_na_rodada_10) :-
    partida_na_rodada(5, 10, E0),
    aplicar_acao(cartas(2), E0, _, cartas(10, 2, _)).

test(m9_eliminadas_somem_na_rodada_seguinte) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    aplicar_acao(cartas(2), E0, E1, _),
    aplicar_acao(responder(C), E1, E2, _),
    estado_publico(E2, D),
    D.cartas.eliminadas == [],
    D.cartas.rodada_uso == 1.

test(m10_sigilo) :-
    nova_partida(5, E0),
    aplicar_acao(cartas(2), E0, E1, _),
    correta_atual(E1, C),
    aplicar_acao(responder(C), E1, E2, _),
    aplicar_acao(pular, E2, E3, _),
    forall(member(E, [E0, E1, E2, E3]),
           ( estado_publico(E, D),
             D.status == em_andamento,
             \+ contem_chave(D, correta) )).

test(m10_resultado_responder_traz_correta) :-
    nova_partida(5, E0),
    correta_atual(E0, C),
    aplicar_acao(responder(C), E0, _, Res),
    resultado_publico(Res, D),
    D.correta == C,
    string(D.correta_texto).

test(m13_inspecao_seeds_1_a_20) :-
    forall(between(1, 20, S),
           ( inspecionar_trilha(seed(S), D),
             length(D.linhas, 10),
             D.origem == nova,
             D.verificacoes.r1_ids_distintos.ok == true,
             D.verificacoes.r2_escalada.ok == true,
             D.verificacoes.r3_adjacentes.ok == true,
             D.verificacoes.r4_contagem_temas.ok == true )).

test(m13_trilha_em_andamento, throws(milhao_erro(partida_em_andamento, _))) :-
    nova_partida(5, E),
    inspecionar_trilha(partida(E), _).

test(m13_trilha_partida_encerrada_mostra_pulos) :-
    estado_sem_substituta(E0),
    jogar(E0, [pular, parar], E),
    inspecionar_trilha(partida(E), D),
    D.origem == partida,
    nth1(2, D.linhas, L2),
    L2.pulos = [P],
    P.id_pulado == 2,
    P.resultado == recusado.

% Decisao do Lote 1: Cartas e depois Pulo na mesma rodada -> a substituta
% comeca sem eliminadas (os indices eram da pergunta que saiu); uso segue gasto.
test(m9_pulo_depois_das_cartas_limpa_eliminadas) :-
    findall(S-E,
            ( between(1, 20, S),
              partida_na_rodada(S, 4, E0),
              aplicar_acao(cartas(2), E0, E1, _),
              aplicar_acao(pular, E1, E, pulo_aceito(_, _, _, _)) ),
            Casos),
    Casos \== [],
    forall(member(_-E, Casos),
           ( E = estado(_, 4, _, 2, usadas(4, 2, []), _, _, _, em_andamento),
             estado_publico(E, D),
             D.cartas.eliminadas == [],
             D.cartas.permitido == false,
             forall(member(A, D.pergunta.alternativas), A.eliminada == false) )).

:- end_tests(m06_m13_pular_cartas_inspecao).

% ------------------------------------------------------------------------------
% M11 - banco parcial (sem fixture): roda por ultimo e recarrega o fixture.
% ------------------------------------------------------------------------------
:- begin_tests(m11_banco_parcial,
               [setup(usar_banco_real), cleanup(usar_banco_teste)]).

% Primeira rodada (1..9) da seed 1 cuja pergunta nao tem fato pergunta/6.
estado_nao_cadastrada(estado(1, R, Trilha, 3, nao_usadas, nao, [], [], em_andamento)) :-
    nova_partida(1, estado(_, _, Trilha, _, _, _, _, _, _)),
    nth1(R, Trilha, ID),
    R < 10,
    \+ pergunta(ID, _, _, _, _, _), !.

test(m11_situacao_banco_real) :-
    situacao_banco(8, 24, real).

test(m11_pergunta_nao_cadastrada_publica) :-
    estado_nao_cadastrada(E),
    estado_publico(E, D),
    D.pergunta.cadastrada == false,
    D.pergunta.enunciado == null,
    D.pergunta.alternativas == [],
    D.cartas.bloqueio == pergunta_nao_cadastrada,
    D.banco.parcial == true,
    D.banco.modo == real.

test(m11_responder_nao_cadastrada, throws(milhao_erro(pergunta_nao_cadastrada, _))) :-
    estado_nao_cadastrada(E),
    aplicar_acao(responder(1), E, _, _).

test(m11_cartas_nao_cadastrada, throws(milhao_erro(pergunta_nao_cadastrada, _))) :-
    estado_nao_cadastrada(E),
    aplicar_acao(cartas(1), E, _, _).

test(m11_parar_nao_cadastrada) :-
    estado_nao_cadastrada(E),
    aplicar_acao(parar, E, _, parou(_, _)).

test(m11_pulo_nunca_devolve_sem_fato) :-
    findall(Novo,
            ( between(1, 20, S),
              nova_partida(S, estado(_, _, T, _, _, _, _, _, _)),
              between(1, 9, R),
              aplicar_acao(pular,
                           estado(S, R, T, 3, nao_usadas, nao, [], [], em_andamento),
                           _, pulo_aceito(_, _, Novo, _)) ),
            Novos),
    forall(member(N, Novos), once(pergunta(N, _, _, _, _, _))).

:- end_tests(m11_banco_parcial).
