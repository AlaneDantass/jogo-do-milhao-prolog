// =============================================================================
// app.js — máquina de telas do Jogo do Milhão.
// Desenha só a partir do Estado JSON do servidor (arquitetura §3); não decide
// regra de jogo: botões habilitados vêm de pulos.permitido e cartas.permitido.
// Telas: Início, Carregando, Pergunta (confirmação, acerto, erro, ajudas,
// Parar), Fim, Inspeção e Benchmark. Foco e anúncios seguem o guia §9.4.
// =============================================================================
import * as api from "./api.js";
import { ligarTeclado } from "./teclado.js";
import { iniciarAnimacoes } from "./animacoes.js";

const CHAVE_PARTIDA = "milhao.partida_id";
const $ = (id) => document.getElementById(id);

let atual = null;          // Estado mostrado na tela
let pendente = null;       // Estado devolvido pelo responder (próxima tela)
let tentarDeNovo = null;   // ação do botão "Tentar de novo"
let relogioLento = null;
let focarConfirmar = false; // clique ou atalho 1–4 levam o foco ao Confirmar
let modoAcoes = "normal";  // normal | confirmando | feedback | ocupado

const MOTIVO_PULO = {
  rodada_10: "Não é possível pular a pergunta do milhão",
  sem_pulos: "Sem pulos restantes",
  recusado_nesta_rodada: "Sem substituta válida nesta rodada",
};
const MOTIVO_CARTAS = {
  ja_usadas: "Já usadas nesta partida",
  pergunta_nao_cadastrada: "Pergunta não cadastrada no banco",
};

