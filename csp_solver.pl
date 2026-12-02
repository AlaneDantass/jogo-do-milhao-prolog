% ==============================================================================
% csp_solver.pl - Motor de Restricoes CLP(FD) do Jogo do Milhao
% Integrante A (Papel A) - Grupo 6: Alane, Kalebe e Laura
% ==============================================================================
% Contrato da Seção 7 do Planejamento:
%   - gerar_partida/2
%   - substituir_pergunta/6
%   - eliminar_cartas/3
% ==============================================================================

:- module(csp_solver, [
    gerar_partida/2,
    substituir_pergunta/6,
    eliminar_cartas/3,
    carregar_metadados_perguntas/2
]).

:- use_module(library(clpfd)).
:- use_module(library(random)).

% Carrega a base de perguntas para inspecao dos fatos
:- use_module(banco_perguntas).

% ------------------------------------------------------------------------------
% carregar_metadados_perguntas(-ListaNiveis, -ListaTemas)
% Extrai ou projeta as listas de niveis e temas indexadas por ID (1..24).
% Se houver menos de 24 perguntas no banco (ex: durante desenvolvimento),
% preenche o mapeamento com base na distribuicao formal do planejamento:
%   Faceis (1..7):    Nivel 1, Temas [1, 2, 3, 4, 1, 2, 3]
%   Medias (8..14):   Nivel 2, Temas [1, 2, 3, 4, 2, 3, 4]
%   Dificeis (15..21): Nivel 3, Temas [1, 2, 3, 4, 1, 3, 4]
%   Milhao (22..24):  Nivel 4, Temas [1, 2, 4]
% ------------------------------------------------------------------------------
carregar_metadados_perguntas(ListaNiveis, ListaTemas) :-
    findall(ID-Nivel-Tema, pergunta(ID, Nivel, Tema, _, _, _), Cadastradas),
    (   length(Cadastradas, 24)
    ->  % Caso ideal: 24 perguntas cadastradas, ordena por ID e extrai
        sort(1, @=<, Cadastradas, Ordenadas),
        extrair_niveis_temas(Ordenadas, ListaNiveis, ListaTemas)
    ;   % Mapeamento formal de referencia das 24 perguntas (Planejamento Secao 4)
        ListaNiveis = [
            1, 1, 1, 1, 1, 1, 1,   % IDs 1..7 (Faceis)
            2, 2, 2, 2, 2, 2, 2,   % IDs 8..14 (Medias)
            3, 3, 3, 3, 3, 3, 3,   % IDs 15..21 (Dificeis)
            4, 4, 4                % IDs 22..24 (Milhao)
        ],
        ListaTemas = [
            1, 2, 3, 4, 1, 2, 3,   % IDs 1..7 (Faceis)
            1, 2, 3, 4, 2, 3, 4,   % IDs 8..14 (Medias)
            1, 2, 3, 4, 1, 3, 4,   % IDs 15..21 (Dificeis)
            1, 2, 4                % IDs 22..24 (Milhao)
        ]
    ).

extrair_niveis_temas([], [], []).
extrair_niveis_temas([_-N-T | Resto], [N | RN], [T | RT]) :-
    extrair_niveis_temas(Resto, RN, RT).

% ==============================================================================
% 1. GERACAO DA PARTIDA COMPLETA (R1 a R4)
% gerar_partida(+Seed, -Lista10IDs)
% ==============================================================================
% R1 - Unicidade: all_different(P)
% R2 - Escalada de Dificuldade: 3 Faceis, 3 Medias, 3 Dificeis, 1 Milhao
% R3 - Anti-repeticao Adjacente: T_i #\= T_{i+1}
% R4 - Balanceamento Global de Temas: 2 a 3 perguntas de cada tema (1..4)
% ==============================================================================
gerar_partida(Seed, Lista10IDs) :-
    set_random(seed(Seed)),
    carregar_metadados_perguntas(ListaNiveis, ListaTemas),
    
    % Variaveis de decisao: 10 perguntas com IDs em 1..24
    length(P, 10),
    P ins 1..24,
    
    % R1: Nenhuma pergunta pode se repetir na mesma partida
    all_different(P),
    
    % Canalizacao (Channeling): liga P_i ao seu respectivo Nivel (D_i) e Tema (T_i)
    length(D, 10),
    D ins 1..4,
    canalizar_elementos(P, ListaNiveis, D),
    
    length(T, 10),
    T ins 1..4,
    canalizar_elementos(P, ListaTemas, T),
    
    % R2: Escalada de dificuldade estruturada
    D = [D1, D2, D3, D4, D5, D6, D7, D8, D9, D10],
    D1 #= 1, D2 #= 1, D3 #= 1,   % Rodadas 1..3: Faceis
    D4 #= 2, D5 #= 2, D6 #= 2,   % Rodadas 4..6: Medias
    D7 #= 3, D8 #= 3, D9 #= 3,   % Rodadas 7..9: Dificeis
    D10 #= 4,                     % Rodada 10: Pergunta do Milhao
    
    % R3: Nao permitir duas perguntas consecutivas com o mesmo tema
    restringir_anti_adjacente(T),
    
    % R4: Balanceamento global de temas (todos os 4 temas aparecem 2 ou 3 vezes)
    C1 in 2..3, C2 in 2..3, C3 in 2..3, C4 in 2..3,
    global_cardinality(T, [1-C1, 2-C2, 3-C3, 4-C4]),
    
    % Busca com propagacao CLP(FD) guiada pela semente (variedade entre partidas)
    buscar_solucao(Seed, ListaNiveis, P),
    Lista10IDs = P.

