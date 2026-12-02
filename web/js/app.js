// =============================================================================
// app.js — máquina de telas do Jogo do Milhão (Lote 3).
// Desenha só a partir do Estado JSON do servidor (arquitetura §3); não decide
// regra de jogo. Telas: Início, Carregando, Pergunta (confirmação, acerto,
// erro) e Fim. Foco e anúncios seguem o guia §9.4.
// =============================================================================
import * as api from "./api.js";

const CHAVE_PARTIDA = "milhao.partida_id";
const $ = (id) => document.getElementById(id);

let atual = null;          // Estado mostrado na tela
let pendente = null;       // Estado devolvido pelo responder (próxima tela)
let tentarDeNovo = null;   // ação do botão "Tentar de novo"
let relogioLento = null;
let escolhaPorPonteiro = false;

// ---------- utilitários ----------
const reais = (v) => `R$ ${Number(v).toLocaleString("pt-BR")}`;

function anunciar(texto) {
  const regiao = $("anuncio");
  regiao.textContent = "";
  setTimeout(() => { regiao.textContent = texto; }, 60);
}

function mostrarTela(nome) {
  document.querySelectorAll(".tela").forEach((t) => { t.hidden = t.id !== `tela-${nome}`; });
}

function el(tag, classe, texto) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texto !== undefined) n.textContent = texto;
  return n;
}

const guardarPartida = (id) => sessionStorage.setItem(CHAVE_PARTIDA, id);
const partidaGuardada = () => sessionStorage.getItem(CHAVE_PARTIDA);
const esquecerPartida = () => sessionStorage.removeItem(CHAVE_PARTIDA);

// ---------- Início ----------
function mostrarInicio(aviso) {
  mostrarTela("inicio");
  $("inicio-aviso").hidden = !aviso;
  $("inicio-aviso-texto").textContent = aviso || "";
  $("btn-jogar").focus();
}

// ---------- Carregando ----------
function mostrarCarregando(titulo, anuncio) {
  mostrarTela("carregando");
  $("carregando-titulo").textContent = titulo;
  $("carregando-status").setAttribute("aria-busy", "true");
  $("carregando-lento").hidden = true;
  $("carregando-erro").hidden = true;
  clearTimeout(relogioLento);
  relogioLento = setTimeout(() => { $("carregando-lento").hidden = false; }, 5000);
  $("carregando-titulo").focus();
  anunciar(anuncio);
}

function falhaCarregando(erro) {
  clearTimeout(relogioLento);
  $("carregando-status").setAttribute("aria-busy", "false");
  $("carregando-lento").hidden = true;
  $("carregando-erro-texto").textContent = erro.mensagem || erro.message;
  $("carregando-erro").hidden = false;
  $("btn-tentar").focus();
}

async function jogar() {
  esquecerPartida();
  tentarDeNovo = jogar;
  mostrarCarregando("Montando a partida com o solver CLP(FD)…", "Montando a partida.");
  try {
    const { estado } = await api.novaPartida();
    clearTimeout(relogioLento);
    guardarPartida(estado.partida_id);
    desenharEstado(estado);
  } catch (erro) {
    falhaCarregando(erro);
  }
}

async function retomar(id) {
  tentarDeNovo = () => retomar(id);
  mostrarCarregando("Carregando a partida…", "Carregando a partida.");
  try {
    const { estado } = await api.estado(id);
    clearTimeout(relogioLento);
    desenharEstado(estado);
  } catch (erro) {
    if (erro.codigo === "partida_inexistente") {
      clearTimeout(relogioLento);
      esquecerPartida();
      mostrarInicio("Partida não encontrada. Jogar de novo?");
    } else {
      falhaCarregando(erro);
    }
  }
}

// ---------- Estado → tela ----------
function desenharEstado(estado) {
  atual = estado;
  pendente = null;
  if (estado.status === "em_andamento") desenharPergunta(estado);
  else mostrarFim(estado);
}

