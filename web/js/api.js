// =============================================================================
// api.js — uma função por rota de docs/arquitetura.md §2.2.
// Converte qualquer falha em ErroApi {codigo, mensagem, status, dados}.
// Não desenha tela.
// =============================================================================

const TEMPO_LIMITE_MS = 10000;
// O benchmark real leva até ~30 s (4 cenários, limite de 10 s por execução):
// limite próprio, só nesta rota (arquitetura §2.4.8).
const TEMPO_LIMITE_BENCHMARK_MS = 90000;

export const MENSAGEM_SEM_SERVIDOR =
  "Não consegui falar com o servidor Prolog. Confira se main.pl está rodando e tente de novo.";

export class ErroApi extends Error {
  constructor(codigo, mensagem, status = 0, dados = {}) {
    super(mensagem);
    this.codigo = codigo;
    this.status = status;
    this.dados = dados;
  }
}

async function chamar(metodo, caminho, corpo, limiteMs = TEMPO_LIMITE_MS) {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), limiteMs);
  let resposta;
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers: corpo === undefined ? {} : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
      cache: "no-store",
    });
  } catch {
    throw new ErroApi("sem_conexao", MENSAGEM_SEM_SERVIDOR);
  } finally {
    clearTimeout(relogio);
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    dados = null;
  }
  if (resposta.ok && dados) return dados;

  const erro = dados && dados.erro ? dados.erro : {};
  throw new ErroApi(
    erro.codigo || "erro_interno",
    erro.mensagem || "Erro inesperado do servidor.",
    resposta.status,
    erro,
  );
}

const acao = (rota) => (partidaId, rodada, extra = {}) =>
  chamar("POST", `/api/partida/${rota}`, { partida_id: partidaId, rodada, ...extra });

export const saude = () => chamar("GET", "/api/saude");
export const novaPartida = (seed) =>
  chamar("POST", "/api/partida/nova", seed === undefined ? {} : { seed });
export const estado = (partidaId) =>
  chamar("GET", `/api/partida/estado?partida_id=${encodeURIComponent(partidaId)}`);
export const responder = (partidaId, rodada, alternativa) =>
  acao("responder")(partidaId, rodada, { alternativa });
export const pular = acao("pular");
export const cartas = acao("cartas");
export const parar = acao("parar");
export const trilhaDaPartida = (partidaId) =>
  chamar("GET", `/api/trilha?partida_id=${encodeURIComponent(partidaId)}`);
export const trilhaPorSeed = (seed) =>
  chamar("GET", seed === undefined ? "/api/trilha" : `/api/trilha?seed=${encodeURIComponent(seed)}`);
export const benchmark = () => chamar("GET", "/api/benchmark");
export const rodarBenchmark = () =>
  chamar("POST", "/api/benchmark/rodar", {}, TEMPO_LIMITE_BENCHMARK_MS);
