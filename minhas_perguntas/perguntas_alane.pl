% ==============================================================================
% Rascunho local das 8 perguntas da Alane (Papel B)
% Pasta ignorada pelo Git (.gitignore) - nao vai para o GitHub nos commits.
%
% Formato: pergunta(ID, Nivel, TemaID, Enunciado, [A1, A2, A3, A4], CorretaIdx).
% Nivel:  1 = Facil | 2 = Medio | 3 = Dificil | 4 = Milhao
% TemaID: 1 = Computacao/Logica | 2 = Ciencia | 3 = Historia | 4 = Cultura Geral
% Cota Papel B: 2 Faceis, 3 Medias, 2 Dificeis, 1 Milhao (2 de cada tema)
% Nota: IDs provisorios 1..8 (ajustar para 1..24 na consolidacao com o grupo).
% ==============================================================================

% --- Nivel 1: Facil (2 perguntas) ---
pergunta(1, 1, 1,
    'Qual estrutura de dados segue o principio LIFO (ultimo a entrar, primeiro a sair)?',
    ['Fila (Queue)', 'Pilha (Stack)', 'Lista Ligada', 'Arvore Binaria'],
    2).

pergunta(2, 1, 2,
    'Qual gas e absorvido da atmosfera pelas plantas como materia-prima principal da fotossintese?',
    ['Oxigenio', 'Nitrogenio', 'Dioxido de carbono', 'Hidrogenio'],
    3).

% --- Nivel 2: Medio (3 perguntas) ---
pergunta(3, 2, 2,
    'Qual organela celular e a principal responsavel pela producao de ATP na respiracao aerobica?',
    ['Ribossomo', 'Complexo de Golgi', 'Mitocondria', 'Lisossomo'],
    3).

pergunta(4, 2, 3,
    'Em que ano foi assinada a Lei Aurea, que aboliu formalmente a escravidao no Brasil?',
    ['1822', '1888', '1889', '1891'],
    2).

pergunta(5, 2, 4,
    'Qual pais e tradicionalmente conhecido como a Terra do Sol Nascente?',
    ['China', 'Coreia do Sul', 'Tailandia', 'Japao'],
    4).

% --- Nivel 3: Dificil (2 perguntas) ---
pergunta(6, 3, 1,
    'Em Prolog, qual operador realiza a unificacao entre dois termos?',
    ['=', ':=', '==', 'is'],
    1).

pergunta(7, 3, 3,
    'Qual tratado, assinado em 1494, dividiu as terras fora da Europa entre Portugal e Espanha?',
    ['Tratado de Madri', 'Tratado de Tordesilhas', 'Tratado de Utrecht', 'Tratado de Versalhes'],
    2).

% --- Nivel 4: Milhao (1 pergunta) ---
pergunta(8, 4, 4,
    'Quem escreveu o romance brasileiro Grande Sertao: Veredas, publicado em 1956?',
    ['Graciliano Ramos', 'Machado de Assis', 'Jorge Amado', 'Joao Guimaraes Rosa'],
    4).
