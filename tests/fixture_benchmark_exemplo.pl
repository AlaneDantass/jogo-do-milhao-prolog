% ==============================================================================
% fixture_benchmark_exemplo.pl - DADOS DE EXEMPLO do benchmark (Papel B)
% ==============================================================================
% NAO SAO MEDICOES. Nao use estes numeros no relatorio nem nos slides.
%
% Serve so para a tela de Benchmark ter o que mostrar enquanto o benchmark.pl
% da Laura (Papel C) nao existe (docs/arquitetura.md secao 13.5). Quando o
% benchmark.pl existir e exportar executar_benchmark/1, o servidor usa os
% dados dela e ignora este arquivo (campo "fonte": "real").
%
% Mesmas 2 assinaturas propostas a Laura (arquitetura secao 2.4), para servir
% de modelo executavel do contrato:
%   executar_benchmark(-Linhas)
%     Linhas = [linha(Cenario, Metodo, Inferencias, TempoMs, Resultado), ...]
%   benchmark_limite_s(-Segundos)
% Numeros = marcadores do guia (docs/design-guide.md secao 6.12).
% ==============================================================================

:- module(benchmark_exemplo, [
    executar_benchmark/1,
    benchmark_limite_s/1
]).

benchmark_limite_s(60).

% Espera ~1,5 s para o estado "Carregando" da tela aparecer.
executar_benchmark(Linhas) :-
    sleep(1.5),
    Linhas = [
        linha(partida_valida,       clpfd,                12345,     8, solucao),
        linha(partida_valida,       generate_and_test,  9876543,  4210, solucao),
        linha(restricao_impossivel, clpfd,                  321,     1, falha_detectada),
        linha(restricao_impossivel, generate_and_test,     null, 60000, tempo_esgotado)
    ].
