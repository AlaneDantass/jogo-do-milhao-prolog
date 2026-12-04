% ==============================================================================
% tests/test_rotas.pl - Testes plunit das rotas HTTP (Papel B)
% Casos R1 a R10 de docs/arquitetura.md, secao 8.2, e R8a, R8b, R11 e R12
% da secao 13.11 (revisao 2). R8c, R8d (secao 2.4.10, revisao 3) e R8e
% cobrem o benchmark real (~60 s, porque rodam o benchmark 2 vezes).
% Sobe o servidor numa porta livre, com o banco de teste, e derruba no fim.
% Rodar na raiz do projeto:
%   swipl -g "[tests/test_rotas], run_tests, halt." -t "halt(1)"
% ==============================================================================

:- encoding(utf8).

:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module(library(aggregate)).
:- use_module(library(json)).
:- use_module(library(http/http_open)).
:- use_module('../main').
:- use_module('../motor_jogo').
:- use_module('../banco_perguntas').
:- use_module(fixture_benchmark_exemplo, []).   % R8e

:- dynamic porta_teste/1.

% ------------------------------------------------------------------------------
% Auxiliares: servidor, requisicoes e jogadas
% ------------------------------------------------------------------------------
subir_servidor :-
    usar_banco_teste,
    iniciar_servidor(Porta, Porta),
    retractall(porta_teste(_)),
    assertz(porta_teste(Porta)).

descer_servidor :-
    retract(porta_teste(Porta)),
    parar_servidor(Porta).

url(Caminho, URL) :-
    porta_teste(Porta),
    format(atom(URL), 'http://localhost:~w~w', [Porta, Caminho]).

% requisicao(+Metodo, +Caminho, +Corpo, -Status, -Tipo, -Texto)
% Corpo = sem_corpo | Texto JSON (atom).
requisicao(Metodo, Caminho, Corpo, Status, Tipo, Texto) :-
    url(Caminho, URL),
    opcoes_corpo(Corpo, OpcoesCorpo),
    append([ [method(Metodo), status_code(Recebido),
              header(content_type, Tipo)],
             OpcoesCorpo ], Opcoes),
    setup_call_cleanup(
        http_open(URL, In, Opcoes),
        ( set_stream(In, encoding(utf8)), read_string(In, _, Texto) ),
        close(In)),
    Status = Recebido.

opcoes_corpo(sem_corpo, []) :- !.
opcoes_corpo(Corpo, [post(atom('application/json', Corpo))]).

get_json(Caminho, Status, Dict) :-
    requisicao(get, Caminho, sem_corpo, Status, _, Texto),
    atom_json_dict(Texto, Dict, []).

post_json(Caminho, Dados, Status, Dict) :-
    atom_json_dict(Corpo, Dados, [as(atom)]),
    requisicao(post, Caminho, Corpo, Status, _, Texto),
    atom_json_dict(Texto, Dict, []).

nova(Seed, Id, Estado) :-
    post_json('/api/partida/nova', _{seed: Seed}, 201, D),
    Estado = D.estado,
    Id = Estado.partida_id.

% Le o gabarito direto da tabela do servidor (mesmo processo do teste).
correta_no_servidor(Id, C) :-
    atom_string(IdA, Id),
    servidor:partida_salva(IdA, estado(_, R, Trilha, _, _, _, _, _, _), _),
    nth1(R, Trilha, ID),
    once(pergunta(ID, _, _, _, _, C)).

responder_certo(Id, Rodada, Resp) :-
    correta_no_servidor(Id, C),
    post_json('/api/partida/responder',
              _{partida_id: Id, rodada: Rodada, alternativa: C}, 200, Resp).

% avancar_http(+Id, +RodadaAtual, +RodadaAlvo)
avancar_http(_, R, R) :- !.
avancar_http(Id, R, Alvo) :-
    responder_certo(Id, R, _),
    R1 is R + 1,
    avancar_http(Id, R1, Alvo).

