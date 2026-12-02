% ==============================================================================
% motor_jogo.pl - Motor do Jogo do Milhao (Papel B)
% Integrante B (Alane) - Grupo 6: Alane, Kalebe e Laura
% ==============================================================================
% Regras do jogo, sem nenhum codigo HTTP (docs/arquitetura.md, secoes 4 e 5).
%
% Estado da partida (acumulador do loop recursivo):
%   estado(Seed, Rodada, Trilha, PulosRestantes, Cartas, PuloRecusado,
%          Pulos, Respostas, Status)
%     Cartas       = nao_usadas | usadas(Rodada, K, Eliminadas)
%     PuloRecusado = nao | sim            (sim so na rodada da recusa)
%     Pulos        = [pulo(Rodada, IdAntigo, IdNovo) | recusa(Rodada, Id)]
%     Respostas    = [resposta(Rodada, Id, Escolhida, Correta)]
%     Status       = em_andamento | ganhou | errou | parou
%
% Acoes: responder(N), pular, cartas(K), parar.
% Erros: throw(milhao_erro(Codigo, Detalhes)), Detalhes e um dict.
% ==============================================================================

:- module(motor_jogo, [
    nova_partida/2,
    aplicar_acao/4,
    jogar/3,
    conferir_rodada/2,
    estado_publico/2,
    resultado_publico/2,
    premios_rodada/4,
    premio_final/2,
    inspecionar_trilha/2,
    situacao_banco/3
]).

:- encoding(utf8).

:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module(library(aggregate)).
:- use_module(library(random)).
:- use_module(library(time)).
:- use_module(csp_solver).
:- use_module(banco_perguntas).

% Limite de tempo (segundos) para cada chamada ao solver.
limite_solver_s(5).

% ------------------------------------------------------------------------------
% 1. ESCADA DE PREMIOS (PLANEJAMENTO.md, secao 6)
% premios_rodada(Rodada, Acertar, Parar, Errar)
% ------------------------------------------------------------------------------
premios_rodada(1,     1000,      0,      0).
premios_rodada(2,     2000,   1000,    500).
premios_rodada(3,     5000,   2000,   1000).
premios_rodada(4,    10000,   5000,   2500).
premios_rodada(5,    25000,  10000,   5000).
premios_rodada(6,    50000,  25000,  12500).
premios_rodada(7,   100000,  50000,  25000).
premios_rodada(8,   250000, 100000,  50000).
premios_rodada(9,   500000, 250000, 125000).
premios_rodada(10, 1000000, 500000,      0).

% nivel_rodada(Rodada, Nivel): R2 do planejamento (3 F, 3 M, 3 D, 1 Milhao).
nivel_rodada(R, 1) :- R =< 3, !.
nivel_rodada(R, 2) :- R =< 6, !.
nivel_rodada(R, 3) :- R =< 9, !.
nivel_rodada(_, 4).

nivel_nome(1, "Fácil").
nivel_nome(2, "Médio").
nivel_nome(3, "Difícil").
nivel_nome(4, "Milhão").

total_rodadas(10).
total_pulos(3).
perguntas_esperadas(24).

% ------------------------------------------------------------------------------
% 2. NOVA PARTIDA E SITUACAO DO BANCO
% ------------------------------------------------------------------------------

% nova_partida(+Seed, -Estado): rodada 1, 3 pulos, Cartas nao usadas.
nova_partida(Seed, _) :-
    \+ integer(Seed), !,
    throw(milhao_erro(campo_invalido, _{campo: seed})).
nova_partida(Seed, estado(Seed, 1, Trilha, Pulos, nao_usadas, nao, [], [], em_andamento)) :-
    total_pulos(Pulos),
    (   chamar_solver(gerar_partida(Seed, Trilha))
    ->  true
    ;   throw(milhao_erro(solver_sem_solucao, _{seed: Seed}))
    ).

% situacao_banco(-Cadastradas, -Esperadas, -Modo)
% Modo = teste quando algum enunciado comeca com [TESTE]; senao real.
situacao_banco(Cadastradas, Esperadas, Modo) :-
    ids_cadastrados(IDs),
    length(IDs, Cadastradas),
    perguntas_esperadas(Esperadas),
    (   pergunta(_, _, _, Enunciado, _, _),
        sub_atom(Enunciado, 0, _, _, '[TESTE]')
    ->  Modo = teste
    ;   Modo = real
    ).

ids_cadastrados(IDs) :-
    findall(ID, pergunta(ID, _, _, _, _, _), Todos),
    sort(Todos, IDs).

