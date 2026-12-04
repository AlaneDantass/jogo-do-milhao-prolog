// =============================================================================
// app.js — máquina de telas do Jogo do Milhão.
// Desenha só a partir do Estado JSON do servidor (arquitetura §3); não decide
// regra de jogo: botões habilitados vêm de pulos.permitido e cartas.permitido.
// Telas: Início, Carregando, Pergunta (confirmação, acerto, erro, ajudas,
// Parar), Fim, Inspeção e Benchmark. Foco e anúncios seguem o guia §9.4.
// =============================================================================
import * as api from "./api.js";
import { ligarTeclado } from "./teclado.js";
import { iniciarAnimacoes, animar, podeAnimar, parar as pararAnimacao } from "./animacoes.js";

const CHAVE_PARTIDA = "milhao.partida_id";
const $ = (id) => document.getElementById(id);

let atual = null;          // Estado mostrado na tela
let pendente = null;       // Estado devolvido pelo responder (próxima tela)
let tentarDeNovo = null;   // ação do botão "Tentar de novo"
let relogioLento = null;
let focarConfirmar = false; // clique ou atalho 1–4 levam o foco ao Confirmar
let modoAcoes = "normal";  // normal | confirmando | feedback | ocupado
let animCarregando = null; // A15 da tela "Montando a partida"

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
  document.body.classList.remove("meia-luz");   // holofotes a 4% só no Fim (A13)
}

const holofotes = () => document.querySelectorAll(".palco-fundo .holofote");

