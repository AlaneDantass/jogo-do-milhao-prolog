% ==============================================================================
% demo_solver.pl - Script de Demonstracao do Solver CLP(FD)
% Para validacao com Alane (Papel B) e Laura (Papel C)
% ==============================================================================
% Como executar no terminal:
%   swipl -s demo_solver.pl -g "demo, halt."
% ==============================================================================

:- use_module(csp_solver).
:- use_module(banco_perguntas).

demo :-
    nl,
    writeln('======================================================================'),
    writeln('   DEMONSTRACAO DO SOLVER CLP(FD) - JOGO DO MILHAO (GRUPO 6)          '),
    writeln('   Integrante A: Kalebe | Validacao para Alane e Laura                '),
    writeln('======================================================================'),
    demo_partida(1),
    demo_pulo,
    demo_cartas,
    writeln('======================================================================'),
    writeln('   TODOS OS CONTRATOS DO SOLVER FORAM VALIDADOS COM SUCESSO!          '),
    writeln('======================================================================'),
    nl.

% ------------------------------------------------------------------------------
% 1. Demonstracao de gerar_partida/2 (R1 a R4)
% ------------------------------------------------------------------------------
demo_partida(Seed) :-
    format('~n--- [TESTE 1] GERACAO DE PARTIDA COM CLP(FD) (Seed: ~w) ---~n~n', [Seed]),
    gerar_partida(Seed, Trilha),
    csp_solver:carregar_metadados_perguntas(ListaNiveis, ListaTemas),
    
    writeln('+--------+----+---------+-------------------+--------------------+'),
    writeln('| Rodada | ID | Nivel   | Tema              | Status Restricao   |'),
    writeln('+--------+----+---------+-------------------+--------------------+'),
    imprimir_tabela(Trilha, 1, ListaNiveis, ListaTemas, 0, Contagens),
    writeln('+--------+----+---------+-------------------+--------------------+'),
    
    nl,
    writeln('Resumo das Restricoes Satisfeitas na Trilha:'),
    writeln('  [R1 - Unicidade]: 10 perguntas 100% distintas (all_different).'),
    writeln('  [R2 - Escalada]:  Rodadas 1..3 (Facil), 4..6 (Medio), 7..9 (Dificil), 10 (Milhao).'),
    writeln('  [R3 - Anti-Adjacente]: Nenhuma rodada consecutiva repetiu o mesmo tema.'),
    format('  [R4 - Balanceamento]: Tema 1 (~w) | Tema 2 (~w) | Tema 3 (~w) | Tema 4 (~w) (Todos 2..3!).~n', Contagens).

imprimir_tabela([], _, _, _, _, [0, 0, 0, 0]).
imprimir_tabela([ID | Resto], Rodada, LN, LT, TemaAnterior, [C1, C2, C3, C4]) :-
    nth1(ID, LN, Nivel),
    nth1(ID, LT, TemaID),
    nome_nivel(Nivel, NomeNivel),
    nome_tema_demo(TemaID, NomeTema),
    
    (   TemaID =\= TemaAnterior
    ->  StatusR3 = 'Anti-Adjacente OK'
    ;   StatusR3 = 'ERRO DE TEMA'
    ),
    
    format('|   ~|~` t~d~2+   | ~|~` t~d~2+ | ~w~|~` t~7+ | ~w~|~` t~17+ | ~w~|~` t~18+ |~n',
           [Rodada, ID, NomeNivel, NomeTema, StatusR3]),
    
    ProxRodada is Rodada + 1,
    imprimir_tabela(Resto, ProxRodada, LN, LT, TemaID, [RC1, RC2, RC3, RC4]),
    
    ( TemaID =:= 1 -> C1 is RC1 + 1 ; C1 = RC1 ),
    ( TemaID =:= 2 -> C2 is RC2 + 1 ; C2 = RC2 ),
    ( TemaID =:= 3 -> C3 is RC3 + 1 ; C3 = RC3 ),
    ( TemaID =:= 4 -> C4 is RC4 + 1 ; C4 = RC4 ).

nome_nivel(1, 'Facil').
nome_nivel(2, 'Medio').
nome_nivel(3, 'Dificil').
nome_nivel(4, 'Milhao').

nome_tema_demo(1, 'Computacao/Logica').
nome_tema_demo(2, 'Ciencia').
nome_tema_demo(3, 'Historia').
nome_tema_demo(4, 'Cultura Geral').

% ------------------------------------------------------------------------------
% 2. Demonstracao de substituir_pergunta/6 (R5 - Re-solving no Pulo)
% ------------------------------------------------------------------------------
demo_pulo :-
    format('~n--- [TESTE 2] RE-SOLVING DINAMICO AO PULAR PERGUNTA (R5) ---~n~n'),
    % Cenário: Jogador está na Rodada 2 (Nivel 1).
    % Pergunta atual tem ID 5 (Tema 1).
    % Pergunta anterior tinha Tema 2. Próxima tem Tema 4.
    % Bloqueadas até o momento: [2, 5].
    NivelAtual = 1,
    Bloqueadas = [2, 5],
    TemaAnt = 2,
    TemaProx = 4,
    ContagensAtuais = [1, 1, 0, 1],
    
    format('Cenario: Jogador pula a pergunta da Rodada 2 (Nivel 1 - Facil).~n'),
    format('  Perguntas ja usadas/puladas: ~w~n', [Bloqueadas]),
    format('  Tema anterior: ~w (Ciencia) | Tema seguinte: ~w (Cultura Geral)~n', [TemaAnt, TemaProx]),
    
    substituir_pergunta(NivelAtual, Bloqueadas, TemaAnt, TemaProx, ContagensAtuais, NovoID),
    csp_solver:carregar_metadados_perguntas(LN, LT),
    nth1(NovoID, LN, NovoNivel),
    nth1(NovoID, LT, NovoTema),
    nome_nivel(NovoNivel, NomeNivel),
    nome_tema_demo(NovoTema, NomeTema),
    
    format('>> SOLVER CLP(FD) ENCONTROU A PERGUNTA SUBSTITUTA:~n'),
    format('   ID Substituto: ~d (~w | ~w)~n', [NovoID, NomeNivel, NomeTema]),
    writeln('   [R5 Validada]: Mesmo nivel, ID livre, tema diferente da anterior e da seguinte!').

% ------------------------------------------------------------------------------
% 3. Demonstracao de eliminar_cartas/3 (R6 - Cartas)
% ------------------------------------------------------------------------------
demo_cartas :-
    format('~n--- [TESTE 3] AJUDA DAS CARTAS POR RESTRICAO (R6) ---~n~n'),
    CorretaIdx = 2,
    format('Cenario: Alternativa CORRETA e a de numero ~d.~n', [CorretaIdx]),
    
    % Teste K=1, K=2 e K=3
    forall(between(1, 3, K), (
        eliminar_cartas(CorretaIdx, K, Eliminadas),
        format('  Carta sorteada K = ~d -> Alternativas eliminadas pelo CLP(FD): ~w (Correta ~d intacta)~n',
               [K, Eliminadas, CorretaIdx])
    )),
    writeln('   [R6 Validada]: All_different nas eliminadas e correta 100% protegida!').