% Procura com o motor uma seed e rodada em que o pulo da o resultado Tipo.
seed_com_pulo(Tipo, Seed, Rodada) :-
    between(1, 200, Seed),
    nova_partida(Seed, E0),
    between(1, 9, Rodada),
    avancar_motor(Rodada, E0, E),
    aplicar_acao(pular, E, _, Res),
    functor(Res, Tipo, _), !.

avancar_motor(R, E, E) :-
    E = estado(_, R, _, _, _, _, _, _, _), !.
avancar_motor(R, E0, E) :-
    E0 = estado(_, R0, Trilha, _, _, _, _, _, _),
    nth1(R0, Trilha, ID),
    once(pergunta(ID, _, _, _, _, C)),
    aplicar_acao(responder(C), E0, E1, _),
    avancar_motor(R, E1, E).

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

% ------------------------------------------------------------------------------
% Testes
% ------------------------------------------------------------------------------
:- begin_tests(rotas, [setup(subir_servidor), cleanup(descer_servidor)]).

% R1 - estaticos
test(r1_index) :-
    requisicao(get, '/', sem_corpo, 200, Tipo, Texto),
    once(sub_atom(Tipo, 0, _, _, 'text/html')),
    once(sub_string(Texto, _, _, _, "Jogo do Milhão")).

test(r1_css) :-
    requisicao(get, '/css/estilo.css', sem_corpo, 200, _, _).

% ".." nao sai de web/ e responde 404 no formato da secao 2.5 (nao 500).
test(r1_nao_sai_de_web, forall(member(C, ['/../main.pl', '/%2e%2e/main.pl',
                                          '/css/../../main.pl']))) :-
    requisicao(get, C, sem_corpo, 404, Tipo, Texto),
    once(sub_atom(Tipo, 0, _, _, 'application/json')),
    \+ sub_string(Texto, _, _, _, "module(servidor"),
    atom_json_dict(Texto, D, []),
    D.erro.codigo == "arquivo_inexistente",
    string(D.erro.mensagem).

test(r1_arquivo_inexistente) :-
    get_json('/nao-existe.txt', 404, D),
    D.erro.codigo == "arquivo_inexistente".

% R2 - saude
test(r2_saude) :-
    get_json('/api/saude', 200, D),
    D.ok == true,
    D.banco.cadastradas == 24,
    D.banco.modo == "teste",
    D.benchmark_disponivel == true,
    memberchk(D.benchmark_fonte, ["exemplo", "real"]).

% R3 - partida feliz
test(r3_partida_feliz) :-
    nova(7, Id, E0),
    E0.rodada == 1,
    E0.status == "em_andamento",
    responder_certo(Id, 1, R1),
    R1.resultado.tipo == "acerto",
    R1.estado.rodada == 2,
    post_json('/api/partida/parar', _{partida_id: Id, rodada: 2}, 200, R2),
    R2.resultado.tipo == "parou",
    R2.resultado.valor == 1000,
    R2.estado.status == "parou".

% R4 - erros de entrada
test(r4_json_quebrado) :-
    requisicao(post, '/api/partida/nova', '{quebrado', 400, _, Texto),
    atom_json_dict(Texto, D, []),
    D.erro.codigo == "json_invalido".

test(r4_alternativa_7) :-
    nova(7, Id, _),
    post_json('/api/partida/responder',
              _{partida_id: Id, rodada: 1, alternativa: 7}, 400, D),
    D.erro.codigo == "campo_invalido".

test(r4_id_inventado) :-
    get_json('/api/partida/estado?partida_id=nao-existe', 404, D),
    D.erro.codigo == "partida_inexistente",
    post_json('/api/partida/parar', _{partida_id: "nao-existe", rodada: 1}, 404, _).

test(r4_seed_invalida) :-
    post_json('/api/partida/nova', _{seed: "abc"}, 400, D),
    D.erro.codigo == "campo_invalido".

% R5 - conflitos
test(r5_rodada_antiga) :-
    nova(7, Id, _),
    responder_certo(Id, 1, _),
    post_json('/api/partida/parar', _{partida_id: Id, rodada: 1}, 409, D),
    D.erro.codigo == "rodada_fora_de_ordem",
    D.erro.rodada_atual == 2.

