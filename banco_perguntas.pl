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
% PERGUNTAS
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
    'Em que ano ocorreu a Proclamação da República no Brasil?',
    ['1822', '1888', '1889', '1930'],
    3).

% [ID 4 | Medio | Historia]
% Gabarito: [2] Tratado de Tordesilhas
pergunta(4, 2, 3,
    'Qual tratado assinado em 1494 dividiu as terras descobertas fora da Europa entre Portugal e Espanha?',
    ['Tratado de Versalhes', 'Tratado de Tordesilhas', 'Tratado de Madri', 'Tratado de Utrecht'],
    2).

% [ID 5 | Facil | Cultura Geral]
% Gabarito: [2] O Auto da Compadecida
pergunta(5, 1, 4,
    'Qual destas obras literárias foi escrita pelo autor paraibano Ariano Suassuna?',
    ['Vidas Secas', 'O Auto da Compadecida', 'Grande Sertao: Veredas', 'Morte e Vida Severina'],
    2).

% [ID 6 | Milhao | Computacao/Logica]
% Gabarito: [1] Algoritmo de Unificacao de Robinson
pergunta(6, 4, 1,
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

% [ID 9 | Facil | Cultura Geral]
% Gabarito: [4] Minecraft
pergunta(9, 1, 4,
    'Qual é o jogo de videogame mais vendido da história?',
    ['Grand Theft Auto V', 'Super Mario Bros.', 'Fortnite', 'Minecraft'],
    4).

% [ID 10 | Facil | Computacao/Logica]
% Gabarito: [2] Pilha (Stack)
pergunta(10, 1, 1,
    'Qual estrutura de dados segue o princípio LIFO (último a entrar, primeiro a sair)?',
    ['Fila (Queue)', 'Pilha (Stack)', 'Árvore binária', 'Grafo'],
    2).

% [ID 11 | Facil | Ciencia]
% Gabarito: [3] Dióxido de carbono
pergunta(11, 1, 2,
    'Qual gás é absorvido da atmosfera pelas plantas como matéria-prima principal da fotossíntese?',
    ['Oxigênio', 'Nitrogênio', 'Dióxido de carbono', 'Hidrogênio'],
    3).

% [ID 12 | Medio | Ciencia]
% Gabarito: [3] Mitocôndria
pergunta(12, 2, 2,
    'Qual organela celular é a principal responsável pela produção de ATP na respiração aeróbica?',
    ['Ribossomo', 'Núcleo', 'Mitocôndria', 'Lisossomo'],
    3).

% [ID 13 | Medio | Cultura Geral]
% Gabarito: [4] Japão
pergunta(13, 2, 4,
    'Qual país é tradicionalmente conhecido como a Terra do Sol Nascente?',
    ['Coreia do Sul', 'China', 'Tailândia', 'Japão'],
    4).

% [ID 14 | Medio | Computacao/Logica]
% Gabarito: [1] =
pergunta(14, 2, 1,
    'Em Prolog, qual operador realiza a unificação entre dois termos?',
    ['=', '==', '=:=', 'is'],
    1).

% [ID 15 | Dificil | Historia]
% Gabarito: [3] Liga das Nações
pergunta(15, 3, 3,
    'Qual foi a união de países criada depois da Primeira Guerra Mundial?',
    ['Organização das Nações Unidas', 'Pacto de Varsóvia', 'Liga das Nações', 'Tríplice Aliança'],
    3).

% [ID 16 | Milhao | Cultura Geral]
% Gabarito: [4] João Guimarães Rosa
pergunta(16, 4, 4,
    'Quem escreveu o romance brasileiro Grande Sertão: Veredas, publicado em 1956?',
    ['Machado de Assis', 'Graciliano Ramos', 'Clarice Lispector', 'João Guimarães Rosa'],
    4).

% [ID 17 | Dificil | Ciencia]
% Gabarito: [3] 32
pergunta(17, 3, 2,
    'Quantos dentes tem um ser humano adulto com a dentição completa?',
    ['28', '30', '32', '36'],
    3).

% [ID 18 | Medio | Ciencia]
% Gabarito: [2] 206
pergunta(18, 2, 2,
    'Quantos ossos tem o corpo de um ser humano adulto?',
    ['198', '206', '212', '224'],
    2).

% [ID 19 | Medio | Cultura Geral]
% Gabarito: [3] Wile E. Coyote
pergunta(19, 2, 4,
    'Qual é o nome inteiro do Coiote, personagem dos Looney Tunes?',
    ['Wilbur E. Coyote', 'Willy Coyote Jr.', 'Wile E. Coyote', 'Wally Coyote'],
    3).

% [ID 20 | Medio | Historia]
% Gabarito: [2] 1888
pergunta(20, 2, 3,
    'Em que ano foi assinada a Lei Áurea, que aboliu formalmente a escravidão no Brasil?',
    ['1822', '1888', '1889', '1891'],
    2).

% [ID 21 | Dificil | Computacao/Logica]
% Gabarito: [3] Avalia os dois operandos e resulta no segundo
pergunta(21, 3, 1,
    'O que o operador "," faz em C?',
    ['Avalia só o primeiro operando e ignora o segundo', 'Compara se os dois operandos são iguais', 'Avalia os dois operandos e resulta no segundo', 'Avalia os dois operandos e resulta no primeiro'],
    3).

% [ID 22 | Medio | Computacao/Logica]
% Gabarito: [4] Do café Java
pergunta(22, 2, 1,
    'Qual é a origem do nome da linguagem Java?',
    ['Das iniciais dos nomes dos criadores', 'De um personagem de ficção científica', 'Do nome da empresa que a criou', 'Do café Java'],
    4).

% [ID 23 | Milhao | Historia]
% Gabarito: [2] É mais fácil uma cobra fumar do que o Brasil entrar na Guerra
pergunta(23, 4, 3,
    'Qual era o ditado popular sobre se o Brasil se envolveria na Segunda Guerra Mundial?',
    ['É mais fácil um elefante voar do que o Brasil entrar na Guerra', 'É mais fácil uma cobra fumar do que o Brasil entrar na Guerra', 'É mais fácil chover no sertão do que o Brasil entrar na Guerra', 'O Brasil só entra na Guerra quando o café acabar'],
    2).

% [ID 24 | Facil | Historia]
% Gabarito: [1] Arena e MDB
pergunta(24, 1, 3,
    'Quais eram os nomes dos dois únicos partidos permitidos na Ditadura Civil-Militar?',
    ['Arena e MDB', 'PT e PSDB', 'UDN e PSD', 'PMDB e PFL'],
    1).

% ------------------------------------------------------------------------------
% TABELA DE GABARITO (Predicado gabarito/3 e Consulta Rapida)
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
gabarito(9, 4, 'Minecraft').
gabarito(10, 2, 'Pilha (Stack)').
gabarito(11, 3, 'Dióxido de carbono').
gabarito(12, 3, 'Mitocôndria').
gabarito(13, 4, 'Japão').
gabarito(14, 1, '=').
gabarito(15, 3, 'Liga das Nações').
gabarito(16, 4, 'João Guimarães Rosa').
gabarito(17, 3, '32').
gabarito(18, 2, '206').
gabarito(19, 3, 'Wile E. Coyote').
gabarito(20, 2, '1888').
gabarito(21, 3, 'Avalia os dois operandos e resulta no segundo').
gabarito(22, 4, 'Do café Java').
gabarito(23, 2, 'É mais fácil uma cobra fumar do que o Brasil entrar na Guerra').
gabarito(24, 1, 'Arena e MDB').
