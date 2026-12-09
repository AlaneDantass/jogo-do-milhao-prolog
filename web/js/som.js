// =============================================================================
// som.js — trilha adaptativa e efeitos do jogo (Tone.js local: vendor/Tone.js).
// Efeitos: sintetizados na hora. Trilha: amostras de piano (web/audio/piano/,
// Salamander Grand Piano, CC BY 3.0, ver LEIA-ME.txt da pasta).
//
// Regras:
//   - Só toca depois de um toque ou tecla (política dos navegadores). Antes
//     disso cue() e a música ficam em silêncio e o jogo funciona igual.
//   - Botão de som sempre à mão (início e mesa de jogo); a escolha fica em
//     localStorage. Ligado por padrão: troque SOM_PADRAO para false se quiser
//     que comece mudo.
//   - Tone.js é carregado só se o som estiver ligado (script injetado, ocioso).
//   - Falha de áudio nunca derruba o jogo: tudo dentro de try/catch.
//   - Os cues seguem o catálogo de animações A1–A16 (design-guide §8.2);
//     app.js chama cue() no mesmo ponto em que chama animar().
// =============================================================================

const CHAVE = "milhao.som";
const SOM_PADRAO = true;
const CAMINHO_TONE = "/js/vendor/Tone.js";
const MUDO = -60; // dB: inaudível

let ligado = lerPreferencia();
let carregando = null;
let G = null;            // grafo de áudio (criado depois do primeiro toque)
let jogando = false;     // há pergunta na tela: a música deve tocar
let rodada = 1;
let musicaOn = false;
let dialogoAberto = false;
let relogioDuck = null;
let relogioParada = null;

function lerPreferencia() {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === null ? SOM_PADRAO : v === "ligado";
  } catch {
    return SOM_PADRAO;
  }
}

// ---------------------------------------------------------------------------
// Carga do Tone.js e liberação do áudio
// ---------------------------------------------------------------------------
function carregarTone() {
  if (window.Tone) return Promise.resolve(window.Tone);
  if (!carregando) {
    carregando = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = CAMINHO_TONE;
      s.onload = () => resolve(window.Tone);
      s.onerror = () => { carregando = null; reject(new Error("Tone.js não carregou")); };
      document.head.append(s);
    });
  }
  return carregando;
}

// Amostras do piano (Salamander Grand Piano, CC BY 3.0 - Alexander Holm). 13 arquivos,
// ~1 MB, baixados uma vez; o Tone.Sampler transpõe as notas que ficam entre eles.
const CAMINHO_PIANO = "/audio/piano/";
const AMOSTRAS_PIANO = {
  A1: "A1.mp3", C2: "C2.mp3", "F#2": "Fs2.mp3", A2: "A2.mp3", C3: "C3.mp3", "F#3": "Fs3.mp3",
  A3: "A3.mp3", C4: "C4.mp3", "F#4": "Fs4.mp3", A4: "A4.mp3", C5: "C5.mp3", "F#5": "Fs5.mp3", A5: "A5.mp3",
};
let pianoBufs = null;
const GANHO_PIANO = 11; // dB: as amostras são baixas perto dos efeitos

function carregarPiano() {
  if (!pianoBufs) {
    pianoBufs = carregarTone().then((T) => new Promise((resolve, reject) => {
      const b = new T.ToneAudioBuffers({
        urls: AMOSTRAS_PIANO, baseUrl: CAMINHO_PIANO,
        onload: () => resolve(b),
        onerror: (e) => reject(e),
      });
    })).catch((e) => { pianoBufs = null; throw e; });
  }
  return pianoBufs;
}

// Chamado em cada toque/tecla até o áudio estar liberado.
function desbloquear() {
  if (!ligado || G) return;
  try {
    if (window.Tone) {
      // Safari exige o resume() dentro do gesto: chamar já, sem await antes.
      window.Tone.start().then(liberado).catch(() => {});
    } else {
      carregarTone().then((T) => T.start()).then(liberado).catch(() => {});
    }
  } catch { /* sem áudio: segue mudo */ }
}

