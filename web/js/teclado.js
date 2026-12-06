// =============================================================================
// teclado.js — atalhos do guia §9.2 e o interruptor ligado/desligado.
// Não chama a API: recebe as ações de app.js.
//   Sempre: Enter (confirmar / próxima tela) e Esc (cancelar confirmação).
//   Só com atalhos ligados: 1–4 (escolher), P (pular), C (Cartas).
// =============================================================================

const CHAVE = "milhao.atalhos";

export const atalhosLigados = () => localStorage.getItem(CHAVE) !== "desligados";

function desenharInterruptor(botao) {
  const ligado = atalhosLigados();
  botao.setAttribute("aria-checked", String(ligado));
  botao.querySelector("#atalhos-estado").textContent = ligado ? "ligados" : "desligados";
}

// acoes: { emJogo, barraVisivel, feedbackVisivel, escolher(n), confirmar(),
//          continuar(), mudar(), pular(), cartas() }
export function ligarTeclado(acoes) {
  const interruptor = document.getElementById("btn-atalhos");
  desenharInterruptor(interruptor);
  interruptor.addEventListener("click", () => {
    localStorage.setItem(CHAVE, atalhosLigados() ? "desligados" : "ligados");
    desenharInterruptor(interruptor);
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.defaultPrevented) return;
    if (!acoes.emJogo()) return;
    const emBotao = document.activeElement && document.activeElement.tagName === "BUTTON";

    if (ev.key === "Escape" && acoes.barraVisivel()) {
      ev.preventDefault();
      acoes.mudar();
      return;
    }
    if (ev.key === "Enter" && !emBotao) {
      if (acoes.barraVisivel()) { ev.preventDefault(); acoes.confirmar(); return; }
      if (acoes.feedbackVisivel()) { ev.preventDefault(); acoes.continuar(); return; }
    }
    if (!atalhosLigados() || ev.repeat) return;

    const tecla = ev.key.toLowerCase();
    if (["1", "2", "3", "4"].includes(tecla)) {
      if (acoes.escolher(Number(tecla))) ev.preventDefault();
    } else if (tecla === "p") {
      ev.preventDefault();
      acoes.pular();
    } else if (tecla === "c") {
      ev.preventDefault();
      acoes.cartas();
    }
  });
}