function desenharPergunta(e) {
  mostrarTela("jogo");
  const p = e.pergunta;
  $("legenda-rodada").textContent =
    `Rodada ${e.rodada} de ${e.total_rodadas} · ${e.nivel.nome} · ${e.tema.nome ?? ""}`;
  $("risco").innerHTML = "";
  $("risco").append(
    "Se acertar: ", el("strong", "", reais(e.valores.acertar)),
    " · Se parar: ", el("strong", "", reais(e.valores.parar)),
    " · Se errar: ", el("strong", "", reais(e.valores.errar)),
  );

  const enunciado = p.cadastrada ? p.enunciado : `Pergunta ID ${p.id} não cadastrada`;
  $("enunciado").textContent = enunciado;
  $("aviso-nao-cadastrada").hidden = p.cadastrada;
  $("aviso-nao-cadastrada").textContent = p.cadastrada ? "" :
    `A pergunta ID ${p.id} ainda não está no banco (${e.banco.cadastradas} de ${e.banco.esperadas} cadastradas). Você pode pular ou parar.`;

  const caixa = $("alternativas");
  caixa.innerHTML = "";
  p.alternativas.forEach((alt) => caixa.append(criarAlternativa(alt)));

  $("barra-confirmacao").hidden = true;
  $("feedback").hidden = true;
  $("erro-jogo").hidden = true;
  $("btn-parar").textContent = e.valores.parar > 0 ? `Parar com ${reais(e.valores.parar)}` : "Parar sem prêmio";
  desenharEscada(e);

  $("enunciado").focus();
  anunciar(`Rodada ${e.rodada} de ${e.total_rodadas}, nível ${e.nivel.nome}, tema ${e.tema.nome ?? ""}, ` +
           `valendo ${reais(e.valores.acertar)}. ${enunciado}`);
}

function criarAlternativa(alt) {
  const rotulo = el("label", "alternativa");
  rotulo.dataset.indice = alt.indice;
  const radio = el("input");
  radio.type = "radio";
  radio.name = "alternativa";
  radio.value = alt.indice;
  const marca = el("span", "alt-marca");
  if (alt.eliminada) {
    rotulo.classList.add("eliminada", "travada");
    radio.disabled = true;
    marca.textContent = "Eliminada";
  }
  rotulo.append(radio, el("span", "alt-num", String(alt.indice)), el("span", "alt-texto", alt.texto), marca);
  return rotulo;
}

function desenharEscada(e) {
  const lista = $("lista-escada");
  lista.innerHTML = "";
  [...e.escada].sort((a, b) => b.rodada - a.rodada).forEach((d) => {
    const li = el("li", `degrau ${d.situacao}`);
    if (d.rodada === e.total_rodadas) {
      li.classList.add("degrau-milhao");
    }
    const inicio = d.situacao === "concluida" ? "✓" : d.situacao === "atual" ? "▶" : "";
    li.append(
      el("span", "degrau-marca", inicio),
      el("span", "degrau-num", String(d.rodada)),
      el("span", "degrau-valor", reais(d.acertar)),
      el("span", "degrau-marca", d.situacao === "atual" ? "◀" : ""),
    );
    li.querySelectorAll(".degrau-marca").forEach((m) => m.setAttribute("aria-hidden", "true"));
    if (d.situacao === "concluida") li.append(el("span", "so-leitor", ", concluída"));
    if (d.situacao === "atual") li.setAttribute("aria-current", "step");
    if (d.rodada === e.total_rodadas) li.prepend(el("span", "rotulo-milhao", "Milhão"));
    lista.append(li);
  });
  const degrau = e.escada.find((d) => d.rodada === e.rodada);
  $("escada-resumo").textContent = `Rodada ${e.rodada}/${e.total_rodadas} · ${reais(degrau.acertar)}`;
}

// ---------- Confirmação (guia §6.4) ----------
function escolhida() {
  const r = document.querySelector('input[name="alternativa"]:checked');
  return r ? Number(r.value) : null;
}