function liberado() {
  if (G || !ligado) return;
  G = criarGrafo();
  G.seqs.forEach((q) => q.start(0));
  carregarPiano().then((b) => { if (G) G.ligarPiano(b); }).catch(() => { /* sem piano: só os efeitos */ });
  document.removeEventListener("pointerdown", desbloquear, true);
  document.removeEventListener("keydown", desbloquear, true);
  if (jogando) iniciarMusica();
}

// ---------------------------------------------------------------------------
// Grafo de áudio. Tudo vira o objeto g, para o teste offline reaproveitar.
// ---------------------------------------------------------------------------
function criarGrafo() {
  const T = window.Tone;
  const limiter = new T.Limiter(-2).toDestination();
  const duck = new T.Volume(0).connect(limiter);           // abaixa a música em A4/A11
  const musica = new T.Volume(MUDO).connect(duck);          // entra e sai em fade
  const sfx = new T.Volume(-4).connect(limiter);

  // --- Camadas da música (cada uma com Volume próprio) ---
  // Só piano. Ré maior, progressão I-V-vi-IV (D, A, Bm, G): clara e animada, boa para
  // concentrar. Cada acorde dura 1 compasso; as sequências repetem a cada 4 compassos.
  // Objetos, não arrays: o Tone.Sequence trata array aninhado como subdivisão do passo.
  // Os Samplers só existem depois que as amostras chegam (ligarPiano); até lá as
  // sequências rodam em silêncio.
  const camada = (nivel) => new T.Volume(nivel).connect(musica);
  const vPad = camada(MUDO);
  const vBaixo = camada(MUDO);
  const vAcento = camada(MUDO);
  const vArp = camada(MUDO);
  const acordes = [
    { pad: ["D3", "F#3", "A3"], raiz: "D2", quinta: "A2", oitava: "D3", arp: ["D4", "F#4", "A4", "D5"] },
    { pad: ["C#3", "E3", "A3"], raiz: "A1", quinta: "E2", oitava: "A2", arp: ["A4", "C#5", "E5", "A5"] },
    { pad: ["B2", "D3", "F#3"], raiz: "B1", quinta: "F#2", oitava: "B2", arp: ["B4", "D5", "F#5", "B5"] },
    { pad: ["B2", "D3", "G3"], raiz: "G1", quinta: "D2", oitava: "G2", arp: ["B4", "D5", "G5", "D5"] },
  ];
  const piano = {}; // pad, baixo, acento, arp (Samplers)

  // Acordes longos de fundo: piano suave, pedal "pisado" (release longo), filtro que tira o brilho.
  const seqPad = new T.Sequence((t, a) => { if (piano.pad) piano.pad.triggerAttackRelease(a.pad, "1m", t, 0.42); },
    acordes, "1m");

  // Baixo: raiz, oitava e quinta em colcheias, no registro grave do piano.
  const passos = ["raiz", null, "oitava", null, "quinta", null, "oitava", "quinta"];
  const notasBaixo = acordes.flatMap((c) => passos.map((p) => (p ? { n: c[p], v: p === "raiz" ? 0.7 : 0.5 } : null)));
  const seqBaixo = new T.Sequence((t, x) => { if (x && piano.baixo) piano.baixo.triggerAttackRelease(x.n, "8n", t, x.v); },
    notasBaixo, "8n");

  // Acentos (rodadas finais): o acorde uma oitava acima, leve, nos tempos 2 e 4.
  const acima = (ns) => ns.map((n) => new T.Frequency(n).transpose(12).toNote());
  const notasAcento = acordes.flatMap((c) => {
    const ac = { n: acima(c.pad) };
    return [null, null, ac, null, null, null, ac, null];
  });
  const seqAcento = new T.Sequence((t, x) => { if (x && piano.acento) piano.acento.triggerAttackRelease(x.n, "8n", t, 0.38); },
    notasAcento, "8n");

  // Melodia (arpejo) em piano, com um eco curto e discreto de sala.
  const ordem = [0, 2, 1, 3, 2, 1, 3, 2];
  const notasArp = acordes.flatMap((c) => ordem.map((i, k) => ({ n: c.arp[i], v: k % 4 === 0 ? 0.62 : 0.48 })));
  const seqArp = new T.Sequence((t, x) => { if (piano.arp) piano.arp.triggerAttackRelease(x.n, "8n", t, x.v); },
    notasArp, "8n");

  // Cria os Samplers a partir das amostras já carregadas (as mesmas para os quatro).
  function ligarPiano(bufs) {
    if (piano.pad) return;
    const urls = Object.fromEntries(Object.keys(AMOSTRAS_PIANO).map((n) => [n, bufs.get(n)]));
    const novo = (release, ...cadeia) => {
      const s = new T.Sampler({ urls, release });
      s.volume.value = GANHO_PIANO;
      s.chain(...cadeia);
      return s;
    };
    piano.pad = novo(2.2, new T.Filter(2200, "lowpass"), vPad);
    piano.baixo = novo(0.5, vBaixo);
    piano.acento = novo(0.8, new T.Filter(3500, "lowpass"), vAcento);
    piano.arp = novo(0.9, new T.FeedbackDelay({ delayTime: "8n.", feedback: 0.2, wet: 0.16 }), vArp);
  }

  // --- Vozes de efeitos ---
  const bip = new T.PolySynth(T.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.003, decay: 0.14, sustain: 0, release: 0.1 },
  }).connect(sfx);
  const grave = new T.Synth({
    oscillator: { type: "sawtooth" },
    envelope: { attack: 0.005, decay: 0.35, sustain: 0.15, release: 0.25 },
  }).connect(new T.Filter(900, "lowpass").connect(sfx));
  const quadrada = new T.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.004, decay: 0.12, sustain: 0.05, release: 0.08 },
  }).connect(new T.Filter(1800, "lowpass").connect(sfx));
  quadrada.volume.value = -6;
  const fanfarra = new T.PolySynth(T.Synth, {
    oscillator: { type: "sawtooth" },
    envelope: { attack: 0.02, decay: 0.2, sustain: 0.6, release: 0.7 },
  }).connect(new T.Filter(2600, "lowpass").connect(sfx));
  fanfarra.volume.value = -10;
  const surdo = new T.MembraneSynth({
    pitchDecay: 0.03, octaves: 4,
    envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.1 },
  }).connect(sfx);
  const filtroVento = new T.Filter({ type: "bandpass", Q: 1.2, frequency: 400 }).connect(sfx);
  const vento = new T.NoiseSynth({
    noise: { type: "pink" },
    envelope: { attack: 0.06, decay: 0.3, sustain: 0, release: 0.05 },
  }).connect(filtroVento);
  vento.volume.value = 9; // o ruído filtrado sai baixo perto dos tons
  const tique = new T.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0 },
  }).connect(new T.Filter(3000, "highpass").connect(sfx));
  tique.volume.value = -6;

  return {
    T, limiter, duck, musica, sfx,
    camadas: { pad: vPad, baixo: vBaixo, acento: vAcento, arp: vArp },
    seqs: [seqPad, seqBaixo, seqAcento, seqArp],
    ligarPiano,
    vozes: { bip, grave, quadrada, fanfarra, surdo, vento, filtroVento, tique },
  };
}