// Pausa de suspense sem movimento (guia §8.2, A4 reduzida): 300 ms, e
// qualquer tecla ou clique encerra antes.
function pausaInterrompivel(ms) {
  return new Promise((resolver) => {
    const fim = () => {
      clearTimeout(relogio);
      document.removeEventListener("keydown", fim, true);
      document.removeEventListener("pointerdown", fim, true);
      resolver();
    };
    const relogio = setTimeout(fim, ms);
    document.addEventListener("keydown", fim, true);
    document.addEventListener("pointerdown", fim, true);
  });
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
  animar("A1", { holofotes: holofotes(), titulo: $("inicio-titulo") });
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
function pararCarregando() {
  clearTimeout(relogioLento);
  pararAnimacao(animCarregando);
  animCarregando = null;
}

function mostrarCarregando(titulo, anuncio) {
  mostrarTela("carregando");
  $("carregando-titulo").textContent = titulo;
  $("carregando-status").setAttribute("aria-busy", "true");
  $("carregando-lento").hidden = true;
  $("carregando-erro").hidden = true;
  pararCarregando();
  relogioLento = setTimeout(() => { $("carregando-lento").hidden = false; }, 5000);
  animCarregando = animar("A15", { engrenagens: document.querySelectorAll("#tela-carregando .engrenagem") });
  $("carregando-titulo").focus();
  anunciar(anuncio);
}

function falhaCarregando(erro) {
  pararCarregando();
  $("carregando-status").setAttribute("aria-busy", "false");
  $("carregando-lento").hidden = true;
  $("carregando-erro-texto").textContent = erro.mensagem || erro.message;
  $("carregando-erro").hidden = false;
  $("btn-tentar").focus();
}

async function jogar() {
  esquecerPartida();
  tentarDeNovo = jogar;
  mostrarCarregando("O solver CLP(FD) está montando sua partida.", "Montando a partida.");
  try {
    const { estado } = await api.novaPartida();
    pararCarregando();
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
    pararCarregando();
    desenharEstado(estado);
  } catch (erro) {
    if (erro.codigo === "partida_inexistente") {
      pararCarregando();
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

// opcoes: { fala: "trocou" | "recusou" | "cartas", foco: "enunciado" | "recusa" | "alternativa",
//           anuncioAntes, anuncio, anim: "A2" | "A8" | "A9" | "A10", antigo }
function desenharPergunta(e, opcoes = {}) {
  mostrarTela("jogo");
  const p = e.pergunta;
  $("legenda-rodada").textContent = falaRodada(e);
  const selo = textoBanco(e.banco, false);
  $("selo-banco").textContent = selo;
  $("selo-banco").hidden = !selo;

  // Faixa de risco: 3 grupos, sem pontos médios (guia §7.3).
  $("risco").replaceChildren(
    grupoRisco("Se acertar", e.valores.acertar),
    grupoRisco("Se parar", e.valores.parar),
    grupoRisco("Se errar", e.valores.errar),
  );

  const enunciado = p.cadastrada ? p.enunciado : `Pergunta ID ${p.id} não cadastrada`;
  $("enunciado").textContent = enunciado;
  ajustarEnunciado();
  $("aviso-nao-cadastrada").hidden = p.cadastrada;
  $("aviso-nao-cadastrada").textContent = p.cadastrada ? "" :
    `A pergunta ID ${p.id} ainda não está no banco (${e.banco.cadastradas} de ${e.banco.esperadas} cadastradas). Você pode pular ou parar.`;

  const caixa = $("alternativas");
  caixa.innerHTML = "";
  p.alternativas.forEach((alt) => caixa.append(criarAlternativa(alt)));

  desenharFalaSolver(e, opcoes.fala);
  $("barra-confirmacao").hidden = true;
  $("feedback").hidden = true;
  $("erro-jogo").hidden = true;
  modoAcoes = "normal";
  atualizarAcoes();
  desenharEscada(e);

  const anuncioPergunta = `Rodada ${e.rodada} de ${e.total_rodadas}, nível ${e.nivel.nome}, tema ${e.tema.nome ?? ""}, ` +
                          `valendo ${reais(e.valores.acertar)}. ${enunciado}`;
  const primeiraLivre = document.querySelector('input[name="alternativa"]:not(:disabled)');
  const foco = opcoes.foco || "enunciado";
  if (foco === "recusa") {
    // Guia §9.4: o foco vai para a 1ª alternativa, porque o Pular fica desabilitado.
    (primeiraLivre || $("enunciado")).focus();
    anunciar("O solver recusou a troca: nenhuma pergunta respeita as regras desta rodada. " +
             `Seu pulo não foi gasto. Você continua com ${plural(e.pulos.restantes, "pulo", "pulos")}.`);
  } else if (foco === "alternativa" && primeiraLivre) {
    primeiraLivre.focus();
    anunciar(opcoes.anuncio || "");
  } else {
    $("enunciado").focus();
    anunciar((opcoes.anuncioAntes || "") + anuncioPergunta);
  }
  animarEntrada(e, opcoes);
}

// Animação de entrada da pergunta (guia §8.2). O estado já está no DOM.
function animarEntrada(e, opcoes) {
  const cartao = document.querySelector(".cartao-pergunta");
  const tipo = opcoes.anim || "A2";
  if (tipo === "A8") {
    if (!animar("A8", { cartao, antigo: opcoes.antigo }) && opcoes.antigo) opcoes.antigo.remove();
  } else if (tipo === "A9") {
    animar("A9", { cartao });
    animar("A16", { lampada: $("pular-marcas").children[e.pulos.restantes - 1] || null,
                    selo: $("selo-devolvido") });
  } else if (tipo === "A10") {
    const cartas = [...$("cartas-mesa").querySelectorAll(".carta")];
    cartas.forEach((c, i) => c.classList.toggle("com-x", i < e.cartas.k));
    animar("A10", { mesa: $("cartas-mesa"), cartas,
                    eliminadas: document.querySelectorAll(".alternativa.eliminada") });
  } else {
    // Pergunta não cadastrada não tem alternativas: sem alvo, sem A2 (B2).
    const alternativas = document.querySelectorAll("#alternativas .alternativa");
    if (alternativas.length > 0) animar("A2", { cartao, alternativas });
  }
}

// Enunciado maior que o do banco atual (Lote 7): em tela larga, letra menor
// e rolagem dentro do cartão, para a tela continuar em 1280×720 sem rolar.
function ajustarEnunciado() {
  const h = $("enunciado");
  h.classList.remove("longo");
  if (window.innerWidth < 1024) return;
  const linha = parseFloat(getComputedStyle(h).lineHeight);
  if (h.scrollHeight > linha * 2 + 4) h.classList.add("longo");
}

// Cópia parada do cartão, para a A8 mostrar a pergunta antiga saindo.
function cartaoFantasma() {
  if (!podeAnimar()) return null;
  const c = document.querySelector(".cartao-pergunta");
  const form = $("form-resposta");
  const rc = c.getBoundingClientRect();
  const rf = form.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "cartao-pergunta cartao-fantasma";
  f.setAttribute("aria-hidden", "true");
  f.inert = true;
  f.innerHTML = c.innerHTML;
  f.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  f.querySelectorAll("[tabindex]").forEach((n) => n.removeAttribute("tabindex"));
  Object.assign(f.style, { top: `${rc.top - rf.top}px`, left: `${rc.left - rf.left}px`,
                           width: `${rc.width}px`, height: `${rc.height}px` });
  form.append(f);
  return f;
}

// "Rodada 4 de 10. Pergunta média sobre História, valendo R$ 10.000." (guia §6.3)
const NIVEL_FRASE = { "fácil": "Pergunta fácil", "médio": "Pergunta média",
                      "difícil": "Pergunta difícil", "milhão": "Pergunta do milhão" };
function falaRodada(e) {
  const nome = String(e.nivel.nome || "");
  const frase = NIVEL_FRASE[nome.toLowerCase()] || `Pergunta de nível ${nome}`;
  const tema = e.tema.nome ? ` sobre ${e.tema.nome}` : "";
  return `Rodada ${e.rodada} de ${e.total_rodadas}. ${frase}${tema}, valendo ${reais(e.valores.acertar)}.`;
}

function grupoRisco(rotulo, valor) {
  const g = el("span", "risco-grupo");
  g.append(`${rotulo} `, el("strong", "", reais(valor)));
  return g;
}

// Namespace do SVG lido do sprite da página (sem URL escrita em web/).
const SVG = document.querySelector("svg.sprite").namespaceURI;

// Ícone do sprite (#ico-…), sempre decorativo.
function icone(id, classe) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", classe);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `#${id}`);
  svg.append(use);
  return svg;
}

// Faixa com pontas (guia §7.4; arquitetura §13.6): o recorte corta borda e
// sombra, então cada uma vira uma camada com a mesma forma.
const CAMADAS = ["c-sombra", "c-foco", "c-foco-int", "c-traco", "c-aro", "c-fundo"];

function criarAlternativa(alt) {
  const rotulo = el("label", "alternativa");
  rotulo.dataset.indice = alt.indice;
  const radio = el("input");
  radio.type = "radio";
  radio.name = "alternativa";
  radio.value = alt.indice;

  const camadas = el("span", "alt-camadas");
  camadas.setAttribute("aria-hidden", "true");
  CAMADAS.forEach((c) => camadas.append(el("span", `camada ${c}`)));

  const marca = el("span", "alt-marca");
  rotulo.append(radio, camadas, el("span", "alt-num", String(alt.indice)),
                el("span", "so-leitor", ", "), el("span", "alt-texto", alt.texto), marca);

  if (alt.eliminada) {
    rotulo.classList.add("eliminada", "travada");
    radio.disabled = true;
    // Hachura: padrão SVG chapado na camada de preenchimento.
    const hachura = document.createElementNS(SVG, "svg");
    hachura.setAttribute("class", "hachura");
    hachura.setAttribute("focusable", "false");
    const rect = document.createElementNS(SVG, "rect");
    rect.setAttribute("width", "100%");
    rect.setAttribute("height", "100%");
    rect.setAttribute("fill", "url(#hachura)");
    hachura.append(rect);
    camadas.querySelector(".c-fundo").append(hachura);
    // Selo oculto para o leitor: o nome acessível já diz "eliminada pelas Cartas".
    const selo = el("span", "alt-selo");
    selo.setAttribute("aria-hidden", "true");
    selo.append(icone("ico-cartas-x", "selo-icone"), "Eliminada");
    rotulo.append(el("span", "so-leitor", ", eliminada pelas Cartas"), selo);
  }
  return rotulo;
}

// Balão do Solver CLP(FD) nesta rodada (guia §6.7, §6.8, §7.7). Fica até a
// resposta. Se o jogador recarregar a página, a fala vem do Estado.
function balaoSolver(tipo, id, partes) {
  const b = el("div", `balao balao-solver balao-${tipo}`);
  b.id = id;
  b.tabIndex = -1;
  b.setAttribute("role", "status");
  const p = el("p");
  partes.forEach((parte) => p.append(typeof parte === "string" ? parte : el("strong", "", parte.forte)));
  const linha = el("div", "balao-linha");
  linha.append(icone({ trocou: "ico-pular", recusou: "ico-recusa", cartas: "ico-cartas" }[tipo], "balao-icone"), p);
  b.append(el("p", "falante", "Solver CLP(FD)"), linha);
  return b;
}

function falaDoEstado(e) {
  if (e.pulos.bloqueio === "recusado_nesta_rodada") return "recusou";
  if (e.cartas.rodada_uso === e.rodada && e.cartas.eliminadas.length > 0) return "cartas";
  return null;
}

function desenharFalaSolver(e, fala) {
  const caixa = $("notas");
  caixa.replaceChildren();
  caixa.hidden = false;
  const tipo = fala || falaDoEstado(e);
  if (tipo === "trocou") {
    caixa.append(balaoSolver("trocou", "nota-pulo",
      ["Troquei a pergunta: mesmo nível, tema diferente da anterior e da próxima."]));
  } else if (tipo === "recusou") {
    caixa.append(balaoSolver("recusou", "nota-recusa", [
      "Recusei a troca. Nenhuma pergunta do banco respeita as regras desta rodada " +
      "(mesmo nível, sem repetir, tema diferente da anterior e da próxima, no máximo 3 por tema). ",
      { forte: `Seu pulo não foi gasto: você continua com ${e.pulos.restantes}.` },
    ]));
  } else if (tipo === "cartas") {
    const c = e.cartas;
    caixa.append(balaoSolver("cartas", "nota-cartas", [
      `Tirei ${plural(c.k, "carta", "cartas")}. ` +
      `Eliminei ${plural(c.eliminadas.length, "alternativa errada", "alternativas erradas")}: ` +
      `${listaHumana(c.eliminadas)}.`,
    ]));
  }
}

// Escada (guia §7.5): alvo no degrau atual, ✓ nos conquistados, ✗ no perdido.
function alvoSvg() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "alvo");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  [[10.5, "#E8333A"], [6.5, "#FFFDF5"], [3, "#E8333A"]].forEach(([r, cor], i) => {
    const c = document.createElementNS(SVG, "circle");
    c.setAttribute("cx", "12");
    c.setAttribute("cy", "12");
    c.setAttribute("r", String(r));
    c.setAttribute("fill", cor);
    if (i === 0) { c.setAttribute("stroke", "#0A0F2E"); c.setAttribute("stroke-width", "2"); }
    svg.append(c);
  });
  return svg;
}

function desenharEscada(e, { perdido = false } = {}) {
  const lista = $("lista-escada");
  lista.innerHTML = "";
  [...e.escada].sort((a, b) => b.rodada - a.rodada).forEach((d) => {
    const situacao = perdido && d.situacao === "atual" ? "perdida" : d.situacao;
    const li = el("li", `degrau ${situacao}`);
    if (d.rodada === e.total_rodadas) {
      li.classList.add("degrau-milhao");
      const rotulo = el("span", "rotulo-milhao", "Milhão");
      rotulo.setAttribute("aria-hidden", "true");
      li.append(rotulo);
    }
    const marca = el("span", "degrau-marca");
    marca.setAttribute("aria-hidden", "true");
    if (situacao === "concluida") marca.textContent = "✓";
    else if (situacao === "perdida") marca.textContent = "✗";
    else if (situacao === "atual") marca.append(alvoSvg());
    li.append(marca, el("span", "degrau-num", String(d.rodada)), el("span", "degrau-valor", reais(d.acertar)));
    if (situacao === "concluida") li.append(el("span", "so-leitor", ", conquistado"));
    if (situacao === "perdida") li.append(el("span", "so-leitor", ", não alcançado"));
    if (d.situacao === "atual") li.setAttribute("aria-current", "step");
    lista.append(li);
  });
  const degrau = e.escada.find((d) => d.rodada === e.rodada);
  $("escada-resumo").textContent = `Rodada ${e.rodada} de ${e.total_rodadas}, ${reais(degrau.acertar)}`;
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
  // Lâmpadas do contador (guia §7.6): acesa = pulo disponível.
  $("pular-marcas").replaceChildren(...Array.from({ length: p.total }, (_, i) =>
    el("span", `lampada-pulo ${i < p.restantes ? "acesa" : "apagada"}`)));
  $("pular-contagem").textContent = plural(p.restantes, "restante", "restantes");
  bPular.setAttribute("aria-label", `Pular pergunta, ${p.restantes} de ${p.total} restantes`);
  $("cartas-rotulo").textContent = c.usos_restantes > 0 ? "Cartas · 1 uso" : "Cartas usadas";
  bCartas.setAttribute("aria-label",
    c.usos_restantes > 0 ? "Usar as Cartas, 1 uso na partida" : "Cartas usadas");
  $("parar-rotulo").textContent =
    e.valores.parar > 0 ? `Parar com ${reais(e.valores.parar)}` : "Parar sem prêmio";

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
  // Selo "Pulo devolvido" (guia §6.7): até o fim da rodada.
  const devolvido = p.bloqueio === "recusado_nesta_rodada" && modoAcoes !== "feedback";
  $("selo-devolvido").hidden = !devolvido;
  // aria-describedby lê até elemento escondido: o selo só entra quando aparece.
  bPular.setAttribute("aria-describedby",
    `${devolvido ? "selo-devolvido " : ""}motivo-pular motivo-acoes`);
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
    $("cartas-rotulo").textContent = "Aguarde…";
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
    const antigo = cartaoFantasma();
    desenharEstado(estado, {
      anim: "A8",
      antigo,
      fala: "trocou",
      anuncioAntes: `Pergunta trocada pelo solver. ${restam(resultado.pulos_restantes)}. `,
    });
  } else if (resultado.tipo === "pulo_recusado") {
    desenharEstado(estado, { fala: "recusou", foco: "recusa", anim: "A9" });
  } else if (resultado.tipo === "cartas") {
    desenharEstado(estado, {
      anim: "A10",
      fala: "cartas",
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
  animar("A11", $("dialogo-parar"));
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
  p.append("Confirma a resposta ", el("strong", "", `${indice}, ${texto}`), "?");
  // Rabicho aponta para a coluna da alternativa escolhida (guia §7.7).
  $("barra-confirmacao").style.setProperty("--rabicho-x", indice % 2 === 1 ? "25%" : "75%");
  $("barra-confirmacao").hidden = false;
  $("notas").hidden = true;      // um balão por vez no espaço reservado
  $("erro-jogo").hidden = true;
  modoAcoes = "confirmando";
  atualizarAcoes();
  if (focarConfirmar) $("btn-confirmar").focus();
  anunciar(`Confirma a resposta ${indice}, ${texto}?`);
  animar("A3", document.querySelector(`.alternativa[data-indice="${indice}"]`));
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
  $("notas").hidden = false;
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
  // Suspense (guia §6.4, A4): o pedido sai na hora; a revelação espera o
  // pedido e o fim da A4 (ou 300 ms com "Conferindo…" sem movimento).
  const texto = $("confirmacao-texto");
  const textoAntes = [...texto.childNodes];
  texto.textContent = "Conferindo a resposta…";
  anunciar("Conferindo a resposta.");
  try {
    const pedido = api.responder(atual.partida_id, atual.rodada, indice);
    const [resposta] = await Promise.all([pedido, esperarSuspense()]);
    mostrarResultado(resposta);
  } catch (erro) {
    texto.replaceChildren(...textoAntes);
    modoAcoes = "confirmando";
    atualizarAcoes();
    await falhaNoJogo(erro);
  } finally {
    botoesConfirmacao(true);
  }
}

function esperarSuspense() {
  const anim = animar("A4", {
    lampadas: document.querySelectorAll(".mesa-lampadas .lampada"),
    holofoteEsq: document.querySelector(".palco-fundo .holofote-2"),
    holofoteDir: document.querySelector(".palco-fundo .holofote-3"),
  });
  if (!anim) return pausaInterrompivel(300);
  // Rede de segurança: sem quadros (aba em segundo plano), o requestAnimationFrame
  // para e a A4 não terminaria. Em 1 s ela vai ao fim e a resposta aparece.
  return new Promise((resolver) => {
    const reserva = setTimeout(() => anim.totalProgress(1), 1000);
    anim.then(() => { clearTimeout(reserva); resolver(); });
  });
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
  // A resposta chegou: o aviso de uma falha anterior já não vale (B1). O foco
  // vai para "Próxima pergunta" logo abaixo, então não fica num balão escondido.
  $("erro-jogo").hidden = true;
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
  faixa.classList.toggle("balao-acerto", acertou);
  faixa.classList.toggle("balao-erro", !acertou);
  $("feedback-icone").querySelector("use").setAttribute("href", acertou ? "#ico-ok" : "#ico-erro");
  let anuncio;
  if (acertou) {
    const ganhou = estado.status === "ganhou";
    texto.append(el("strong", "", "Correta!"),
      ganhou ? ` Você ganhou ${reais(resultado.valor)}.` : ` Você agora tem ${reais(resultado.valor)}.`);
    if (ganhou) $("btn-continuar").textContent = "Ver resultado";
    else {
      const seta = el("span", "", " ▶");
      seta.setAttribute("aria-hidden", "true");
      $("btn-continuar").replaceChildren("Próxima pergunta", seta);
    }
    anuncio = ganhou ? `Correta! Você ganhou ${reais(resultado.valor)}.`
                     : `Correta! Você agora tem ${reais(resultado.valor)}.`;
    desenharEscada(estado);
  } else {
    texto.append(el("strong", "", "Não foi dessa vez."),
      ` A resposta certa era ${resultado.correta}, ${resultado.correta_texto}. Você leva ${reais(resultado.valor)}.`);
    $("btn-continuar").textContent = "Ver resultado";
    desenharEscada(atual, { perdido: true });
    anuncio = `Errada. A resposta certa era ${resultado.correta}, ${resultado.correta_texto}. ` +
              `Você leva ${reais(resultado.valor)}.`;
  }
  // Rabicho do balão aponta para a coluna da resposta certa (guia §7.7).
  const rabichoX = resultado.correta % 2 === 1 ? "25%" : "75%";
  faixa.style.setProperty("--rabicho-x", rabichoX);
  faixa.hidden = false;
  $("btn-continuar").focus();
  anunciar(anuncio);

  const certa = document.querySelector(`.alternativa[data-indice="${resultado.correta}"]`);
  if (acertou) {
    animar("A5", { placa: certa, marca: certa && certa.querySelector(".alt-marca"), balao: faixa, rabichoX });
    const alvo = document.querySelector("#lista-escada .degrau.atual .alvo");
    if (alvo) animar("A6", { alvo });
  } else {
    animar("A7", { errada: document.querySelector(`.alternativa[data-indice="${resultado.escolhida}"]`),
                   correta: certa });
  }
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
    errou: `Fim de jogo na rodada ${f.rodada}.`,
    parou: `Você parou na rodada ${f.rodada}.`,
  };
  const titulo = titulos[f.tipo] || "Fim de jogo.";
  const tela = $("tela-fim");
  ["ganhou", "errou", "parou"].forEach((t) => tela.classList.toggle(`fim-${t}`, f.tipo === t));
  $("fim-titulo").textContent = titulo;
  $("fim-valor").textContent = reais(f.valor);
  $("fim-acertos").textContent = `Acertos: ${f.acertos} de ${e.total_rodadas}.`;
  $("fim-pulos").textContent = `Pulos usados: ${f.pulos_usados} de ${e.pulos.total}.`;
  const n = f.cartas.eliminadas;
  $("fim-cartas").textContent = f.cartas.usadas
    ? `Cartas: usadas, ${n} ${n === 1 ? "eliminada" : "eliminadas"}.`
    : "Cartas: não usadas.";
  $("fim-titulo").focus();
  anunciar(`${titulo} Você leva ${reais(f.valor)}.`);

  if (f.tipo === "ganhou") {
    animar("A12", { valor: $("fim-valor"), final: f.valor, formatar: reais, estrelas: $("estrelas") });
  } else {
    document.body.classList.add("meia-luz");
    animar("A13", { holofotes: holofotes() });
  }
}

// ---------- Inspeção da Trilha (guia §6.11) ----------
async function abrirInspecao(partidaId) {
  tentarDeNovo = () => abrirInspecao(partidaId);
  mostrarCarregando("Montando a trilha com o solver CLP(FD)…", "Montando a trilha.");
  try {
    const trilha = partidaId ? await api.trilhaDaPartida(partidaId) : await api.trilhaPorSeed();
    pararCarregando();
    desenharTrilha(trilha);
  } catch (erro) {
    falhaCarregando(erro);
  }
}

function marcaRegra(ok, textoOk, textoFalha) {
  return ok ? el("span", "marca-regra ok", `✓ ${textoOk}`) : el("span", "marca-regra falha", `✗ ${textoFalha}`);
}

// "Pulada: ID 5 → ID 12" (guia §6.11). Vários pulos viram uma cadeia curta,
// para a linha caber na tabela sem quebrar em 3 linhas.
function textoPulos(linha) {
  const aceitos = linha.pulos.filter((p) => p.resultado === "aceito");
  const partes = [];
  if (aceitos.length) {
    const cadeia = [...aceitos.map((p) => `ID ${p.id_pulado}`), `ID ${linha.id}`].join(" → ");
    partes.push(`${aceitos.length === 1 ? "Pulada" : "Puladas"}: ${cadeia}`);
  }
  const recusados = linha.pulos.filter((p) => p.resultado === "recusado");
  if (recusados.length) partes.push(`troca recusada pelo solver (ID ${recusados[0].id_pulado})`);
  return partes.join("; ");
}

function desenharTrilha(t) {
  mostrarTela("inspecao");
  $("inspecao-aba").textContent = t.origem === "partida" ? "Trilha da partida" : "Trilha nova";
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
  // Carimbo por regra (guia §6.11): "✓ Conferida" ou "✗ Não confere", nunca só cor.
  itens.forEach(([ok, texto]) => {
    const li = el("li", "item-carimbo");
    li.append(el("span", `carimbo ${ok ? "ok" : "falha"}`, ok ? "✓ Conferida" : "✗ Não confere"),
              el("span", "carimbo-texto", texto));
    lista.append(li);
  });
  const oks = itens.filter(([ok]) => ok).length;
  $("inspecao-titulo").focus();
  anunciar(`Arquivo do solver, seed ${t.seed}. ${oks} de 4 regras conferidas.`);
  animar("A14", { carimbos: lista.querySelectorAll(".carimbo") });
}

// ---------- Benchmark: "Oficina do benchmark" (guia §6.12) ----------
// 4 estados: vazio, carregando, resultado, erro. Com fonte "exemplo" os dados
// são de teste: selo fixo na tela, "(dados de teste)" na legenda e no anúncio.
let benchmarkInfo = null;
let benchmarkRodando = false;
let ultimoBenchmark = null;
let relogioBenchmark = null;
let animBenchmark = null;

const CENARIO = { partida_valida: "Partida válida", restricao_impossivel: "Restrição impossível" };
const METODO = { clpfd: "CLP(FD)", generate_and_test: "Generate-and-Test" };
const numero = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR"));

function textoResultado(r, limite) {
  if (r === "solucao") return "✓ Solução";
  if (r === "falha_detectada") return "⊘ Falha detectada";
  if (r === "tempo_esgotado") return limite ? `⏱ Esgotou o limite de ${limite} s` : "⏱ Tempo esgotado";
  return String(r);
}

function estadoBenchmark(nome) {
  $("benchmark-vazio").hidden = nome !== "vazio";
  $("benchmark-carregando").hidden = nome !== "carregando";
  $("benchmark-erro").hidden = nome !== "erro";
  const comResultado = nome === "resultado" || (nome === "erro" && ultimoBenchmark !== null);
  $("benchmark-resultado").hidden = !comResultado;
  $("benchmark-anterior").hidden = nome !== "erro";
  // Com erro, o resultado anterior fica sem o balão do Solver: cabe em 720 px.
  $("benchmark-solver").hidden = nome === "erro";
}

async function abrirBenchmark() {
  mostrarTela("benchmark");
  estadoBenchmark(ultimoBenchmark ? "resultado" : "vazio");
  const botao = $("btn-rodar-benchmark");
  let motivoTexto = "";
  try {
    benchmarkInfo = await api.benchmark();
    if (!benchmarkInfo.disponivel) motivoTexto = benchmarkInfo.motivo || "Benchmark ainda não conectado ao servidor";
  } catch (erro) {
    benchmarkInfo = null;
    motivoTexto = erro.mensagem || erro.message;
  }
  if ($("tela-benchmark").hidden) return;
  const teste = Boolean(benchmarkInfo && benchmarkInfo.fonte === "exemplo");
  $("selo-teste").hidden = !teste;
  botao.disabled = Boolean(motivoTexto);
  motivo($("motivo-benchmark"), motivoTexto);
  if (motivoTexto) $("benchmark-vazio-texto").textContent = "O benchmark não está disponível neste servidor.";
  (botao.disabled ? $("benchmark-titulo") : botao).focus();
  anunciar("Oficina do benchmark." + (teste ? " Dados de teste: não são medições reais." : "") +
           (motivoTexto ? ` ${motivoTexto}.` : ""));
}

async function rodarBenchmark() {
  const botao = $("btn-rodar-benchmark");
  if (benchmarkRodando || botao.disabled) return;
  benchmarkRodando = true;
  // aria-disabled em vez de disabled: o foco fica onde estava (guia §6.12).
  botao.setAttribute("aria-disabled", "true");
  botao.textContent = "Aguarde…";
  $("benchmark-area").setAttribute("aria-busy", "true");
  estadoBenchmark("carregando");
  const inicio = Date.now();
  $("benchmark-segundos").textContent = "0";
  relogioBenchmark = setInterval(() => {
    $("benchmark-segundos").textContent = String(Math.floor((Date.now() - inicio) / 1000));
  }, 1000);
  animBenchmark = animar("A15", { engrenagens: document.querySelectorAll("#tela-benchmark .engrenagem") });
  anunciar("Rodando o benchmark.");
  let resposta = null;
  let falha = null;
  try {
    resposta = await api.rodarBenchmark();
  } catch (erro) {
    falha = erro;
  }
  benchmarkRodando = false;
  clearInterval(relogioBenchmark);
  pararAnimacao(animBenchmark);
  animBenchmark = null;
  $("benchmark-area").setAttribute("aria-busy", "false");
  botao.removeAttribute("aria-disabled");
  const naTela = !$("tela-benchmark").hidden;

  if (resposta) {
    ultimoBenchmark = resposta;
    desenharBenchmark(resposta);
    estadoBenchmark("resultado");
    botao.textContent = "Rodar de novo";
    if (naTela) {
      $("benchmark-legenda").focus();
      anunciar(resposta.fonte === "exemplo" ? "Benchmark concluído com dados de teste." : "Benchmark concluído.");
    }
  } else {
    const bruto = String(falha.mensagem || falha.message || "erro do servidor").replace(/\.$/, "");
    const detalhe = bruto.charAt(0).toLowerCase() + bruto.slice(1);
    // Sem conexão (servidor fora do ar ou pendurado): MENSAGEM_SEM_SERVIDOR já
    // traz "Confira se main.pl está rodando e tente de novo" (D1).
    const conselho = falha.codigo === "sem_conexao" ? "" : " Confira se main.pl está rodando e tente de novo.";
    $("benchmark-erro-texto").textContent = `O benchmark não terminou: ${detalhe}.${conselho}`;
    estadoBenchmark("erro");
    botao.textContent = "Tentar de novo";
    if (naTela) $("benchmark-erro").focus();
  }
}

// Tamanho da instância no rótulo do cenário (§2.4.8): F rodadas livres de 10.
function tamanhoInstancia(f) {
  if (typeof f !== "number") return "";
  return f >= 10 ? " · jogo inteiro" : ` · ${f} de 10 rodadas`;
}

// Linhas de partida válida do maior F em que CLP(FD) e Generate-and-Test
// deram "solucao". Nenhum F assim → lista vazia (o gráfico some).
function linhasDoGrafico(todas) {
  const validas = todas.filter((l) => l.cenario === "partida_valida" && l.resultado === "solucao"
                                      && typeof l.inferencias === "number" && l.inferencias > 0);
  const tamanhos = [...new Set(validas.map((l) => l.rodadas_livres))]
    .filter((f) => ["clpfd", "generate_and_test"].every((m) =>
      validas.some((l) => l.metodo === m && l.rodadas_livres === f)));
  if (tamanhos.length === 0) return [];
  const f = Math.max(...tamanhos.map((t) => (typeof t === "number" ? t : -1)));
  return validas.filter((l) => l.rodadas_livres === f || (f === -1 && l.rodadas_livres === undefined));
}

function desenharBenchmark(r) {
  const teste = r.fonte === "exemplo";
  $("selo-teste").hidden = !teste;
  $("benchmark-legenda").textContent = `Inferências e tempo de cada método${teste ? " (dados de teste)" : ""}`;
  const corpo = $("benchmark-linhas");
  corpo.replaceChildren();
  r.linhas.forEach((l) => {
    const tr = el("tr", l.cenario === "restricao_impossivel" ? "destaque" : "");
    const cen = el("th", "", (CENARIO[l.cenario] || String(l.cenario)) + tamanhoInstancia(l.rodadas_livres));
    cen.scope = "row";
    // Cortada pelo limite: os números são até o corte, não o total (§2.4.8).
    // Espaço que não quebra: "≥" nunca fica numa linha e o número na outra (D2).
    const ate = l.resultado === "tempo_esgotado" ? "≥ " : "";
    tr.append(cen, el("td", "", METODO[l.metodo] || String(l.metodo)),
              el("td", "num", ate + numero(l.inferencias)), el("td", "num", ate + numero(l.tempo_ms)),
              el("td", `resultado-${l.resultado}`, textoResultado(l.resultado, r.limite_s)));
    corpo.append(tr);
  });

  // Barras de inferências na partida válida (guia §6.12): CLP(FD) laranja
  // chapado, Generate-and-Test em hachura; valor escrito ao lado.
  // Só o maior tamanho em que os 2 métodos deram solução (§2.4.8): uma linha
  // cortada pelo limite pareceria um resultado completo.
  const linhas = linhasDoGrafico(r.linhas);
  const caixa = $("barras-corpo");
  caixa.replaceChildren();
  caixa.hidden = linhas.length === 0;
  if (linhas.length === 0) {
    $("barras-titulo").textContent = "Inferências na partida válida";
    $("barras-escala").textContent =
      "Sem gráfico: em nenhum tamanho de instância os dois métodos chegaram a uma solução dentro do limite.";
    $("barras-escala").hidden = false;
    return;
  }
  const max = Math.max(1, ...linhas.map((l) => l.inferencias));
  const min = Math.max(1, Math.min(...linhas.map((l) => l.inferencias)));
  const log = linhas.length > 1 && max / min > 100;
  $("barras-titulo").textContent = "Inferências na partida válida" +
    tamanhoInstancia(linhas[0].rodadas_livres) + (log ? ", escala logarítmica" : "");
  $("barras-escala").textContent = log ? "Escala logarítmica: a diferença passa de 100 vezes." : "";
  $("barras-escala").hidden = !log;
  linhas.forEach((l) => {
    const fracao = log ? Math.log10(l.inferencias + 1) / Math.log10(max + 1) : l.inferencias / max;
    const linha = el("div", "barra-linha");
    const trilho = el("span", "barra-trilho");
    trilho.setAttribute("aria-hidden", "true");
    const barra = el("span", `barra barra-${l.metodo}`);
    barra.style.width = `${Math.max(4, Math.round(fracao * 100))}%`;
    if (l.metodo !== "clpfd") {
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "barra-padrao");
      svg.setAttribute("focusable", "false");
      const rect = document.createElementNS(SVG, "rect");
      rect.setAttribute("width", "100%");
      rect.setAttribute("height", "100%");
      rect.setAttribute("fill", "url(#hachura-gt)");
      svg.append(rect);
      barra.append(svg);
    }
    trilho.append(barra);
    linha.append(el("span", "barra-metodo", METODO[l.metodo] || String(l.metodo)), trilho,
                 el("span", "barra-valor", numero(l.inferencias)));
    caixa.append(linha);
  });
}

// ---------- Eventos ----------
function ligarEventos() {
  $("btn-jogar").addEventListener("click", jogar);
  $("btn-jogar-novo").addEventListener("click", jogar);
  $("btn-inspecionar").addEventListener("click", () => abrirInspecao(null));
  $("btn-ver-trilha").addEventListener("click", () => abrirInspecao(atual && atual.partida_id));
  $("btn-benchmark").addEventListener("click", abrirBenchmark);
  $("btn-rodar-benchmark").addEventListener("click", rodarBenchmark);
  $("btn-inspecao-voltar").addEventListener("click", () => mostrarInicio());
  $("btn-benchmark-voltar").addEventListener("click", () => mostrarInicio());
  $("btn-tentar").addEventListener("click", () => tentarDeNovo && tentarDeNovo());
  $("btn-voltar-inicio").addEventListener("click", () => {
    pararCarregando();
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
