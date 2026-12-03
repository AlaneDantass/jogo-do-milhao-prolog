// =============================================================================
// animacoes.js — único arquivo que usa o GSAP (arquitetura §13.3, guia §8).
// Catálogo A1–A16 do guia §8.2 (Lote 7).
//
// Regras (guia §8.1):
//   - O GSAP vem de /js/vendor/gsap.min.js (script defer, antes do app.js).
//     Se o arquivo faltar, toda função devolve null sem erro: o jogo funciona
//     igual, só sem movimento.
//   - prefers-reduced-motion: reduce → nada se move. Só a A2 tem variante
//     reduzida (opacidade em 120 ms, sem movimento), como pede o guia.
//   - Qualquer tecla ou clique leva toda animação ativa ao estado final, antes
//     de teclado.js e app.js tratarem o evento (ouvinte na fase de captura).
//   - O estado vem do DOM: app.js aplica a classe antes; a animação só enfeita.
//     Toda animação termina com clearProps, então o estado final é o do CSS.
//   - Só transform e opacity. Nada pisca mais de 3 vezes por segundo.
//   - Não muda estado do jogo e não chama a API.
// =============================================================================

const CONSULTA_REDUZIDO = "(prefers-reduced-motion: reduce)";

// Eases do guia §4.7, lidos de tokens.css (com valor padrão se faltar).
function ease(nome, padrao) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  return v ? v.replace(/^["']|["']$/g, "") : padrao;
}
const E = {
  elastico: () => ease("--ease-elastico", "elastic.out(1, 0.4)"),
  salto: () => ease("--ease-salto", "back.out(1.8)"),
  saida: () => ease("--ease-saida", "power3.in"),
  suave: () => ease("--ease-suave", "power2.out"),
};

const lista = (x) => (x == null ? [] : Array.isArray(x) || x instanceof NodeList ? [...x] : [x]);

// Durante a animação, o CSS não pode ter transição de transform (brigaria
// com o GSAP quadro a quadro). A classe sai junto com o fim.
function marcar(alvos) {
  lista(alvos).forEach((a) => a && a.classList && a.classList.add("em-animacao"));
}
function desmarcar(alvos) {
  lista(alvos).forEach((a) => a && a.classList && a.classList.remove("em-animacao"));
}
const LIMPAR = "transform,opacity,visibility";

// ---------- Catálogo (guia §8.2). Cada fábrica: (alvos, gsap) → animação ----------
// alvos é um objeto com os elementos já desenhados pelo app.js.
const catalogo = {
  // A1 — Início: holofotes acendem (0 → 0,10, −20° → 0) e o título cai. 900 ms.
  A1({ holofotes, titulo }, gsap) {
    const tl = gsap.timeline();
    tl.fromTo(lista(holofotes), { opacity: 0, rotation: -20, transformOrigin: "50% 0%" },
      { opacity: 0.1, rotation: 0, duration: 0.54, stagger: 0.12, ease: E.suave(), clearProps: LIMPAR }, 0);
    if (titulo) {
      marcar(titulo);
      tl.fromTo(titulo, { y: -60, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.9, ease: E.elastico(), clearProps: LIMPAR,
          onComplete: () => desmarcar(titulo) }, 0);
    }
    return tl;
  },

  // A2 — Nova pergunta: cartão cai (y −60 → 0), placas surgem (0,6 → 1). 700 ms + 4×80 ms.
  A2({ cartao, alternativas }, gsap) {
    const placas = lista(alternativas);
    marcar([cartao, ...placas]);
    const tl = gsap.timeline({ onComplete: () => desmarcar([cartao, ...placas]) });
    tl.fromTo(cartao, { y: -60 }, { y: 0, duration: 0.7, ease: E.elastico(), clearProps: LIMPAR }, 0);
    tl.fromTo(placas, { scale: 0.6, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.7, stagger: 0.08, ease: E.elastico(), clearProps: LIMPAR }, 0.1);
    return tl;
  },

  // A3 — Escolher: a placa estica e volta (scaleX 1,08 / scaleY 0,9 → 1). 700 ms.
  A3(placa, gsap) {
    marcar(placa);
    return gsap.fromTo(placa, { scaleX: 1.08, scaleY: 0.9 },
      { scaleX: 1, scaleY: 1, duration: 0.7, ease: E.elastico(), clearProps: LIMPAR,
        onComplete: () => desmarcar(placa) });
  },

  // A4 — Confirmar: lâmpadas da mesa acendem uma vez, em sequência; holofotes
  // 2 e 3 apontam ao centro e voltam. 800 ms, linear. Cada lâmpada acende 1 vez.
  A4({ lampadas, holofoteEsq, holofoteDir }, gsap) {
    const ls = lista(lampadas);
    const tl = gsap.timeline();
    if (ls.length) {
      const passo = (0.8 - 0.15) / Math.max(1, ls.length - 1);
      tl.to(ls, { keyframes: { opacity: [0.35, 1, 0.35] }, duration: 0.15, stagger: passo,
                  ease: "none", clearProps: "opacity" }, 0);
    }
    if (holofoteEsq) tl.to(holofoteEsq, { keyframes: { rotation: [0, -7, 0] }, transformOrigin: "50% 0%",
                                          duration: 0.8, ease: "none", clearProps: LIMPAR }, 0);
    if (holofoteDir) tl.to(holofoteDir, { keyframes: { rotation: [0, 7, 0] }, transformOrigin: "50% 0%",
                                          duration: 0.8, ease: "none", clearProps: LIMPAR }, 0);
    return tl;
  },

  // A5 — Acerto: "boing" na correta (1 → 1,12 → 1), ✓ entra girando
  // (−30° → 0), balão salta do rabicho (0 → 1). 700 ms.
  A5({ placa, marca, balao, rabichoX }, gsap) {
    marcar([placa, balao]);
    const tl = gsap.timeline({ onComplete: () => desmarcar([placa, balao]) });
    tl.to(placa, { scale: 1.12, duration: 0.15, ease: "power2.out" }, 0)
      .to(placa, { scale: 1, duration: 0.55, ease: E.elastico(), clearProps: LIMPAR }, 0.15);
    if (marca) tl.fromTo(marca, { rotation: -30, opacity: 0 },
      { rotation: 0, opacity: 1, duration: 0.5, ease: E.salto(), clearProps: LIMPAR }, 0.05);
    if (balao) tl.fromTo(balao, { scale: 0, transformOrigin: `${rabichoX || "50%"} 0%` },
      { scale: 1, duration: 0.4, ease: E.salto(), clearProps: LIMPAR }, 0.1);
    return tl;
  },

  // A6 — Alvo sobe 1 degrau (vem 44 px abaixo). 600 ms, depois da A5.
  A6({ alvo }, gsap) {
    return gsap.fromTo(alvo, { y: 44 },
      { y: 0, duration: 0.6, delay: 0.3, ease: E.elastico(), clearProps: LIMPAR });
  },

  // A7 — Erro: a escolhida treme (x −10, 10, −6, 6, 0); a certa pisca 1 vez. 450 ms.
  A7({ errada, correta }, gsap) {
    marcar([errada, correta]);
    const tl = gsap.timeline({ onComplete: () => desmarcar([errada, correta]) });
    if (errada) tl.to(errada, { keyframes: { x: [0, -10, 10, -6, 6, 0] }, duration: 0.45,
                                ease: "power1.inOut", clearProps: LIMPAR }, 0);
    if (correta) tl.to(correta, { keyframes: { opacity: [1, 0.45, 1] }, duration: 0.45,
                                  ease: "power1.inOut", clearProps: LIMPAR }, 0);
    return tl;
  },

  // A8 — Pulo aceito: o cartão antigo (cópia) sai esticado para a esquerda e
  // o novo entra quicando pela direita. 250 ms + 700 ms.
  A8({ cartao, antigo }, gsap) {
    marcar(cartao);
    const tl = gsap.timeline({
      onComplete: () => { desmarcar(cartao); if (antigo) antigo.remove(); },
    });
    if (antigo) tl.to(antigo, { x: "-110%", scaleX: 1.25, opacity: 0, duration: 0.25, ease: E.saida() }, 0);
    tl.fromTo(cartao, { x: "110%" }, { x: 0, duration: 0.7, ease: E.elastico(), clearProps: LIMPAR },
              antigo ? 0.2 : 0);
    return tl;
  },

  // A9 — Pulo recusado: o cartão balança "não, não" (0, −4°, 4°, −2°, 0). 500 ms.
  A9({ cartao }, gsap) {
    marcar(cartao);
    return gsap.to(cartao, { keyframes: { rotation: [0, -4, 4, -2, 0] }, transformOrigin: "50% 100%",
                             duration: 0.5, ease: "power1.inOut", clearProps: LIMPAR,
                             onComplete: () => desmarcar(cartao) });
  },

  // A10 — Cartas: 3 cartas viram (rotationY 180 → 0); nas eliminadas o risco
  // se desenha e a placa encolhe para 0,96 e volta. 3×150 ms + 400 ms.
  A10({ mesa, cartas, eliminadas }, gsap) {
    const placas = lista(eliminadas);
    const riscos = placas.map((placa) => {
      const texto = placa.querySelector(".alt-texto");
      if (!texto) return null;
      const r = document.createElement("span");
      r.className = "risco-anim";
      r.setAttribute("aria-hidden", "true");
      texto.append(r);
      placa.classList.add("riscando");
      return r;
    }).filter(Boolean);
    marcar(placas);
    if (mesa) mesa.hidden = false;
    const fim = () => {
      riscos.forEach((r) => r.remove());
      placas.forEach((p) => p.classList.remove("riscando"));
      desmarcar(placas);
      if (mesa) mesa.hidden = true;
    };
    const tl = gsap.timeline({ onComplete: fim });
    tl.fromTo(lista(cartas), { rotationY: 180, opacity: 1 },
      { rotationY: 0, duration: 0.15, stagger: 0.15, ease: E.salto() }, 0);
    tl.fromTo(riscos, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: E.suave() }, 0.45);
    tl.to(placas, { keyframes: { scale: [1, 0.96, 1] }, duration: 0.4, ease: E.salto(), clearProps: LIMPAR }, 0.45);
    tl.to(lista(cartas), { opacity: 0, duration: 0.15, clearProps: LIMPAR }, 0.75);
    return tl;
  },

  // A11 — Diálogo de Parar salta (0,8 → 1, opacidade 0 → 1). 400 ms.
  A11(dialogo, gsap) {
    return gsap.fromTo(dialogo, { scale: 0.8, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.4, ease: E.salto(), clearProps: LIMPAR });
  },

  // A12 — Ganhou o milhão: o valor conta de R$ 0 ao final e 16 estrelas
  // explodem do centro e caem. 1500 ms, uma vez.
  A12({ valor, final, formatar, estrelas }, gsap) {
    const textoFinal = valor.textContent;
    const caixa = estrelas;
    const ests = caixa ? [...caixa.querySelectorAll(".estrela")] : [];
    if (caixa) caixa.hidden = false;
    const contador = { v: 0 };
    const tl = gsap.timeline({
      onComplete: () => { valor.textContent = textoFinal; if (caixa) caixa.hidden = true; },
    });
    tl.to(contador, { v: final, duration: 1.5, ease: "power2.out",
                      onUpdate: () => { valor.textContent = formatar(Math.round(contador.v)); } }, 0);
    ests.forEach((est, i) => {
      const ang = (i / ests.length) * Math.PI * 2;
      const raio = 180 + (i % 3) * 70;
      tl.fromTo(est, { x: 0, y: 0, scale: 0.2, rotation: 0, opacity: 1 },
        { x: Math.cos(ang) * raio, y: Math.sin(ang) * raio * 0.6, scale: 1, rotation: 180,
          duration: 0.7, ease: E.salto() }, 0.05 * (i % 4));
      tl.to(est, { y: "+=220", opacity: 0, duration: 0.6, ease: "power1.in", clearProps: LIMPAR }, 0.85);
    });
    return tl;
  },

  // A13 — Fim por erro ou parada: holofotes baixam (0,10 → 0,04). 600 ms.
  // O 0,04 final vem do CSS (body.meia-luz).
  A13({ holofotes }, gsap) {
    return gsap.fromTo(lista(holofotes), { opacity: 0.1 },
      { opacity: 0.04, duration: 0.6, ease: E.suave(), clearProps: LIMPAR });
  },

  // A14 — Inspeção: carimbos aparecem (1,4 → 1, −8° → −3°). 4 × 150 ms.
  // O −3° final vem do CSS.
  A14({ carimbos }, gsap) {
    const cs = lista(carimbos);
    marcar(cs);
    return gsap.fromTo(cs, { scale: 1.4, rotation: -8, opacity: 0 },
      { scale: 1, rotation: -3, opacity: 1, duration: 0.15, stagger: 0.15, ease: E.salto(),
        clearProps: LIMPAR, onComplete: () => desmarcar(cs) });
  },

  // A15 — Engrenagens giram enquanto carrega e param sozinhas em 10 s.
  A15({ engrenagens }, gsap) {
    const gs = lista(engrenagens);
    const tl = gsap.timeline({ repeat: -1 });
    gs.forEach((g, i) => {
      tl.to(g, { rotation: i % 2 ? -360 : 360, transformOrigin: "50% 50%", duration: 2 + i, ease: "none" }, 0);
    });
    gsap.delayedCall(10, () => tl.pause());
    return tl;
  },

  // A16 — Pulo recusado (junto com A9): a lâmpada que ia apagar dá uma
  // piscada e volta acesa; o selo "Pulo devolvido" salta. 600 ms.
  A16({ lampada, selo }, gsap) {
    marcar(selo);
    const tl = gsap.timeline({ onComplete: () => desmarcar(selo) });
    if (lampada) {
      tl.fromTo(lampada, { opacity: 1 }, { opacity: 0.3, duration: 0.25, ease: "power1.in" }, 0)
        .fromTo(lampada, { opacity: 0.3, scale: 1.4 },
          { opacity: 1, scale: 1, duration: 0.35, ease: E.elastico(), clearProps: LIMPAR }, 0.25);
    }
    if (selo) tl.fromTo(selo, { scale: 0 }, { scale: 1, duration: 0.4, ease: E.salto(), clearProps: LIMPAR }, 0.2);
    return tl;
  },
};