// ---------------------------------------------------------------------------
// Cues dos efeitos (g = grafo, t0 = instante base)
// ---------------------------------------------------------------------------
function whoosh(g, t, dur, de, ate) {
  const { vento, filtroVento } = g.vozes;
  filtroVento.frequency.cancelScheduledValues(t);
  filtroVento.frequency.setValueAtTime(de, t);
  filtroVento.frequency.exponentialRampToValueAtTime(ate, t + dur);
  vento.triggerAttackRelease(dur, t);
}

function tocarCue(g, nome, alvos, t0) {
  const T = g.T;
  const { bip, grave, quadrada, fanfarra, surdo, tique } = g.vozes;
  const t = t0 + 0.02;
  switch (nome) {
    case "A2": // nova pergunta
      whoosh(g, t, 0.35, 300, 2200);
      break;
    case "A3": // escolher alternativa
      bip.triggerAttackRelease("A5", 0.07, t, 0.6);
      break;
    case "A4": // confirmar: 4 lâmpadas em sequência (800 ms)
      ["D4", "E4", "F4", "A4"].forEach((n, i) => bip.triggerAttackRelease(n, 0.09, t + i * 0.2, 0.5));
      surdo.triggerAttackRelease("D1", 0.2, t, 0.8);
      break;
    case "A5": // resposta correta
      ["D4", "F#4", "A4", "D5"].forEach((n, i) => bip.triggerAttackRelease(n, 0.12, t + i * 0.06, 0.7));
      fanfarra.triggerAttackRelease(["D4", "A4", "D5", "F#5"], 0.5, t + 0.28, 0.6);
      break;
    case "A6": { // sobe um degrau: dois "dings" a partir da nota da rodada
      const raiz = T.Frequency("D4").transpose(Math.min(rodada, 10));
      bip.triggerAttackRelease(raiz.toNote(), 0.09, t + 0.05, 0.6);
      bip.triggerAttackRelease(raiz.transpose(7).toNote(), 0.14, t + 0.17, 0.6);
      break;
    }
    case "A7": // resposta errada
      ["Bb2", "A2", "E2"].forEach((n, i) => grave.triggerAttackRelease(n, 0.4, t + i * 0.18, 0.9));
      break;
    case "A8": // pulo aceito: cartão sai e outro entra
      whoosh(g, t, 0.25, 250, 1800);
      whoosh(g, t + 0.25, 0.3, 1800, 400);
      break;
    case "A9": // pulo recusado: "não, não"
      quadrada.triggerAttackRelease("E4", 0.12, t, 0.8);
      quadrada.triggerAttackRelease("C4", 0.2, t + 0.2, 0.8);
      break;
    case "A16": // lâmpada do pulo apaga
      bip.triggerAttackRelease("G3", 0.1, t + 0.05, 0.4);
      break;
    case "A10": { // Cartas: 3 viradas + um risco por alternativa eliminada
      [0, 0.15, 0.3].forEach((d) => tique.triggerAttackRelease("32n", t + d, 0.9));
      const n = alvos && alvos.eliminadas ? alvos.eliminadas.length : 0;
      for (let i = 0; i < n; i += 1) {
        tique.triggerAttackRelease("16n", t + 0.45 + i * 0.12, 0.7);
        bip.triggerAttackRelease("C3", 0.1, t + 0.45 + i * 0.12, 0.4);
      }
      break;
    }
    case "A11": // diálogo de Parar
      bip.triggerAttackRelease("A4", 0.12, t, 0.6);
      bip.triggerAttackRelease("E5", 0.2, t + 0.12, 0.6);
      break;
    case "A12": { // ganhou o milhão (1,5 s)
      fanfarra.triggerAttackRelease(["D3", "A3", "D4", "F#4"], 0.35, t, 0.8);
      fanfarra.triggerAttackRelease(["G3", "B3", "D4", "G4"], 0.35, t + 0.3, 0.8);
      fanfarra.triggerAttackRelease(["D3", "A3", "D4", "F#4", "A4"], 1.2, t + 0.6, 0.9);
      ["A5", "D6", "F#6", "A6", "D6", "A5", "F#6", "D6"].forEach((n, i) =>
        bip.triggerAttackRelease(n, 0.08, t + 0.5 + i * 0.13, 0.35));
      break;
    }
    case "A14": // carimbos da Inspeção
      [0, 0.15, 0.3, 0.45].forEach((d) => {
        surdo.triggerAttackRelease("G1", 0.12, t + d, 0.7);
        tique.triggerAttackRelease("32n", t + d, 0.6);
      });
      break;
    default: // A1, A13, A15: sem som de propósito
      break;
  }
}