test(r5_cartas_duas_vezes) :-
    nova(7, Id, _),
    post_json('/api/partida/cartas', _{partida_id: Id, rodada: 1}, 200, R1),
    R1.resultado.tipo == "cartas",
    post_json('/api/partida/cartas', _{partida_id: Id, rodada: 1}, 409, D),
    D.erro.codigo == "cartas_ja_usadas".

test(r5_acao_apos_fim) :-
    nova(7, Id, _),
    post_json('/api/partida/parar', _{partida_id: Id, rodada: 1}, 200, _),
    post_json('/api/partida/pular', _{partida_id: Id, rodada: 1}, 409, D),
    D.erro.codigo == "partida_encerrada".

% R6 - pulo
test(r6_pulo_aceito) :-
    seed_com_pulo(pulo_aceito, Seed, Rodada),
    nova(Seed, Id, _),
    avancar_http(Id, 1, Rodada),
    post_json('/api/partida/pular', _{partida_id: Id, rodada: Rodada}, 200, D),
    D.resultado.tipo == "pulo_aceito",
    D.resultado.pulos_restantes == 2,
    D.estado.pergunta.id == D.resultado.id_novo.

test(r6_pulo_recusado_200) :-
    seed_com_pulo(pulo_recusado, Seed, Rodada),
    nova(Seed, Id, _),
    avancar_http(Id, 1, Rodada),
    post_json('/api/partida/pular', _{partida_id: Id, rodada: Rodada}, 200, D),
    D.resultado.tipo == "pulo_recusado",
    D.resultado.pulos_restantes == 3,
    D.estado.pulos.restantes == 3,
    D.estado.pulos.permitido == false,
    D.estado.pulos.bloqueio == "recusado_nesta_rodada",
    post_json('/api/partida/pular', _{partida_id: Id, rodada: Rodada}, 409, D2),
    D2.erro.codigo == "pulo_recusado_nesta_rodada".

% R7 - trilha
% Seed sem partida aberta: os testes anteriores deixam partidas em andamento.
test(r7_trilha_por_seed) :-
    get_json('/api/trilha?seed=9001', 200, D),
    length(D.linhas, 10),
    D.origem == "nova",
    D.verificacoes.r4_contagem_temas.ok == true.

test(r7_trilha_em_andamento_409) :-
    nova(7, Id, _),
    format(atom(C), '/api/trilha?partida_id=~w', [Id]),
    get_json(C, 409, D),
    D.erro.codigo == "partida_em_andamento".

% ?seed= de uma partida em andamento revelaria as proximas perguntas.
test(r7_trilha_seed_em_andamento_409) :-
    nova(4242, Id, _),
    get_json('/api/trilha?seed=4242', 409, D),
    D.erro.codigo == "partida_em_andamento",
    D.erro.seed == 4242,
    post_json('/api/partida/parar', _{partida_id: Id, rodada: 1}, 200, _),
    get_json('/api/trilha?seed=4242', 200, D2),
    length(D2.linhas, 10).

test(r7_trilha_partida_encerrada) :-
    nova(7, Id, _),
    post_json('/api/partida/parar', _{partida_id: Id, rodada: 1}, 200, _),
    format(atom(C), '/api/trilha?partida_id=~w', [Id]),
    get_json(C, 200, D),
    D.origem == "partida",
    D.seed == 7.

% R8a - sem benchmark.pl: dados de exemplo, marcados como tal.
sem_benchmark_real :-
    \+ exists_file('benchmark.pl').

com_benchmark_real :-
    exists_file('benchmark.pl').

% Formato de uma linha da secao 2.4.7 (linha/6 + espaco_busca).
linha_json_ok(L) :-
    memberchk(L.cenario, ["partida_valida", "restricao_impossivel"]),
    memberchk(L.metodo, ["clpfd", "generate_and_test"]),
    integer(L.rodadas_livres),
    L.espaco_busca =:= 24 ^ L.rodadas_livres,
    integer(L.inferencias),
    number(L.tempo_ms),
    memberchk(L.resultado, ["solucao", "falha_detectada", "tempo_esgotado"]).