// Variantes com movimento reduzido: só a A2 tem (guia §8.2: "opacidade
// 0 → 1 em 120 ms"). As outras devolvem null: o estado aparece direto.
const catalogoReduzido = {
  A2({ cartao, alternativas }, gsap) {
    return gsap.fromTo([cartao, ...lista(alternativas)], { opacity: 0 },
      { opacity: 1, duration: 0.12, ease: "none", clearProps: "opacity" });
  },
};

let reduzido = window.matchMedia
  ? window.matchMedia(CONSULTA_REDUZIDO).matches
  : false;
let iniciado = false;

function gsapOuNulo() {
  const g = window.gsap;
  return g && typeof g.to === "function" ? g : null;
}

// true se o sistema pede menos movimento.
export function movimentoReduzido() {
  return reduzido;
}

// true se o GSAP carregou.
export function gsapDisponivel() {
  return gsapOuNulo() !== null;
}

// true se uma animação com movimento vai rodar (GSAP presente e movimento livre).
export function podeAnimar() {
  return gsapOuNulo() !== null && !reduzido;
}

// animar(nome, alvos) → animação do GSAP ou null.
// null quando: sem GSAP, nome fora do catálogo, alvo ausente, ou movimento
// reduzido sem variante. Nunca lança erro para quem chama.
export function animar(nome, alvos) {
  const gsap = gsapOuNulo();
  const fabrica = reduzido ? catalogoReduzido[nome] : catalogo[nome];
  if (!gsap || !fabrica || alvos == null) return null;
  try {
    return fabrica(alvos, gsap) || null;
  } catch (erro) {
    console.warn(`Animação ${nome} ignorada:`, erro);
    return null;
  }
}