// ---------------------------------------------------------------------------
// Música adaptativa
// ---------------------------------------------------------------------------
// Tensão sobe com energia, não com escuridão: mais camadas e andamento mais vivo.
//   rodadas 1-3: acordes + melodia suave | 4-6: + baixo | 7-9: + acentos | 10: tudo mais forte
function niveisDaRodada(r) {
  const n = { pad: -6, arp: -17, baixo: MUDO, acento: MUDO };
  if (r >= 4) { n.arp = -13; n.baixo = -12; }
  if (r >= 7) { n.pad = -7; n.arp = -11; n.baixo = -11; n.acento = -15; }
  if (r >= 10) { n.arp = -9; n.baixo = -10; n.acento = -13; }
  return n;
}
const bpmDaRodada = (r) => (r >= 10 ? 114 : r >= 7 ? 108 : r >= 4 ? 102 : 96);

function aplicarRodada(g, r, rampa) {
  const n = niveisDaRodada(r);
  Object.entries(g.camadas).forEach(([nome, vol]) => vol.volume.rampTo(n[nome], rampa));
  g.T.Transport.bpm.rampTo(bpmDaRodada(r), rampa + 0.5);
}

// As sequências são agendadas uma única vez (em liberado()). Tocar e parar a música
// é só fade de volume + Transport.start()/pause(): parar e reiniciar o Transport e as
// sequências várias vezes fazia o Tone.js lançar "RangeError ... -2e-12" e travar.
function iniciarMusica() {
  if (!G || !ligado) return;
  const T = G.T;
  clearTimeout(relogioParada);
  if (!musicaOn) {
    musicaOn = true;
    aplicarRodada(G, rodada, 0.1);
    G.musica.volume.cancelScheduledValues(T.now());
    G.musica.volume.rampTo(-8, 1);
  } else {
    aplicarRodada(G, rodada, 1.5);
  }
  if (T.Transport.state !== "started") {
    T.Transport.bpm.value = bpmDaRodada(rodada);
    T.Transport.start();
  }
}

