# Jogo do Milhão em Prolog (CLP/FD)

Projeto da Unidade III da disciplina **Lógica Aplicada à Computação (`GDCOC0079` — UFPB / CI)** — Grupo 6 (Alane, Kalebe e Laura).

## Visão Geral
Implementação do **Jogo do Milhão** em **SWI-Prolog** utilizando **Constraint Programming (`library(clpfd)`)** para:
- Gerar partidas balanceadas de 10 rodadas (unicidade, escalada de dificuldade, anti-repetição adjacente e balanceamento global de temas).
- Recalcular dinamicamente perguntas substitutas ao acionar **Pular** (re-solving CSP).
- Eliminar alternativas incorretas via restrição na ajuda das **Cartas**.
- Comparar empiricamente **CLP(FD)** vs. **Generate-and-Test** (Prolog puro).

## Documentação
- Planejamento completo: [PLANEJAMENTO.md](PLANEJAMENTO.md) (versão PDF: [PLANEJAMENTO.pdf](PLANEJAMENTO.pdf))

## Prazos
- **05/12/2026:** Entrega do Trabalho Escrito no SIGAA (meta interna: **03/12/2026**).
- **09/12/2026:** Apresentação presencial (meta interna de slides/ensaio: **07/12/2026**).