// Para uma animação contínua (A15) e devolve as peças à posição do CSS.
export function parar(anim) {
  const gsap = gsapOuNulo();
  if (!gsap || !anim) return;
  const alvos = typeof anim.getChildren === "function"
    ? anim.getChildren(true, true, false).flatMap((t) => t.targets())
    : anim.targets();
  anim.kill();
  if (alvos.length) gsap.set(alvos, { clearProps: "transform" });
}

// Leva toda animação pendente ao estado final, na hora. "Pendente" inclui a
// que acabou de ser criada e ainda não rodou o 1º quadro (isActive() ainda
// é false nesse instante); pausadas de propósito ficam como estão.
export function concluirTudo() {
  const gsap = gsapOuNulo();
  if (!gsap) return;
  gsap.globalTimeline.getChildren(false, true, true).forEach((anim) => {
    if (anim.paused() || anim.totalProgress() >= 1) return;
    if (anim.repeat() === -1) anim.pause();   // repetição infinita não tem fim: para onde está
    else anim.totalProgress(1);
  });
}

// Chamado uma vez pelo app.js. Pode ser chamado de novo sem efeito.
export function iniciarAnimacoes() {
  if (iniciado) return;
  iniciado = true;

  const gsap = gsapOuNulo();
  if (gsap && typeof gsap.matchMedia === "function") {
    // Guia §8.1: as duas condições passam pelo gsap.matchMedia().
    gsap.matchMedia().add(
      { movimento: "(prefers-reduced-motion: no-preference)",
        reduzido: CONSULTA_REDUZIDO },
      (contexto) => {
        reduzido = Boolean(contexto.conditions.reduzido);
        if (reduzido) concluirTudo();
      });
  } else if (window.matchMedia) {
    const consulta = window.matchMedia(CONSULTA_REDUZIDO);
    consulta.addEventListener("change", (ev) => { reduzido = ev.matches; });
  }

  // Interrupção: qualquer tecla ou clique termina a animação e segue adiante.
  const interromper = () => concluirTudo();
  document.addEventListener("keydown", interromper, { capture: true });
  document.addEventListener("pointerdown", interromper, { capture: true });
}