function pararMusica(seg) {
  if (!G || !musicaOn) return;
  musicaOn = false;
  G.musica.volume.rampTo(MUDO, Math.max(seg, 0.02));
  clearTimeout(relogioParada);
  relogioParada = setTimeout(() => {
    if (!musicaOn && G) G.T.Transport.pause();
  }, seg * 1000 + 150);
}

function abaixar(db, seg) {
  if (!G) return;
  G.duck.volume.rampTo(db, seg);
}

function soltarDuckDepois(ms) {
  clearTimeout(relogioDuck);
  relogioDuck = setTimeout(() => { if (!dialogoAberto) abaixar(0, 0.8); }, ms);
}

// ---------------------------------------------------------------------------
// API usada pelo app.js
// ---------------------------------------------------------------------------
export function cue(nome, alvos) {
  if (alvos == null || !ligado || !G) return;   // sem alvo, animar() também não anima
  try {
    tocarCue(G, nome, alvos, G.T.now());
    if (nome === "A4") { abaixar(-9, 0.15); soltarDuckDepois(2200); }
    if (nome === "A5" || nome === "A7" || nome === "A12") { clearTimeout(relogioDuck); abaixar(0, 0.4); }
    if (nome === "A7") pararMusica(0.4);
    if (nome === "A11") { dialogoAberto = true; abaixar(-12, 0.2); }
  } catch (e) { console.warn("som: cue ignorado", nome, e); }
}

export function musicaEmJogo(r) {
  jogando = true;
  rodada = r;
  if (!G || !ligado) return;
  try {
    if (musicaOn) aplicarRodada(G, r, 1.5); else iniciarMusica();
  } catch (e) { console.warn("som: música ignorada", e); }
}

// Para testes e diagnóstico.
export const estadoInterno = () => ({ ligado, jogando, musicaOn, pronto: !!G, rodada, duckDb: G ? Math.round(G.duck.volume.value) : null });