function textoAlternativa(indice) {
  const alt = atual.pergunta.alternativas.find((a) => a.indice === indice);
  return alt ? alt.texto : "";
}

function mostrarConfirmacao(indice) {
  const texto = textoAlternativa(indice);
  const p = $("confirmacao-texto");
  p.innerHTML = "";
  p.append("Confirmar a resposta ", el("strong", "", `${indice} — ${texto}`), "?");
  $("barra-confirmacao").hidden = false;
  $("erro-jogo").hidden = true;
  if (escolhaPorPonteiro) $("btn-confirmar").focus();
  anunciar(`Confirmar a resposta ${indice}, ${texto}?`);
}

function mudar() {
  const indice = escolhida();
  $("barra-confirmacao").hidden = true;
  document.querySelectorAll('input[name="alternativa"]').forEach((r) => { r.checked = false; });
  const alvo = document.querySelector(`input[name="alternativa"][value="${indice}"]`)
            || document.querySelector('input[name="alternativa"]:not(:disabled)');
  if (alvo) alvo.focus();
}

function travarAlternativas(travar) {
  document.querySelectorAll(".alternativa").forEach((rotulo) => {
    if (rotulo.classList.contains("eliminada")) return;
    rotulo.classList.toggle("travada", travar);
    rotulo.querySelector("input").disabled = travar;
  });
}

function botoesConfirmacao(ativos) {
  $("btn-confirmar").disabled = !ativos;
  $("btn-mudar").disabled = !ativos;
  $("btn-confirmar").textContent = ativos ? "Confirmar" : "Aguarde…";
}

async function confirmar() {
  const indice = escolhida();
  if (indice === null) return;
  botoesConfirmacao(false);
  travarAlternativas(true);
  try {
    const resposta = await api.responder(atual.partida_id, atual.rodada, indice);
    mostrarResultado(resposta);
  } catch (erro) {
    await falhaNoJogo(erro);
  } finally {
    botoesConfirmacao(true);
  }
}

async function falhaNoJogo(erro) {
  if (erro.codigo === "rodada_fora_de_ordem" || erro.codigo === "partida_encerrada") {
    await retomar(atual.partida_id);
    return;
  }
  if (erro.codigo === "partida_inexistente") {
    esquecerPartida();
    mostrarInicio("Partida não encontrada. Jogar de novo?");
    return;
  }
  travarAlternativas(false);
  const r = document.querySelector('input[name="alternativa"]:checked');
  if (r) r.disabled = false;
  $("erro-jogo-texto").textContent = erro.mensagem || erro.message;
  $("erro-jogo").hidden = false;
}

// ---------- Acerto e erro (guia §6.5, §6.6) ----------
function mostrarResultado({ estado, resultado }) {
  pendente = estado;
  $("barra-confirmacao").hidden = true;
  const acertou = resultado.tipo === "acerto";

  document.querySelectorAll(".alternativa").forEach((rotulo) => {
    const indice = Number(rotulo.dataset.indice);
    const radio = rotulo.querySelector("input");
    radio.checked = false;
    radio.disabled = true;
    rotulo.classList.add("travada");
    const marca = rotulo.querySelector(".alt-marca");
    if (indice === resultado.correta) {
      rotulo.classList.add("correta");
      marca.textContent = acertou ? "✓ Correta" : "✓ Resposta correta";
    } else if (indice === resultado.escolhida) {
      rotulo.classList.add("errada");
      marca.textContent = "✗ Sua resposta";
    } else if (!rotulo.classList.contains("eliminada")) {
      rotulo.classList.add("desabilitada");
    }
  });

  const faixa = $("feedback");
  const texto = $("feedback-texto");
  texto.innerHTML = "";
  faixa.classList.toggle("faixa-acerto", acertou);
  faixa.classList.toggle("faixa-erro", !acertou);
  $("feedback-icone").textContent = acertou ? "✓" : "✗";
  let anuncio;
  if (acertou) {
    const ganhou = estado.status === "ganhou";
    texto.append(el("strong", "", "Correta!"),
      ganhou ? ` Você ganhou ${reais(resultado.valor)}.` : ` Você agora tem ${reais(resultado.valor)}.`);
    $("btn-continuar").textContent = ganhou ? "Ver resultado" : "Próxima pergunta";
    anuncio = ganhou ? `Correta! Você ganhou ${reais(resultado.valor)}.`
                     : `Correta! Você agora tem ${reais(resultado.valor)}.`;
    desenharEscada(estado);
  } else {
    texto.append(el("strong", "", "Não foi dessa vez."),
      ` A resposta certa era ${resultado.correta} — ${resultado.correta_texto}. Você leva ${reais(resultado.valor)}.`);
    $("btn-continuar").textContent = "Ver resultado";
    anuncio = `Errada. A resposta certa era ${resultado.correta}, ${resultado.correta_texto}. ` +
              `Você leva ${reais(resultado.valor)}.`;
  }
  faixa.hidden = false;
  $("btn-continuar").focus();
  anunciar(anuncio);
}

