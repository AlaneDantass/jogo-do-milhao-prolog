# Jogo do Milhão (SWI-Prolog): imagem para o Render.
# Versão fixa = a mesma testada localmente (swipl 11.0.0).
FROM swipl:11.0.0

WORKDIR /app
COPY banco_perguntas.pl benchmark.pl csp_solver.pl demo_solver.pl motor_jogo.pl main.pl ./
COPY minhas_perguntas ./minhas_perguntas
COPY tests/fixture_banco_teste.pl ./tests/fixture_banco_teste.pl
COPY web ./web

# O Render define PORT; main.pl lê a variável. 0.0.0.0 é necessário em nuvem.
# O estado das partidas fica em memória: rode só 1 instância.
EXPOSE 10000
CMD ["swipl", "main.pl", "--host=0.0.0.0"]
