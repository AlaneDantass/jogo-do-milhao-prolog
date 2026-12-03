// =============================================================================
// animacoes.js — único arquivo que usa o GSAP (arquitetura §13.3, guia §8).
// Lote 5: só a base. O catálogo A1–A16 entra no Lote 7.
//
// Regras (guia §8.1):
//   - O GSAP vem de /js/vendor/gsap.min.js (script defer, antes do app.js).
//     Se o arquivo faltar, toda função devolve null sem erro: o jogo funciona
//     igual, só sem movimento.
//   - prefers-reduced-motion: reduce → nada se move (animar devolve null).
//   - Qualquer tecla ou clique leva toda animação ativa ao estado final, antes
//     de teclado.js e app.js tratarem o evento (ouvinte na fase de captura).
//   - O estado vem do DOM: app.js aplica a classe antes; a animação só enfeita.
//   - Não muda estado do jogo e não chama a API.
// =============================================================================

const CONSULTA_REDUZIDO = "(prefers-reduced-motion: reduce)";

// Catálogo: nome do guia §8.2 ("A1"…"A16") → fábrica (alvos, gsap) → animação.
// Vazio no Lote 5. Cada fábrica só é chamada com GSAP presente e com
// movimento liberado.
const catalogo = {};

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

// animar(nome, alvos) → animação do GSAP ou null.
// null quando: sem GSAP, movimento reduzido, nome fora do catálogo, ou alvo
// ausente. Nunca lança erro para quem chama.
export function animar(nome, alvos) {
  const gsap = gsapOuNulo();
  const fabrica = catalogo[nome];
  if (!gsap || reduzido || !fabrica || alvos == null) return null;
  try {
    return fabrica(alvos, gsap) || null;
  } catch (erro) {
    console.warn(`Animação ${nome} ignorada:`, erro);
    return null;
  }
}

// Leva toda animação pendente ao estado final, na hora. "Pendente" inclui a
// que acabou de ser criada e ainda não rodou o 1º quadro (isActive() ainda
// é false nesse instante); pausadas de propósito ficam como estão.
export function concluirTudo() {
  const gsap = gsapOuNulo();
  if (!gsap) return;
  gsap.globalTimeline.getChildren(false, true, true).forEach((anim) => {
    if (anim.paused() || anim.totalProgress() >= 1) return;
    if (anim.repeat() === -1) anim.kill();   // repetição infinita não tem fim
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