% dados_pergunta(+ID, -Tema, -Enunciado, -Alternativas, -Correta)
dados_pergunta(ID, Tema, Enunciado, Alternativas, Correta) :-
    once(pergunta(ID, _, Tema, Enunciado, Alternativas, Correta)).

cadastrada(ID) :-
    dados_pergunta(ID, _, _, _, _).

% Chamada ao solver: 1 solucao (once/1) e limite de tempo.
chamar_solver(Objetivo) :-
    limite_solver_s(Limite),
    catch(call_with_time_limit(Limite, once(Objetivo)),
          time_limit_exceeded,
          throw(milhao_erro(solver_tempo_esgotado, _{limite_s: Limite}))).

% ------------------------------------------------------------------------------
% 3. LOOP E PASSO DO JOGO
% ------------------------------------------------------------------------------

% jogar(+E0, +Acoes, -EFinal): loop recursivo com o estado como acumulador.
jogar(E, _, E) :-
    estado_encerrado(E), !.
jogar(E, [], E).
jogar(E0, [A|As], E) :-
    aplicar_acao(A, E0, E1, _),
    jogar(E1, As, E).

estado_encerrado(estado(_, _, _, _, _, _, _, _, Status)) :-
    Status \== em_andamento.

% conferir_rodada(+Estado, +Rodada): barra clique duplo e aba antiga.
conferir_rodada(estado(_, Rodada, _, _, _, _, _, _, _), Rodada) :- !.
conferir_rodada(estado(_, Atual, _, _, _, _, _, _, _), Recebida) :-
    throw(milhao_erro(rodada_fora_de_ordem,
                      _{rodada_atual: Atual, rodada_recebida: Recebida})).

% aplicar_acao(+Acao, +E0, -E, -Resultado)
aplicar_acao(_, E0, _, _) :-
    estado_encerrado(E0), !,
    E0 = estado(_, _, _, _, _, _, _, _, Status),
    throw(milhao_erro(partida_encerrada, _{status: Status})).
aplicar_acao(responder(N), E0, E, Resultado) :- !,
    responder(N, E0, E, Resultado).
aplicar_acao(parar, E0, E, Resultado) :- !,
    parar(E0, E, Resultado).
aplicar_acao(pular, E0, E, Resultado) :- !,
    pular(E0, E, Resultado).
aplicar_acao(cartas(K), E0, E, Resultado) :- !,
    usar_cartas(K, E0, E, Resultado).
aplicar_acao(Acao, _, _, _) :-
    throw(milhao_erro(campo_invalido, _{campo: acao, valor: Acao})).

% --- responder ----------------------------------------------------------------
responder(N, _, _, _) :-
    \+ alternativa_valida(N), !,
    throw(milhao_erro(campo_invalido, _{campo: alternativa, valor: N})).
responder(N, E0, E, Resultado) :-
    E0 = estado(Seed, R, Trilha, Pulos, Cartas, _, Hist, Resp0, _),
    pergunta_atual(E0, ID),
    (   dados_pergunta(ID, _, _, Alternativas, Correta)
    ->  true
    ;   throw(milhao_erro(pergunta_nao_cadastrada, _{id: ID}))
    ),
    eliminadas_atuais(E0, Eliminadas),
    (   memberchk(N, Eliminadas)
    ->  throw(milhao_erro(alternativa_eliminada, _{alternativa: N}))
    ;   true
    ),
    append(Resp0, [resposta(R, ID, N, Correta)], Resp),
    nth1(Correta, Alternativas, CorretaTexto),
    premios_rodada(R, Acertar, _, Errar),
    (   N =:= Correta
    ->  proxima_rodada(R, R1, Status),
        Resultado = acerto(R, N, Correta, CorretaTexto, Acertar),
        E = estado(Seed, R1, Trilha, Pulos, Cartas, nao, Hist, Resp, Status)
    ;   Resultado = erro(R, N, Correta, CorretaTexto, Errar),
        E = estado(Seed, R, Trilha, Pulos, Cartas, nao, Hist, Resp, errou)
    ).

alternativa_valida(N) :-
    integer(N),
    between(1, 4, N).

proxima_rodada(10, 10, ganhou) :- !.
proxima_rodada(R, R1, em_andamento) :-
    R1 is R + 1.

% --- parar --------------------------------------------------------------------
parar(estado(Seed, R, Trilha, Pulos, Cartas, Rec, Hist, Resp, _),
      estado(Seed, R, Trilha, Pulos, Cartas, Rec, Hist, Resp, parou),
      parou(R, Parar)) :-
    premios_rodada(R, _, Parar, _).