// ---------- Fim de jogo (guia §6.10) ----------
function mostrarFim(e) {
  mostrarTela("fim");
  const f = e.fim;
  const titulos = {
    ganhou: "Você ganhou o milhão!",
    errou: `Fim de jogo na rodada ${f.rodada}`,
    parou: `Você parou na rodada ${f.rodada}`,
  };
  const titulo = titulos[f.tipo] || "Fim de jogo";
  $("fim-titulo").textContent = titulo;
  $("fim-valor").textContent = reais(f.valor);
  $("fim-valor").classList.toggle("ouro", f.tipo === "ganhou");
  $("fim-resumo").textContent =
    `Acertos: ${f.acertos} de ${e.total_rodadas} · Pulos usados: ${f.pulos_usados} de ${e.pulos.total}`;
  const n = f.cartas.eliminadas;
  $("fim-cartas").textContent = f.cartas.usadas
    ? `Cartas: usadas (${n} ${n === 1 ? "eliminada" : "eliminadas"})`
    : "Cartas: não usadas";
  $("fim-titulo").focus();
  anunciar(`${titulo}. Você leva ${reais(f.valor)}.`);
}

// ---------- Eventos ----------
function ligarEventos() {
  $("btn-jogar").addEventListener("click", jogar);
  $("btn-jogar-novo").addEventListener("click", jogar);
  $("btn-tentar").addEventListener("click", () => tentarDeNovo && tentarDeNovo());
  $("btn-voltar-inicio").addEventListener("click", () => {
    clearTimeout(relogioLento);
    mostrarInicio();
  });

  const grupo = $("grupo-alternativas");
  grupo.addEventListener("pointerdown", () => { escolhaPorPonteiro = true; });
  grupo.addEventListener("keydown", () => { escolhaPorPonteiro = false; });
  grupo.addEventListener("change", (ev) => {
    if (ev.target.name === "alternativa") mostrarConfirmacao(Number(ev.target.value));
  });
  $("form-resposta").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (escolhida() !== null && !$("barra-confirmacao").hidden) $("btn-confirmar").focus();
  });

  $("btn-confirmar").addEventListener("click", confirmar);
  $("btn-mudar").addEventListener("click", mudar);
  $("btn-continuar").addEventListener("click", () => { if (pendente) desenharEstado(pendente); });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !$("barra-confirmacao").hidden && !$("btn-mudar").disabled) {
      ev.preventDefault();
      mudar();
    }
  });

  $("btn-ver-escada").addEventListener("click", () => {
    const aberta = document.querySelector(".escada").classList.toggle("aberta");
    $("btn-ver-escada").setAttribute("aria-expanded", String(aberta));
    $("btn-ver-escada").textContent = aberta ? "Esconder escada" : "Ver escada";
  });
}

// ---------- Início da página: retoma a partida guardada (F5) ----------
ligarEventos();
const guardada = partidaGuardada();
if (guardada) retomar(guardada);
else mostrarInicio();