export function musicaParar() {
  jogando = false;
  try { pararMusica(0.6); } catch { /* ignora */ }
}

// ---------------------------------------------------------------------------
// Botões e preferência
// ---------------------------------------------------------------------------
function desenharBotoes() {
  document.querySelectorAll("[data-som-botao]").forEach((b) => {
    b.setAttribute("aria-checked", String(ligado));
    const estado = b.querySelector(".som-estado");
    if (estado) estado.textContent = ligado ? "ligado" : "desligado";
  });
}

function alternar() {
  ligado = !ligado;
  try { localStorage.setItem(CHAVE, ligado ? "ligado" : "desligado"); } catch { /* sem armazenamento */ }
  desenharBotoes();
  if (!ligado) {
    try { pararMusica(0.15); } catch { /* ignora */ }
    return;
  }
  document.addEventListener("pointerdown", desbloquear, true);
  document.addEventListener("keydown", desbloquear, true);
  if (G) {
    if (jogando) iniciarMusica();
  } else {
    desbloquear(); // o clique no botão já é o gesto
  }
}

export function iniciarSom() {
  document.querySelectorAll("[data-som-botao]").forEach((b) => b.addEventListener("click", alternar));
  desenharBotoes();
  // Aba em segundo plano: a música para (bateria e cortesia) e volta ao reabrir.
  document.addEventListener("visibilitychange", () => {
    try {
      if (document.hidden) pararMusica(0.2);
      else if (jogando && ligado) iniciarMusica();
    } catch { /* ignora */ }
  });
  const dialogo = document.getElementById("dialogo-parar");
  if (dialogo) {
    dialogo.addEventListener("close", () => { dialogoAberto = false; abaixar(0, 0.4); });
  }
  if (ligado) {
    document.addEventListener("pointerdown", desbloquear, true);
    document.addEventListener("keydown", desbloquear, true);
    const cedo = () => carregarTone().then(carregarPiano).catch(() => {});
    if ("requestIdleCallback" in window) window.requestIdleCallback(cedo, { timeout: 3000 });
    else setTimeout(cedo, 1500);
  }
}

// ---------------------------------------------------------------------------
// Medição offline (teste): renderiza cada cue sem tocar nada e devolve pico e
// energia. Uso: (await import("/js/som.js")).medirCues()
// ---------------------------------------------------------------------------
export async function medirCues() {
  const T = await carregarTone();
  const bufs = await carregarPiano();
  const alvos = { eliminadas: [1, 2] };
  const nomes = ["A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A14", "A16"];
  const medida = (buf) => {
    const d = buf.getChannelData(0);
    let pico = 0; let soma = 0; let ultimo = 0;
    for (let i = 0; i < d.length; i += 1) {
      const a = Math.abs(d[i]);
      if (a > pico) pico = a;
      if (a > 0.005) ultimo = i;
      soma += d[i] * d[i];
    }
    return { pico: +pico.toFixed(3), rms: +Math.sqrt(soma / d.length).toFixed(4), duracaoS: +(ultimo / buf.sampleRate).toFixed(2) };
  };
  const out = {};
  for (const nome of nomes) {
    const buf = await T.Offline(() => { tocarCue(criarGrafo(), nome, alvos, 0); }, 3);
    out[nome] = medida(buf);
  }
  // Música: 6 s de cada patamar de tensão.
  for (const r of [1, 5, 8, 10]) {
    const buf = await T.Offline(({ transport }) => {
      const g = criarGrafo();
      g.ligarPiano(bufs);
      const n = niveisDaRodada(r);
      Object.entries(g.camadas).forEach(([k, vol]) => { vol.volume.value = n[k]; });
      g.musica.volume.value = -8;
      transport.bpm.value = bpmDaRodada(r);
      g.seqs.forEach((s) => s.start(0));
      transport.start(0);
    }, 6);
    out[`musica_rodada_${r}`] = medida(buf);
  }
  return out;
}