% --- pular --------------------------------------------------------------------
pular(estado(_, 10, _, _, _, _, _, _, _), _, _) :- !,
    throw(milhao_erro(pulo_proibido_rodada_10, _{rodada: 10})).
pular(estado(_, R, _, 0, _, _, _, _, _), _, _) :- !,
    throw(milhao_erro(sem_pulos, _{rodada: R})).
pular(estado(_, R, _, _, _, sim, _, _, _), _, _) :- !,
    throw(milhao_erro(pulo_recusado_nesta_rodada, _{rodada: R})).
pular(E0, E, Resultado) :-
    E0 = estado(Seed, R, Trilha, Pulos, Cartas, _, Hist, Resp, Status),
    nth1(R, Trilha, IdAntigo),
    nivel_rodada(R, Nivel),
    ids_bloqueados(Trilha, Hist, Bloqueados),
    carregar_metadados_perguntas(_, Temas),
    vizinhos_tema(R, Trilha, Temas, TemaAnt, TemaProx),
    contagens_sem_rodada(R, Trilha, Temas, Contagens),
    (   chamar_solver(substituir_pergunta(Nivel, Bloqueados, TemaAnt, TemaProx,
                                          Contagens, IdNovo))
    ->  Pulos1 is Pulos - 1,
        trocar_nth1(R, Trilha, IdNovo, Trilha1),
        append(Hist, [pulo(R, IdAntigo, IdNovo)], Hist1),
        cartas_apos_pulo(R, Cartas, Cartas1),
        Resultado = pulo_aceito(R, IdAntigo, IdNovo, Pulos1),
        E = estado(Seed, R, Trilha1, Pulos1, Cartas1, nao, Hist1, Resp, Status)
    ;   append(Hist, [recusa(R, IdAntigo)], Hist1),
        Resultado = pulo_recusado(R, sem_substituta, Pulos),
        E = estado(Seed, R, Trilha, Pulos, Cartas, sim, Hist1, Resp, Status)
    ).

% Bloqueados = trilha + IDs ja pulados + IDs sem fato pergunta/6.
ids_bloqueados(Trilha, Hist, Bloqueados) :-
    findall(Id, member(pulo(_, Id, _), Hist), Pulados),
    perguntas_esperadas(Max),
    numlist(1, Max, Todos),
    exclude(cadastrada, Todos, SemFato),
    append([Trilha, Pulados, SemFato], Lista),
    sort(Lista, Bloqueados).

% Tema da rodada anterior e da proxima (0 quando nao existe).
vizinhos_tema(R, Trilha, Temas, TemaAnt, TemaProx) :-
    RAnt is R - 1,
    RProx is R + 1,
    tema_na_rodada(RAnt, Trilha, Temas, TemaAnt),
    tema_na_rodada(RProx, Trilha, Temas, TemaProx).

tema_na_rodada(R, Trilha, Temas, Tema) :-
    nth1(R, Trilha, ID), !,
    nth1(ID, Temas, Tema).
tema_na_rodada(_, _, _, 0).

% Contagem [C1,C2,C3,C4] dos temas da trilha sem a pergunta que sai.
contagens_sem_rodada(R, Trilha, Temas, Contagens) :-
    nth1(R, Trilha, _, Resto),
    contagens_temas(Resto, Temas, Contagens).

contagens_temas(IDs, Temas, Contagens) :-
    maplist(tema_do_id(Temas), IDs, TemasTrilha),
    findall(C, (between(1, 4, T), contar(T, TemasTrilha, C)), Contagens).

tema_do_id(Temas, ID, Tema) :-
    nth1(ID, Temas, Tema).

contar(X, Lista, N) :-
    include(==(X), Lista, Iguais),
    length(Iguais, N).

trocar_nth1(I, Lista, Novo, NovaLista) :-
    nth1(I, Lista, _, Resto),
    nth1(I, NovaLista, Novo, Resto).

% Cartas usadas nesta rodada valiam para a pergunta que saiu:
% a substituta comeca sem alternativas eliminadas (o uso continua gasto).
cartas_apos_pulo(R, usadas(R, K, _), usadas(R, K, [])) :- !.
cartas_apos_pulo(_, Cartas, Cartas).

% --- cartas -------------------------------------------------------------------
usar_cartas(_, estado(_, _, _, _, usadas(_, _, _), _, _, _, _), _, _) :- !,
    throw(milhao_erro(cartas_ja_usadas, _{})).