% Estrategia de busca: particiona os IDs reais por nivel a partir de ListaNiveis
% e aplica permutacao aleatoria pela semente (Seed) enquanto CLP(FD) propaga
% todas as restricoes R1..R4 instantaneamente.
buscar_solucao(Seed, ListaNiveis, [P1, P2, P3, P4, P5, P6, P7, P8, P9, P10]) :-
    set_random(seed(Seed)),
    findall(ID, nth1(ID, ListaNiveis, 1), IDsF),
    findall(ID, nth1(ID, ListaNiveis, 2), IDsM),
    findall(ID, nth1(ID, ListaNiveis, 3), IDsD),
    findall(ID, nth1(ID, ListaNiveis, 4), IDsMil),
    random_permutation(IDsF, CandF),
    random_permutation(IDsM, CandM),
    random_permutation(IDsD, CandD),
    random_permutation(IDsMil, CandMil),
    member(P10, CandMil),
    member(P1, CandF),
    member(P2, CandF),
    member(P3, CandF),
    member(P4, CandM),
    member(P5, CandM),
    member(P6, CandM),
    member(P7, CandD),
    member(P8, CandD),
    member(P9, CandD).

% Canalizacao de listas via element/3
canalizar_elementos([], _, []).
canalizar_elementos([Idx | RIdx], Tabela, [Val | RVal]) :-
    element(Idx, Tabela, Val),
    canalizar_elementos(RIdx, Tabela, RVal).

% Restringe que nenhum elemento adjacente seja identico
restringir_anti_adjacente([_]).
restringir_anti_adjacente([T1, T2 | Resto]) :-
    T1 #\= T2,
    restringir_anti_adjacente([T2 | Resto]).

% ==============================================================================
% 2. RE-SOLVING DINAMICO DO PULO (R5)
% substituir_pergunta(+NivelAtual, +IDsBloqueados, +TemaAnt, +TemaProx,
%                     +ContagensTemas, -NovoID)
% ==============================================================================
% IDsBloqueados: lista de IDs ja utilizados ou ja pulados
% TemaAnt: tema da pergunta anterior (ou 0 se for a rodada 1)
% TemaProx: tema da pergunta seguinte (ou 0 se for a ultima ou nao definida)
% ContagensTemas: lista [C1, C2, C3, C4] com a quantidade atual de cada tema
% ==============================================================================
substituir_pergunta(NivelAtual, IDsBloqueados, TemaAnt, TemaProx, ContagensTemas, NovoID) :-
    carregar_metadados_perguntas(ListaNiveis, ListaTemas),
    
    NovoID in 1..24,
    bloquear_ids(NovoID, IDsBloqueados),
    
    % R5.1: Manter exatamente o mesmo nivel de dificuldade
    element(NovoID, ListaNiveis, NivelSubstituto),
    NivelSubstituto #= NivelAtual,
    
    % R5.2: Nao repetir tema com a pergunta imediatamente anterior
    element(NovoID, ListaTemas, TemaSubstituto),
    (   TemaAnt > 0
    ->  TemaSubstituto #\= TemaAnt
    ;   true
    ),
    
    % R5.3: Nao repetir tema com a pergunta imediatamente posterior
    (   TemaProx > 0
    ->  TemaSubstituto #\= TemaProx
    ;   true
    ),
    
    % R5.4: Nao estourar o balanceamento (maximo 3 perguntas do mesmo tema)
    restringir_teto_tema(TemaSubstituto, ContagensTemas),
    
    % Labeling determinando o proximo ID valido
    labeling([ff], [NovoID]).

% Garante que NovoID nao pertenca a nenhum dos IDs ja jogados/pulados
bloquear_ids(_, []).
bloquear_ids(NovoID, [Bloqueado | Resto]) :-
    NovoID #\= Bloqueado,
    bloquear_ids(NovoID, Resto).

% Restringe que o tema escolhido nao ultrapasse a cota maxima (3 perguntas)
% ContagensTemas = [C1, C2, C3, C4]
restringir_teto_tema(TemaSubstituto, [C1, C2, C3, C4]) :-
    ( C1 >= 3 -> TemaSubstituto #\= 1 ; true ),
    ( C2 >= 3 -> TemaSubstituto #\= 2 ; true ),
    ( C3 >= 3 -> TemaSubstituto #\= 3 ; true ),
    ( C4 >= 3 -> TemaSubstituto #\= 4 ; true ).

% ==============================================================================
% 3. AJUDA DAS CARTAS POR RESTRICAO (R6)
% eliminar_cartas(+CorretaIdx, +K, -ListaIndicesEliminados)
% ==============================================================================
% CorretaIdx in 1..4: indice da alternativa correta
% K in 1..3: quantidade de cartas a eliminar
% ListaIndicesEliminados: lista com K indices distintos de alternativas incorretas
% ==============================================================================
eliminar_cartas(CorretaIdx, K, ListaIndicesEliminados) :-
    K in 1..3,
    length(Eliminadas, K),
    Eliminadas ins 1..4,
    all_different(Eliminadas),
    restringir_nao_correta(Eliminadas, CorretaIdx),
    labeling([], Eliminadas),
    ListaIndicesEliminados = Eliminadas.

restringir_nao_correta([], _).
restringir_nao_correta([E | Resto], CorretaIdx) :-
    E #\= CorretaIdx,
    restringir_nao_correta(Resto, CorretaIdx).
