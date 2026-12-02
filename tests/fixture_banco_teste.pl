% ==============================================================================
% tests/fixture_banco_teste.pl - Banco de TESTE do Jogo do Milhao (Papel B)
% Grupo 6: Alane, Kalebe e Laura
% ==============================================================================
% Perguntas FICTICIAS, marcadas com [TESTE], so para desenvolvimento e testes
% (docs/arquitetura.md, secao 7.2). Desligado por padrao: so entra quando os
% testes do motor ou o `main.pl --banco-teste` carregam este arquivo.
%
% Nao edita banco_perguntas.pl: acrescenta clausulas ao predicado multifile
% banco_perguntas:pergunta/6. Nivel e tema de cada ID seguem os comentarios
% do proprio banco_perguntas.pl (IDs 9..24).
%
% Um ID so entra se o banco real ainda NAO tiver fato para ele. Assim, quando
% as perguntas reais chegarem, elas tem prioridade e nada fica duplicado.
% ==============================================================================

:- module(fixture_banco_teste, [pergunta_teste/6]).

:- encoding(utf8).

:- use_module('../banco_perguntas', []).

:- multifile banco_perguntas:pergunta/6.

% Liga o banco de teste ao banco real (so IDs sem fato real).
banco_perguntas:pergunta(ID, Nivel, Tema, Enunciado, Alternativas, Correta) :-
    fixture_banco_teste:pergunta_teste(ID, Nivel, Tema, Enunciado, Alternativas, Correta),
    \+ clause(banco_perguntas:pergunta(ID, _, _, _, _, _), true).

% pergunta_teste(ID, Nivel, Tema, Enunciado, Alternativas, CorretaIdx)
% Integrante B (IDs 9..16)
pergunta_teste(9,  1, 4, '[TESTE] Pergunta ficticia 9 (Facil, Cultura Geral)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 1).
pergunta_teste(10, 1, 1, '[TESTE] Pergunta ficticia 10 (Facil, Computacao e Logica)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 2).
pergunta_teste(11, 2, 2, '[TESTE] Pergunta ficticia 11 (Medio, Ciencia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 3).
pergunta_teste(12, 2, 3, '[TESTE] Pergunta ficticia 12 (Medio, Historia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 4).
pergunta_teste(13, 2, 4, '[TESTE] Pergunta ficticia 13 (Medio, Cultura Geral)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 1).
pergunta_teste(14, 3, 2, '[TESTE] Pergunta ficticia 14 (Dificil, Ciencia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 2).
pergunta_teste(15, 3, 3, '[TESTE] Pergunta ficticia 15 (Dificil, Historia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 3).
pergunta_teste(16, 4, 1, '[TESTE] Pergunta ficticia 16 (Milhao, Computacao e Logica)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 4).
% Integrante C (IDs 17..24)
pergunta_teste(17, 1, 2, '[TESTE] Pergunta ficticia 17 (Facil, Ciencia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 1).
pergunta_teste(18, 1, 3, '[TESTE] Pergunta ficticia 18 (Facil, Historia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 2).
pergunta_teste(19, 2, 1, '[TESTE] Pergunta ficticia 19 (Medio, Computacao e Logica)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 3).
pergunta_teste(20, 2, 2, '[TESTE] Pergunta ficticia 20 (Medio, Ciencia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 4).
pergunta_teste(21, 3, 1, '[TESTE] Pergunta ficticia 21 (Dificil, Computacao e Logica)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 1).
pergunta_teste(22, 3, 3, '[TESTE] Pergunta ficticia 22 (Dificil, Historia)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 2).
pergunta_teste(23, 3, 4, '[TESTE] Pergunta ficticia 23 (Dificil, Cultura Geral)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 3).
pergunta_teste(24, 4, 4, '[TESTE] Pergunta ficticia 24 (Milhao, Cultura Geral)',
    ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], 4).