usar_cartas(K, _, _, _) :-
    nonvar(K),
    \+ ( integer(K), between(1, 3, K) ), !,
    throw(milhao_erro(campo_invalido, _{campo: k, valor: K})).
usar_cartas(K, E0, E, cartas(R, K, Eliminadas)) :-
    E0 = estado(Seed, R, Trilha, Pulos, _, Rec, Hist, Resp, Status),
    pergunta_atual(E0, ID),
    (   dados_pergunta(ID, _, _, _, Correta)
    ->  true
    ;   throw(milhao_erro(pergunta_nao_cadastrada, _{id: ID}))
    ),
    (   var(K)
    ->  random_between(1, 3, K)
    ;   true
    ),
    (   chamar_solver(eliminar_cartas(Correta, K, Eliminadas0))
    ->  sort(Eliminadas0, Eliminadas)
    ;   throw(milhao_erro(solver_sem_solucao, _{acao: cartas}))
    ),
    E = estado(Seed, R, Trilha, Pulos, usadas(R, K, Eliminadas), Rec, Hist, Resp, Status).

% --- consultas internas ---------------------------------------------------------
pergunta_atual(estado(_, R, Trilha, _, _, _, _, _, _), ID) :-
    nth1(R, Trilha, ID).

% Alternativas eliminadas valem so na rodada em que as Cartas foram usadas.
eliminadas_atuais(estado(_, R, _, _, usadas(R, _, Eliminadas), _, _, _, em_andamento),
                  Eliminadas) :- !.
eliminadas_atuais(_, []).

acertos(estado(_, _, _, _, _, _, _, Resp, _), N) :-
    aggregate_all(count, ( member(resposta(_, _, X, C), Resp), X =:= C ), N).

% premio_final(+Estado, -Valor): so para partida encerrada.
premio_final(estado(_, R, _, _, _, _, _, _, Status), Valor) :-
    valor_final(Status, R, Valor).

valor_final(ganhou, _, 1000000).
valor_final(errou, R, Valor) :-
    premios_rodada(R, _, _, Valor).
valor_final(parou, R, Valor) :-
    premios_rodada(R, _, Valor, _).

% ------------------------------------------------------------------------------
% 4. VISAO PUBLICA (contrato JSON da arquitetura, secoes 3.2 a 3.4)
% Nunca traz a chave `correta` enquanto a partida esta em andamento.
% ------------------------------------------------------------------------------
estado_publico(E, Dict) :-
    E = estado(Seed, R, _, _, _, _, _, _, Status),
    total_rodadas(Total),
    pergunta_atual(E, ID),
    nivel_rodada(R, Nivel),
    nivel_nome(Nivel, NivelNome),
    carregar_metadados_perguntas(_, Temas),
    pergunta_publica(E, ID, Temas, TemaID, Pergunta),
    tema_publico(TemaID, Tema),
    premios_rodada(R, Acertar, Parar, Errar),
    acertos(E, Acertos),
    pulos_publico(E, Pulos),
    cartas_publico(E, Cartas),
    findall(Linha, (between(1, Total, RE), linha_escada(E, RE, Linha)), Escada),
    banco_publico(Banco),
    fim_publico(E, Fim),
    Dict = _{ seed: Seed,
              status: Status,
              rodada: R,
              total_rodadas: Total,
              nivel: _{id: Nivel, nome: NivelNome},
              tema: Tema,
              pergunta: Pergunta,
              valores: _{acertar: Acertar, parar: Parar, errar: Errar},
              premio_atual: Parar,
              acertos: Acertos,
              pulos: Pulos,
              cartas: Cartas,
              escada: Escada,
              banco: Banco,
              fim: Fim }.

% Tema do cartao: do fato pergunta/6 se cadastrada; senao, dos metadados.
pergunta_publica(E, ID, _, TemaID,
                 _{id: ID, cadastrada: true, enunciado: Enunciado,
                   alternativas: Alternativas}) :-
    dados_pergunta(ID, TemaID, EnunciadoA, Textos, _), !,
    atom_string(EnunciadoA, Enunciado),
    eliminadas_atuais(E, Eliminadas),
    findall(_{indice: I, texto: Texto, eliminada: Elim},
            ( nth1(I, Textos, TextoA),
              atom_string(TextoA, Texto),
              booleano(memberchk(I, Eliminadas), Elim) ),
            Alternativas).
