% ==============================================================================
% fixture_benchmark_exemplo.pl - DADOS DE EXEMPLO do benchmark (Papel B)
% ==============================================================================
% NAO SAO MEDICOES. Nao use estes numeros no relatorio nem nos slides.
%
% Serve so para a tela de Benchmark ter o que mostrar quando o benchmark.pl
% nao existe (docs/arquitetura.md secao 13.5). Com benchmark.pl presente, o
% servidor usa as medicoes reais e ignora este arquivo (campo "fonte": "real").
%
% Mesmo contrato do benchmark.pl (arquitetura secao 2.4.5, revisao 3), para
% servir de modelo executavel:
%   executar_benchmark(-Linhas)
%     Linhas = [linha(Cenario, Metodo, RodadasLivres, Inferencias, TempoMs,
%                     Resultado), ...]   (8 linhas, ordem da secao 2.4.2)
%   benchmark_limite_s(-Segundos)
%   trilha_referencia(-Trilha)
% Numeros = marcadores redondos, sem relacao com medicao nenhuma.
% ==============================================================================

:- module(benchmark_exemplo, [
    executar_benchmark/1,
    benchmark_limite_s/1,
    trilha_referencia/1
]).

benchmark_limite_s(10).

% Trilha de exemplo (a do banco de teste com seed 1), so para o campo
% "referencia" do JSON ter o mesmo formato do real.
trilha_referencia([2, 10, 9, 4, 13, 11, 23, 6, 22, 16]).

% Espera ~1,5 s para o estado "Carregando" da tela aparecer.
executar_benchmark(Linhas) :-
    sleep(1.5),
    Linhas = [
        linha(partida_valida,       clpfd,              4,     12345,     8.0, solucao),
        linha(partida_valida,       generate_and_test,  4,   9876543,  4210.0, solucao),
        linha(partida_valida,       clpfd,             10,     23456,    15.0, solucao),
        linha(partida_valida,       generate_and_test, 10,  99999999, 10000.0, tempo_esgotado),
        linha(restricao_impossivel, clpfd,              4,       321,     1.0, falha_detectada),
        linha(restricao_impossivel, generate_and_test,  4,   7654321,  3500.0, falha_detectada),
        linha(restricao_impossivel, clpfd,             10,       432,     1.0, falha_detectada),
        linha(restricao_impossivel, generate_and_test, 10,  88888888, 10000.0, tempo_esgotado)
    ].
