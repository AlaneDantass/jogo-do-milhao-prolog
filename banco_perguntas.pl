% ==============================================================================
% banco_perguntas.pl - Base de Dados de Perguntas do Jogo do Milhão
% Grupo 6: Alane, Kalebe e Laura
% ==============================================================================

:- module(banco_perguntas, [
    pergunta/6,
    tema_nome/2,
    gabarito/3
]).

:- multifile pergunta/6.
:- multifile tema_nome/2.
:- multifile gabarito/3.

% Mapeamento dos Temas
tema_nome(1, 'Computação e Lógica').
tema_nome(2, 'Ciência').
tema_nome(3, 'História').
tema_nome(4, 'Cultura Geral').

% ------------------------------------------------------------------------------
% PERGUNTAS DO INTEGRANTE A (IDs 1 a 8)
% Distribuicao: 3 Faceis, 2 Medias, 2 Dificeis, 1 Milhao (Exatamente 2 por tema)
% ------------------------------------------------------------------------------

% [ID 1 | Facil | Computacao/Logica]
% Gabarito: [2] Conjuncao (E)
pergunta(1, 1, 1,
    'Em logica proposicional, qual conectivo resulta em verdadeiro se e somente se ambas as proposicoes forem verdadeiras?',
    ['Disjuncao (OU)', 'Conjuncao (E)', 'Implicacao (SE... ENTAO)', 'Bicondicional (SE E SOMENTE SE)'],
    2).

% [ID 2 | Facil | Ciencia]
% Gabarito: [3] Hidrogenio
pergunta(2, 1, 2,
    'Qual e o elemento quimico mais abundante no universo observavel?',
    ['Oxigenio', 'Helio', 'Hidrogenio', 'Carbono'],
    3).

% [ID 3 | Facil | Historia]
% Gabarito: [3] 1889
pergunta(3, 1, 3,
    'Em que ano ocorreu a Proclamacao da Republica no Brasil?',
    ['1822', '1888', '1889', '1930'],
    3).

% [ID 4 | Medio | Historia]
% Gabarito: [2] Tratado de Tordesilhas
pergunta(4, 2, 3,
    'Qual tratado assinado em 1494 dividiu as terras descobertas fora da Europa entre Portugal e Espanha?',
    ['Tratado de Versalhes', 'Tratado de Tordesilhas', 'Tratado de Madri', 'Tratado de Utrecht'],
    2).

% [ID 5 | Medio | Cultura Geral]
% Gabarito: [2] O Auto da Compadecida
pergunta(5, 2, 4,
    'Qual destas celebres obras literarias foi escrita pelo autor paraibano Ariano Suassuna?',
    ['Vidas Secas', 'O Auto da Compadecida', 'Grande Sertao: Veredas', 'Morte e Vida Severina'],
    2).

% [ID 6 | Dificil | Computacao/Logica]
% Gabarito: [1] Algoritmo de Unificacao de Robinson
pergunta(6, 3, 1,
    'No mecanismo de inferencia do Prolog, qual algoritmo e utilizado para encontrar instanciamentos que tornam dois termos identicos?',
    ['Algoritmo de Unificacao de Robinson', 'Algoritmo A*', 'Algoritmo de Bellman-Ford', 'Algoritmo Simplex'],
    1).

% [ID 7 | Dificil | Cultura Geral]
% Gabarito: [2] Jordania
pergunta(7, 3, 4,
    'Em qual pais atual esta localizada a cidade arqueologica de Petra, uma das Novas Sete Maravilhas do Mundo?',
    ['Egito', 'Jordania', 'Turquia', 'Libano'],
    2).

% [ID 8 | Milhao | Ciencia]
% Gabarito: [1] Boson de Higgs
pergunta(8, 4, 2,
    'Qual particula subatomica fundamental foi comprovada experimentalmente no CERN em 2012, completando o Modelo Padrao?',
    ['Boson de Higgs', 'Neutrino de Tau', 'Quark Top', 'Positron'],
    1).

% ------------------------------------------------------------------------------
% TABELA DE GABARITO CONSOLIDADO (Predicado gabarito/3 e Consulta Rapida)
% gabarito(ID_Pergunta, Indice_Correto, Resposta_Texto).
% ------------------------------------------------------------------------------
gabarito(1, 2, 'Conjuncao (E)').
gabarito(2, 3, 'Hidrogenio').
gabarito(3, 3, '1889').
gabarito(4, 2, 'Tratado de Tordesilhas').
gabarito(5, 2, 'O Auto da Compadecida').
gabarito(6, 1, 'Algoritmo de Unificacao de Robinson').
gabarito(7, 2, 'Jordania').
gabarito(8, 1, 'Boson de Higgs').

% ------------------------------------------------------------------------------
% PERGUNTAS DO INTEGRANTE B (IDs 9 a 16) - Alane
% Distribuicao prevista: 2 Faceis, 3 Medias, 2 Dificeis, 1 Milhao (2 por tema)
% ------------------------------------------------------------------------------
% ID 9:  Facil   | Cultura Geral (Tema 4)
% ID 10: Facil   | Computacao/Logica (Tema 1)
% ID 11: Medio   | Ciencia (Tema 2)
% ID 12: Medio   | Historia (Tema 3)
% ID 13: Medio   | Cultura Geral (Tema 4)
% ID 14: Dificil | Ciencia (Tema 2)
% ID 15: Dificil | Historia (Tema 3)
% ID 16: Milhao  | Computacao/Logica (Tema 1)

% ------------------------------------------------------------------------------
% PERGUNTAS DO INTEGRANTE C (IDs 17 a 24) - Laura / Integrante C
% Distribuicao prevista: 2 Faceis, 2 Medias, 3 Dificeis, 1 Milhao (2 por tema)
% ------------------------------------------------------------------------------
% ID 17: Facil   | Ciencia (Tema 2)
% ID 18: Facil   | Historia (Tema 3)
% ID 19: Medio   | Computacao/Logica (Tema 1)
% ID 20: Medio   | Ciencia (Tema 2)
% ID 21: Dificil | Computacao/Logica (Tema 1)
% ID 22: Dificil | Historia (Tema 3)
% ID 23: Dificil | Cultura Geral (Tema 4)
% ID 24: Milhao  | Cultura Geral (Tema 4)