pergunta_publica(_, ID, Temas, TemaID,
                 _{id: ID, cadastrada: false, enunciado: null, alternativas: []}) :-
    nth1(ID, Temas, TemaID).

tema_publico(TemaID, _{id: TemaID, nome: Nome}) :-
    tema_nome(TemaID, NomeA), !,
    atom_string(NomeA, Nome).
tema_publico(TemaID, _{id: TemaID, nome: null}).

pulos_publico(E, _{restantes: Rest, total: Total, permitido: Permitido,
                  bloqueio: Bloqueio}) :-
    E = estado(_, _, _, Rest, _, _, _, _, _),
    total_pulos(Total),
    bloqueio_pulo(E, Bloqueio),
    booleano(Bloqueio == null, Permitido).

bloqueio_pulo(E, partida_encerrada) :- estado_encerrado(E), !.
bloqueio_pulo(estado(_, 10, _, _, _, _, _, _, _), rodada_10) :- !.
bloqueio_pulo(estado(_, _, _, 0, _, _, _, _, _), sem_pulos) :- !.
bloqueio_pulo(estado(_, _, _, _, _, sim, _, _, _), recusado_nesta_rodada) :- !.
bloqueio_pulo(_, null).

cartas_publico(E, _{usos_restantes: Usos, total: 1, permitido: Permitido,
                   bloqueio: Bloqueio, k: K, eliminadas: Eliminadas,
                   rodada_uso: RodadaUso}) :-
    E = estado(_, _, _, _, Cartas, _, _, _, _),
    dados_cartas(Cartas, Usos, K, RodadaUso),
    eliminadas_atuais(E, Eliminadas),
    bloqueio_cartas(E, Bloqueio),
    booleano(Bloqueio == null, Permitido).

dados_cartas(nao_usadas, 1, null, null).
dados_cartas(usadas(R, K, _), 0, K, R).

bloqueio_cartas(E, partida_encerrada) :- estado_encerrado(E), !.
bloqueio_cartas(estado(_, _, _, _, usadas(_, _, _), _, _, _, _), ja_usadas) :- !.
bloqueio_cartas(E, pergunta_nao_cadastrada) :-
    pergunta_atual(E, ID),
    \+ cadastrada(ID), !.
bloqueio_cartas(_, null).

linha_escada(E, R, _{rodada: R, nivel: Nivel, acertar: A, parar: P, errar: Er,
                     situacao: Situacao}) :-
    nivel_rodada(R, Nivel),
    premios_rodada(R, A, P, Er),
    situacao_rodada(E, R, Situacao).

situacao_rodada(estado(_, Atual, _, _, _, _, _, _, ganhou), R, concluida) :-
    R =< Atual, !.
situacao_rodada(estado(_, Atual, _, _, _, _, _, _, _), R, concluida) :-
    R < Atual, !.
situacao_rodada(estado(_, R, _, _, _, _, _, _, _), R, atual) :- !.
situacao_rodada(_, _, futura).

banco_publico(_{cadastradas: Cad, esperadas: Esp, modo: Modo, parcial: Parcial}) :-
    situacao_banco(Cad, Esp, Modo),
    booleano(Cad < Esp, Parcial).

fim_publico(E, null) :-
    \+ estado_encerrado(E), !.
fim_publico(E, _{tipo: Status, rodada: R, valor: Valor, acertos: Acertos,
                 pulos_usados: Usados,
                 cartas: _{usadas: CartasUsadas, eliminadas: NElim}}) :-
    E = estado(_, R, _, Rest, Cartas, _, _, _, Status),
    premio_final(E, Valor),
    acertos(E, Acertos),
    total_pulos(Total),
    Usados is Total - Rest,
    cartas_fim(Cartas, CartasUsadas, NElim).

cartas_fim(nao_usadas, false, 0).
cartas_fim(usadas(_, K, _), true, K).

% resultado_publico(+Resultado, -Dict): contrato da secao 3.3.
resultado_publico(acerto(R, N, C, Texto, Valor),
                  _{tipo: acerto, rodada: R, escolhida: N, correta: C,
                    correta_texto: TextoS, valor: Valor}) :-
    atom_string(Texto, TextoS).
resultado_publico(erro(R, N, C, Texto, Valor),
                  _{tipo: erro, rodada: R, escolhida: N, correta: C,
                    correta_texto: TextoS, valor: Valor}) :-
    atom_string(Texto, TextoS).