ordem_8_linhas(Linhas) :-
    findall(C-M-F, ( member(L, Linhas),
                     C = L.cenario, M = L.metodo, F = L.rodadas_livres ), Ordem),
    Ordem == [ "partida_valida"-"clpfd"-4,
               "partida_valida"-"generate_and_test"-4,
               "partida_valida"-"clpfd"-10,
               "partida_valida"-"generate_and_test"-10,
               "restricao_impossivel"-"clpfd"-4,
               "restricao_impossivel"-"generate_and_test"-4,
               "restricao_impossivel"-"clpfd"-10,
               "restricao_impossivel"-"generate_and_test"-10 ].

test(r8a_benchmark_exemplo, [condition(sem_benchmark_real)]) :-
    get_json('/api/benchmark', 200, D),
    D.disponivel == true,
    D.fonte == "exemplo",
    D.limite_s == 10,
    D.linhas == [],
    post_json('/api/benchmark/rodar', _{}, 200, R),
    R.fonte == "exemplo",
    length(R.linhas, 8),
    maplist(linha_json_ok, R.linhas),
    ordem_8_linhas(R.linhas),
    R.referencia.seed == 1,
    length(R.referencia.trilha, 10).

% R8c - com benchmark.pl: medicao real, 8 linhas no formato da secao 2.4.7.
% Roda o benchmark de verdade: ~30 s.
test(r8c_benchmark_real, [condition(com_benchmark_real)]) :-
    get_json('/api/benchmark', 200, D),
    D.disponivel == true,
    D.fonte == "real",
    D.limite_s == 10,
    post_json('/api/benchmark/rodar', _{}, 200, R),
    R.fonte == "real",
    R.limite_s == 10,
    length(R.linhas, 8),
    maplist(linha_json_ok, R.linhas),
    ordem_8_linhas(R.linhas),
    R.referencia.seed == 1,
    length(R.referencia.trilha, 10),
    forall(member(L, R.linhas),
           ( L.metodo == "clpfd" -> L.resultado \== "tempo_esgotado" ; true )).

% R8d - dois POST ao mesmo tempo: um 200 e um 409 benchmark_em_execucao.
% Outros ~30 s (o primeiro roda ate o fim).
rodar_benchmark_em_thread(Pai) :-
    post_json('/api/benchmark/rodar', _{}, Status, Corpo),
    thread_send_message(Pai, benchmark_resposta(Status, Corpo)).

test(r8d_benchmark_um_por_vez, [condition(com_benchmark_real)]) :-
    thread_self(Eu),
    thread_create(rodar_benchmark_em_thread(Eu), Id, []),
    sleep(2),
    post_json('/api/benchmark/rodar', _{}, 409, E),
    E.erro.codigo == "benchmark_em_execucao",
    string(E.erro.mensagem),
    thread_get_message(benchmark_resposta(Status, Corpo)),
    thread_join(Id, _),
    Status == 200,
    length(Corpo.linhas, 8).

% R8e - o arquivo de exemplo segue o mesmo formato (linha/6 + referencia),
% mesmo quando benchmark.pl existe e o servidor nao usa o exemplo.
test(r8e_exemplo_formato_novo) :-
    benchmark_exemplo:executar_benchmark(Termos),
    maplist(servidor:linha_benchmark, Termos, Dicts),
    % Ida e volta por JSON: os atomos viram strings, como na resposta HTTP.
    with_output_to(string(Texto), json_write_dict(current_output, Dicts)),
    atom_json_dict(Texto, Linhas, []),
    length(Linhas, 8),
    maplist(linha_json_ok, Linhas),
    ordem_8_linhas(Linhas),
    servidor:referencia_benchmark(benchmark_exemplo, Ref),
    Ref.seed == 1,
    length(Ref.trilha, 10).