// ---------- utilitários ----------
const reais = (v) => `R$ ${Number(v).toLocaleString("pt-BR")}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const restam = (n) => (n === 1 ? "Resta 1 pulo" : `Restam ${n} pulos`);
const listaHumana = (xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;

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

function motivo(elemento, texto) {
  elemento.textContent = texto || "";
  elemento.hidden = !texto;
}

const guardarPartida = (id) => sessionStorage.setItem(CHAVE_PARTIDA, id);
const partidaGuardada = () => sessionStorage.getItem(CHAVE_PARTIDA);
const esquecerPartida = () => sessionStorage.removeItem(CHAVE_PARTIDA);

function textoBanco(banco, longo) {
  if (banco.modo === "teste") {
    return longo ? "Banco de teste: perguntas fictícias. Os enunciados começam com [TESTE]."
                 : "Banco de teste: perguntas fictícias";
  }
  if (banco.parcial) {
    return longo
      ? `Banco com ${banco.cadastradas} de ${banco.esperadas} perguntas. As que faltam aparecem como não cadastradas; nelas você pode pular ou parar.`
      : `Banco com ${banco.cadastradas} de ${banco.esperadas} perguntas`;
  }
  return "";
}

// ---------- Início ----------
function mostrarInicio(aviso) {
  mostrarTela("inicio");
  $("inicio-aviso").hidden = !aviso;
  $("inicio-aviso-texto").textContent = aviso || "";
  $("btn-jogar").focus();
  atualizarBancoInicio();
}

async function atualizarBancoInicio() {
  try {
    const { banco } = await api.saude();
    const texto = textoBanco(banco, true);
    $("inicio-banco-texto").textContent = texto;
    $("inicio-banco").hidden = !texto;
  } catch {
    $("inicio-banco").hidden = true;
  }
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
function desenharEstado(estado, opcoes) {
  atual = estado;
  pendente = null;
  if (estado.status === "em_andamento") desenharPergunta(estado, opcoes);
  else mostrarFim(estado);
}

// opcoes: { notaPulo, foco: "enunciado" | "recusa" | "alternativa", anuncioAntes, anuncio }
function desenharPergunta(e, opcoes = {}) {
  mostrarTela("jogo");
  const p = e.pergunta;
  $("legenda-rodada").textContent =
    `Rodada ${e.rodada} de ${e.total_rodadas} · ${e.nivel.nome} · ${e.tema.nome ?? ""}`;
  const selo = textoBanco(e.banco, false);
  $("selo-banco").textContent = selo;
  $("selo-banco").hidden = !selo;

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

  desenharNotas(e, opcoes.notaPulo);
  $("barra-confirmacao").hidden = true;
  $("feedback").hidden = true;
  $("erro-jogo").hidden = true;
  modoAcoes = "normal";
  atualizarAcoes();
  desenharEscada(e);

  const anuncioPergunta = `Rodada ${e.rodada} de ${e.total_rodadas}, nível ${e.nivel.nome}, tema ${e.tema.nome ?? ""}, ` +
                          `valendo ${reais(e.valores.acertar)}. ${enunciado}`;
  const foco = opcoes.foco || "enunciado";
  if (foco === "recusa" && $("nota-recusa")) {
    $("nota-recusa").focus();
    anunciar("O solver recusou a troca: nenhuma pergunta respeita as regras desta rodada. " +
             `Seu pulo não foi gasto. ${restam(e.pulos.restantes)}.`);
  } else if (foco === "alternativa" && document.querySelector('input[name="alternativa"]:not(:disabled)')) {
    document.querySelector('input[name="alternativa"]:not(:disabled)').focus();
    anunciar(opcoes.anuncio || "");
  } else {
    $("enunciado").focus();
    anunciar((opcoes.anuncioAntes || "") + anuncioPergunta);
  }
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

// Notas da rodada: derivadas do Estado (recusa e Cartas) ou do último pulo.
function faixaInfo(id, icone, partes) {
  const faixa = el("div", "faixa faixa-info");
  faixa.id = id;
  faixa.tabIndex = -1;
  const p = el("p");
  partes.forEach((parte) => p.append(typeof parte === "string" ? parte : el("strong", "", parte.forte)));
  const ic = el("span", "faixa-icone", icone);
  ic.setAttribute("aria-hidden", "true");
  faixa.append(ic, p);
  return faixa;
}

function desenharNotas(e, notaPulo) {
  const caixa = $("notas");
  caixa.innerHTML = "";
  if (notaPulo) {
    caixa.append(faixaInfo("nota-pulo", "⇄",
      ["Pergunta trocada pelo solver: mesmo nível, tema diferente da anterior e da próxima."]));
  }
  if (e.pulos.bloqueio === "recusado_nesta_rodada") {
    caixa.append(faixaInfo("nota-recusa", "⊘", [
      { forte: "O solver CLP(FD) recusou a troca." },
      " Nenhuma pergunta do banco respeita as regras desta rodada (mesmo nível, sem repetir, " +
      "tema diferente da anterior e da próxima, no máximo 3 por tema). Seu pulo ",
      { forte: "não" },
      ` foi gasto: você ainda tem ${e.pulos.restantes}.`,
    ]));
  }
  const c = e.cartas;
  if (c.rodada_uso === e.rodada && c.eliminadas.length > 0) {
    caixa.append(faixaInfo("nota-cartas", "♠", [
      "Você tirou ", { forte: plural(c.k, "carta", "cartas") }, ": ",
      { forte: plural(c.eliminadas.length, "alternativa errada eliminada", "alternativas erradas eliminadas") }, ".",
    ]));
  }
}

function desenharEscada(e) {
  const lista = $("lista-escada");
  lista.innerHTML = "";
  [...e.escada].sort((a, b) => b.rodada - a.rodada).forEach((d) => {
    const li = el("li", `degrau ${d.situacao}`);
    if (d.rodada === e.total_rodadas) li.classList.add("degrau-milhao");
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

// ---------- Ajudas e Parar: estado dos botões (guia §6.7 a §6.9, §7.4) ----------
function atualizarAcoes() {
  const e = atual;
  const p = e.pulos;
  const c = e.cartas;
  const bPular = $("btn-pular");
  const bCartas = $("btn-cartas");
  const bParar = $("btn-parar");

  $("pular-rotulo").textContent = "Pular";
  $("pular-marcas").textContent = "■".repeat(p.restantes) + "□".repeat(p.total - p.restantes);
  $("pular-contagem").textContent = plural(p.restantes, "restante", "restantes");
  bPular.setAttribute("aria-label", `Pular pergunta, ${p.restantes} de ${p.total} restantes`);
  bCartas.textContent = c.usos_restantes > 0 ? "Cartas · 1 uso" : "Cartas usadas";
  bCartas.setAttribute("aria-label",
    c.usos_restantes > 0 ? "Usar as Cartas, 1 uso disponível na partida" : "Cartas usadas");
  bParar.textContent = e.valores.parar > 0 ? `Parar com ${reais(e.valores.parar)}` : "Parar sem prêmio";

  let podePular = p.permitido;
  let podeCartas = c.permitido;
  let podeParar = e.status === "em_andamento";
  let motivoPular = MOTIVO_PULO[p.bloqueio] || "";
  let motivoCartas = MOTIVO_CARTAS[c.bloqueio] || "";
  let motivoGeral = "";

  if (modoAcoes === "confirmando") {
    if (podePular || podeCartas) motivoGeral = "Confirme ou mude a resposta antes de usar uma ajuda.";
    podePular = podeCartas = false;
  } else if (modoAcoes === "feedback") {
    podePular = podeCartas = podeParar = false;
    motivoPular = motivoCartas = "";
    motivoGeral = pendente && pendente.status === "em_andamento"
      ? "As ajudas e o Parar voltam na próxima pergunta." : "A partida terminou.";
  } else if (modoAcoes === "ocupado") {
    podePular = podeCartas = podeParar = false;
    motivoPular = motivoCartas = "";
  }
  bPular.disabled = !podePular;
  bCartas.disabled = !podeCartas;
  bParar.disabled = !podeParar;
  motivo($("motivo-pular"), motivoPular);
  motivo($("motivo-cartas"), motivoCartas);
  motivo($("motivo-acoes"), motivoGeral);
  // Com a barra Confirmar/Mudar aberta, Pular e Cartas já estão bloqueados:
  // a linha de ajudas sai da tela para a pergunta caber em 1280×720.
  document.querySelector(".acoes-jogo").hidden = !$("barra-confirmacao").hidden;
}

async function usarAjuda(tipo) {
  const botao = tipo === "pular" ? $("btn-pular") : $("btn-cartas");
  if (!atual || modoAcoes !== "normal" || botao.disabled) return;
  modoAcoes = "ocupado";
  atualizarAcoes();
  travarAlternativas(true);
  if (tipo === "pular") {
    $("pular-rotulo").textContent = "Aguarde…";
    botao.setAttribute("aria-label", "Aguarde");
  } else {
    botao.textContent = "Aguarde…";
    botao.setAttribute("aria-label", "Aguarde");
  }
  try {
    const resposta = await api[tipo](atual.partida_id, atual.rodada);
    aplicarAjuda(resposta);
  } catch (erro) {
    modoAcoes = "normal";
    travarAlternativas(false);
    atualizarAcoes();
    await falhaNoJogo(erro);
  }
}

function aplicarAjuda({ estado, resultado }) {
  if (resultado.tipo === "pulo_aceito") {
    desenharEstado(estado, {
      notaPulo: true,
      anuncioAntes: `Pergunta trocada. ${restam(resultado.pulos_restantes)}. `,
    });
  } else if (resultado.tipo === "pulo_recusado") {
    desenharEstado(estado, { foco: "recusa" });
  } else if (resultado.tipo === "cartas") {
    desenharEstado(estado, {
      foco: "alternativa",
      anuncio: `${plural(resultado.eliminadas.length, "alternativa eliminada", "alternativas eliminadas")}: ` +
               `${listaHumana(resultado.eliminadas)}.`,
    });
  }
}

// Parar: <dialog> modal (guia §6.9, §9.1). Foco inicial em "Continuar jogando".
let parando = false;

function abrirParar() {
  if (!atual || $("btn-parar").disabled) return;
  const valor = atual.valores.parar;
  const texto = $("parar-texto");
  texto.innerHTML = "";
  if (valor > 0) texto.append("Parar agora e levar ", el("strong", "", reais(valor)), "?");
  else texto.append("Parar agora sem prêmio?");
  $("btn-parar-confirmar").textContent = valor > 0 ? `Parar e levar ${reais(valor)}` : "Parar sem prêmio";
  $("btn-parar-confirmar").disabled = false;
  $("dialogo-parar").showModal();
  $("btn-continuar-jogando").focus();
}

async function confirmarParar() {
  parando = true;
  $("btn-parar-confirmar").disabled = true;
  $("btn-parar-confirmar").textContent = "Aguarde…";
  try {
    const { estado } = await api.parar(atual.partida_id, atual.rodada);
    $("dialogo-parar").close();
    desenharEstado(estado);
  } catch (erro) {
    $("dialogo-parar").close();
    await falhaNoJogo(erro);
  } finally {
    parando = false;
  }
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
  modoAcoes = "confirmando";
  atualizarAcoes();
  if (focarConfirmar) $("btn-confirmar").focus();
  anunciar(`Confirmar a resposta ${indice}, ${texto}?`);
}

function escolherPorTecla(indice) {
  if (modoAcoes !== "normal" && modoAcoes !== "confirmando") return false;
  const radio = document.querySelector(`input[name="alternativa"][value="${indice}"]`);
  if (!radio || radio.disabled) return false;
  radio.checked = true;
  focarConfirmar = true;
  mostrarConfirmacao(indice);
  return true;
}

function mudar() {
  if (modoAcoes !== "confirmando") return;
  const indice = escolhida();
  $("barra-confirmacao").hidden = true;
  document.querySelectorAll('input[name="alternativa"]').forEach((r) => { r.checked = false; });
  modoAcoes = "normal";
  atualizarAcoes();
  const alvo = document.querySelector(`input[name="alternativa"][value="${indice}"]:not(:disabled)`)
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
  if (indice === null || modoAcoes !== "confirmando") return;
  modoAcoes = "ocupado";
  atualizarAcoes();
  botoesConfirmacao(false);
  travarAlternativas(true);
  try {
    const resposta = await api.responder(atual.partida_id, atual.rodada, indice);
    mostrarResultado(resposta);
  } catch (erro) {
    modoAcoes = "confirmando";
    atualizarAcoes();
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
  $("erro-jogo-texto").textContent = erro.mensagem || erro.message;
  $("erro-jogo").hidden = false;
  // O botão clicado ficou desabilitado e perdeu o foco: sem isto, o próximo
  // Tab começaria do topo da página. Aqui o Tab segue a partir da faixa.
  $("erro-jogo").focus();
}

// ---------- Acerto e erro (guia §6.5, §6.6) ----------
function mostrarResultado({ estado, resultado }) {
  pendente = estado;
  modoAcoes = "feedback";
  $("barra-confirmacao").hidden = true;
  atualizarAcoes();
  const acertou = resultado.tipo === "acerto";
  // As notas da rodada (pulo, recusa, Cartas) ficam até a resposta (guia §6.7).
  $("notas").replaceChildren();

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

function continuar() {
  if (pendente) desenharEstado(pendente);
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

// ---------- Inspeção da Trilha (guia §6.11) ----------
async function abrirInspecao(partidaId) {
  tentarDeNovo = () => abrirInspecao(partidaId);
  mostrarCarregando("Montando a trilha com o solver CLP(FD)…", "Montando a trilha.");
  try {
    const trilha = partidaId ? await api.trilhaDaPartida(partidaId) : await api.trilhaPorSeed();
    clearTimeout(relogioLento);
    desenharTrilha(trilha);
  } catch (erro) {
    falhaCarregando(erro);
  }
}

function marcaRegra(ok, textoOk, textoFalha) {
  return ok ? el("span", "ok", `✓ ${textoOk}`) : el("span", "falha", `✗ ${textoFalha}`);
}

function textoPulos(linha) {
  const aceitos = linha.pulos.filter((p) => p.resultado === "aceito");
  const partes = aceitos.map((p, i) => {
    const destino = i + 1 < aceitos.length ? aceitos[i + 1].id_pulado : linha.id;
    return `ID ${p.id_pulado} pulada → ID ${destino}`;
  });
  linha.pulos.filter((p) => p.resultado === "recusado")
    .forEach((p) => partes.push(`ID ${p.id_pulado}: troca recusada pelo solver`));
  return partes.join("; ");
}

function desenharTrilha(t) {
  mostrarTela("inspecao");
  $("inspecao-origem").textContent = t.origem === "partida"
    ? `Trilha da partida que você jogou · seed ${t.seed}`
    : `Trilha nova gerada pelo solver · seed ${t.seed}`;

  const corpo = $("inspecao-linhas");
  corpo.innerHTML = "";
  const nomesTema = {};
  t.linhas.forEach((l) => {
    nomesTema[l.tema.id] = l.tema.nome;
    const tr = el("tr");
    const rodada = el("th", "num", String(l.rodada));
    rodada.scope = "row";
    const id = el("td", "num", String(l.id));
    if (!l.cadastrada) id.append(el("span", "motivo", " não cadastrada"));
    const regra = el("td");
    if (l.tema_diferente_anterior === null) regra.append(el("span", "motivo", "primeira rodada"));
    else regra.append(marcaRegra(l.tema_diferente_anterior, "tema ≠ anterior", "tema repetido"));
    tr.append(rodada, id, el("td", "", l.nivel.nome), el("td", "", l.tema.nome ?? ""), regra,
              el("td", "", textoPulos(l) || "—"));
    corpo.append(tr);
  });

  const v = t.verificacoes;
  const cont = v.r4_contagem_temas.contagens;
  const contagem = Object.keys(cont).sort()
    .map((k) => `${nomesTema[k] ?? `Tema ${k}`} ${cont[k]}`).join(" · ");
  const itens = [
    [v.r1_ids_distintos.ok, `R1 · IDs distintos: ${v.r1_ids_distintos.distintos} de ${t.linhas.length}`],
    [v.r2_escalada.ok, "R2 · Escalada de nível: 3 Fácil, 3 Médio, 3 Difícil, 1 Milhão"],
    [v.r3_adjacentes.ok, "R3 · Nenhum tema repetido em rodadas vizinhas"],
    [v.r4_contagem_temas.ok, `R4 · Contagem por tema: ${contagem} (2 a 3 cada)`],
  ];
  const lista = $("inspecao-verificacoes");
  lista.innerHTML = "";
  itens.forEach(([ok, texto]) => {
    const li = el("li");
    li.append(marcaRegra(ok, "ok", "falhou"), el("span", "", texto));
    lista.append(li);
  });
  const oks = itens.filter(([ok]) => ok).length;
  $("inspecao-titulo").focus();
  anunciar(`Inspeção da trilha, seed ${t.seed}. ${oks} de 4 verificações ok.`);
}

// ---------- Benchmark (guia §6.12): desabilitado até o back-end da Laura ----------
async function abrirBenchmark() {
  mostrarTela("benchmark");
  $("benchmark-titulo").focus();
  motivo($("motivo-benchmark"), "Consultando o servidor…");
  let texto;
  try {
    const b = await api.benchmark();
    texto = b.disponivel ? "A execução do benchmark ainda não está ligada nesta interface."
                         : (b.motivo || "Benchmark ainda não conectado ao servidor");
  } catch (erro) {
    texto = erro.mensagem || erro.message;
  }
  motivo($("motivo-benchmark"), texto);
  anunciar(`Benchmark. ${texto}`);
}

// ---------- Eventos ----------
function ligarEventos() {
  $("btn-jogar").addEventListener("click", jogar);
  $("btn-jogar-novo").addEventListener("click", jogar);
  $("btn-inspecionar").addEventListener("click", () => abrirInspecao(null));
  $("btn-ver-trilha").addEventListener("click", () => abrirInspecao(atual && atual.partida_id));
  $("btn-benchmark").addEventListener("click", abrirBenchmark);
  $("btn-inspecao-voltar").addEventListener("click", () => mostrarInicio());
  $("btn-benchmark-voltar").addEventListener("click", () => mostrarInicio());
  $("btn-tentar").addEventListener("click", () => tentarDeNovo && tentarDeNovo());
  $("btn-voltar-inicio").addEventListener("click", () => {
    clearTimeout(relogioLento);
    mostrarInicio();
  });

  const grupo = $("grupo-alternativas");
  grupo.addEventListener("pointerdown", () => { focarConfirmar = true; });
  grupo.addEventListener("keydown", () => { focarConfirmar = false; });
  grupo.addEventListener("change", (ev) => {
    if (ev.target.name === "alternativa") mostrarConfirmacao(Number(ev.target.value));
  });
  $("form-resposta").addEventListener("submit", (ev) => ev.preventDefault());

  $("btn-confirmar").addEventListener("click", confirmar);
  $("btn-mudar").addEventListener("click", mudar);
  $("btn-continuar").addEventListener("click", continuar);
  $("btn-pular").addEventListener("click", () => usarAjuda("pular"));
  $("btn-cartas").addEventListener("click", () => usarAjuda("cartas"));
  $("btn-parar").addEventListener("click", abrirParar);
  $("btn-parar-confirmar").addEventListener("click", confirmarParar);
  $("btn-continuar-jogando").addEventListener("click", () => $("dialogo-parar").close());
  $("dialogo-parar").addEventListener("close", () => {
    if (!parando && !$("tela-jogo").hidden) $("btn-parar").focus();
  });

  $("btn-ver-escada").addEventListener("click", () => {
    const aberta = document.querySelector(".escada").classList.toggle("aberta");
    $("btn-ver-escada").setAttribute("aria-expanded", String(aberta));
    $("btn-ver-escada").textContent = aberta ? "Esconder escada" : "Ver escada";
  });

  ligarTeclado({
    emJogo: () => !$("tela-jogo").hidden && !$("dialogo-parar").open,
    barraVisivel: () => !$("barra-confirmacao").hidden && !$("btn-confirmar").disabled,
    feedbackVisivel: () => !$("feedback").hidden,
    escolher: escolherPorTecla,
    confirmar,
    continuar,
    mudar,
    pular: () => usarAjuda("pular"),
    cartas: () => usarAjuda("cartas"),
  });
}

// ---------- Início da página: retoma a partida guardada (F5) ----------
iniciarAnimacoes();   // sem gsap.min.js, só não há movimento
ligarEventos();
const guardada = partidaGuardada();
if (guardada) retomar(guardada);
else mostrarInicio();