resultado_publico(pulo_aceito(R, Antigo, Novo, Rest),
                  _{tipo: pulo_aceito, rodada: R, id_anterior: Antigo,
                    id_novo: Novo, pulos_restantes: Rest}).
resultado_publico(pulo_recusado(R, Motivo, Rest),
                  _{tipo: pulo_recusado, rodada: R, motivo: Motivo,
                    pulos_restantes: Rest}).
resultado_publico(cartas(R, K, Eliminadas),
                  _{tipo: cartas, rodada: R, k: K, eliminadas: Eliminadas}).
resultado_publico(parou(R, Valor),
                  _{tipo: parou, rodada: R, valor: Valor}).

booleano(Objetivo, true) :- call(Objetivo), !.
booleano(_, false).

% ------------------------------------------------------------------------------
% 5. INSPECAO DA TRILHA (secao 3.5): prova visual de R1 a R4
% inspecionar_trilha(+Origem, -Dict), Origem = partida(Estado) | seed(S)
% ------------------------------------------------------------------------------
inspecionar_trilha(seed(S), Dict) :- !,
    nova_partida(S, E),
    montar_trilha(nova, E, Dict).
inspecionar_trilha(partida(E), _) :-
    \+ estado_encerrado(E), !,
    throw(milhao_erro(partida_em_andamento, _{})).
inspecionar_trilha(partida(E), Dict) :-
    montar_trilha(partida, E, Dict).

montar_trilha(Origem, E, _{origem: Origem, seed: Seed, linhas: Linhas,
                          verificacoes: Verificacoes}) :-
    E = estado(Seed, _, Trilha, _, _, _, Hist, _, _),
    carregar_metadados_perguntas(Niveis, Temas),
    findall(Linha,
            ( nth1(R, Trilha, ID),
              linha_trilha(R, ID, Trilha, Hist, Niveis, Temas, Linha) ),
            Linhas),
    verificacoes(Trilha, Niveis, Temas, Verificacoes).

linha_trilha(R, ID, Trilha, Hist, Niveis, Temas,
             _{rodada: R, id: ID, nivel: _{id: N, nome: NNome}, tema: Tema,
               cadastrada: Cad, tema_diferente_anterior: Dif, pulos: Pulos}) :-
    nth1(ID, Niveis, N),
    nivel_nome(N, NNome),
    nth1(ID, Temas, T),
    tema_publico(T, Tema),
    booleano(cadastrada(ID), Cad),
    tema_diferente_anterior(R, Trilha, Temas, T, Dif),
    findall(P, pulo_da_rodada(R, Hist, P), Pulos).

tema_diferente_anterior(1, _, _, _, null) :- !.
tema_diferente_anterior(R, Trilha, Temas, T, Dif) :-
    RAnt is R - 1,
    tema_na_rodada(RAnt, Trilha, Temas, TAnt),
    booleano(T =\= TAnt, Dif).

pulo_da_rodada(R, Hist, _{id_pulado: Id, resultado: aceito}) :-
    member(pulo(R, Id, _), Hist).
pulo_da_rodada(R, Hist, _{id_pulado: Id, resultado: recusado}) :-
    member(recusa(R, Id), Hist).

verificacoes(Trilha, Niveis, Temas,
             _{r1_ids_distintos: _{ok: OkR1, distintos: NDist},
               r2_escalada: _{ok: OkR2},
               r3_adjacentes: _{ok: OkR3},
               r4_contagem_temas: _{ok: OkR4, contagens: ContDict}}) :-
    sort(Trilha, Distintos),
    length(Distintos, NDist),
    length(Trilha, NTrilha),
    booleano(NDist =:= NTrilha, OkR1),
    maplist(tema_do_id(Niveis), Trilha, NiveisTrilha),
    findall(Nv, (nth1(R, Trilha, _), nivel_rodada(R, Nv)), NiveisEsperados),
    booleano(NiveisTrilha == NiveisEsperados, OkR2),
    maplist(tema_do_id(Temas), Trilha, TemasTrilha),
    booleano(sem_adjacentes_iguais(TemasTrilha), OkR3),
    contagens_temas(Trilha, Temas, [C1, C2, C3, C4]),
    booleano(forall(member(C, [C1, C2, C3, C4]), between(2, 3, C)), OkR4),
    ContDict = _{'1': C1, '2': C2, '3': C3, '4': C4}.

sem_adjacentes_iguais([]).
sem_adjacentes_iguais([_]).
sem_adjacentes_iguais([A, B | Resto]) :-
    A =\= B,
    sem_adjacentes_iguais([B | Resto]).