% R8b - sem benchmark.pl e sem exemplo: volta ao 503 da v1.
apontar_exemplo_inexistente :-
    retractall(servidor:caminho_benchmark_exemplo(_)),
    assertz(servidor:caminho_benchmark_exemplo('tests/nao_existe_benchmark.pl')),
    servidor:detectar_benchmark.

restaurar_exemplo :-
    retractall(servidor:caminho_benchmark_exemplo(_)),
    assertz(servidor:caminho_benchmark_exemplo('tests/fixture_benchmark_exemplo.pl')),
    servidor:detectar_benchmark.

test(r8b_benchmark_indisponivel, [ condition(sem_benchmark_real),
                                   setup(apontar_exemplo_inexistente),
                                   cleanup(restaurar_exemplo) ]) :-
    get_json('/api/benchmark', 200, D),
    D.disponivel == false,
    D.fonte == null,
    D.motivo == "Benchmark ainda não conectado ao servidor",
    D.linhas == [],
    post_json('/api/benchmark/rodar', _{}, 503, E),
    E.erro.codigo == "benchmark_indisponivel".

% R11 - fontes locais com o tipo certo
test(r11_fontes_woff2, forall(member(F, [ 'lilita-one-latin-400',
                                          'lilita-one-latin-ext-400',
                                          'atkinson-hyperlegible-latin-400',
                                          'atkinson-hyperlegible-latin-700',
                                          'atkinson-hyperlegible-latin-ext-400',
                                          'atkinson-hyperlegible-latin-ext-700' ]))) :-
    format(atom(C), '/fonts/~w.woff2', [F]),
    url(C, URL),
    setup_call_cleanup(
        http_open(URL, In, [status_code(Status), header(content_type, Tipo)]),
        ( set_stream(In, type(binary)), read_string(In, 4, Assinatura) ),
        close(In)),
    Status == 200,
    Tipo == 'font/woff2',
    Assinatura == "wOF2".

% R12 - GSAP local
test(r12_gsap_local) :-
    requisicao(get, '/js/vendor/gsap.min.js', sem_corpo, 200, Tipo, Texto),
    once(sub_atom(Tipo, 0, _, _, 'text/javascript')),
    once(sub_string(Texto, _, _, _, "GSAP 3.15.1")).

% R9 - UTF-8
test(r9_utf8) :-
    requisicao(get, '/api/trilha?seed=9001', sem_corpo, 200, Tipo, Texto),
    sub_atom_icasechk(Tipo, _, 'charset=utf-8'),
    atom_json_dict(Texto, D, []),
    member(L, D.linhas),
    L.tema.id == 1, !,
    L.tema.nome == "Computação e Lógica".

% R10 - sigilo: nenhum estado em andamento traz a correta
test(r10_sigilo) :-
    nova(7, Id, _),
    format(atom(CEstado), '/api/partida/estado?partida_id=~w', [Id]),
    requisicao(get, CEstado, sem_corpo, 200, _, TextoEstado),
    \+ sub_string(TextoEstado, _, _, _, "correta"),
    post_json('/api/partida/cartas', _{partida_id: Id, rodada: 1}, 200, RCartas),
    \+ contem_chave(RCartas, correta),
    responder_certo(Id, 1, RResp),
    \+ contem_chave(RResp.estado, correta),
    RResp.resultado.correta == RResp.resultado.escolhida,
    post_json('/api/partida/pular', _{partida_id: Id, rodada: 2}, 200, RPulo),
    \+ contem_chave(RPulo, correta),
    requisicao(get, CEstado, sem_corpo, 200, _, TextoEstado2),
    \+ sub_string(TextoEstado2, _, _, _, "correta").

% Tabela de partidas: no maximo 50; a mais antiga sai primeiro.
test(tabela_limite_50) :-
    nova(1, Primeira, _),
    forall(between(1, 55, _), nova(1, _, _)),
    aggregate_all(count, servidor:partida_salva(_, _, _), N),
    N =< 50,
    format(atom(C), '/api/partida/estado?partida_id=~w', [Primeira]),
    get_json(C, 404, _).

:- end_tests(rotas).
