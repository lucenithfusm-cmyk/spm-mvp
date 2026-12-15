
(() => {
  'use strict';
  // Elite-only; shared Control and original SPM insight controllers are untouched.
  if (window.SPM_ELITE_INSIGHTS) return;
  const CARD_SET = [{"n":1,"title":"Conocerte es el primer avance","line":"Comprender tu respuesta es el primer paso.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__3/-t-e-x-t_-t-o_-i-m-a-g-e-7723ecb2-c5b8-4796-814b-b1b985a10247.png?Expires=2112662665&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=mNl3pdnfXlRKHEPmTRDLFSucVdM0e3bVOVvdHP5SrU99PHSxOjDdl7cswhyD3L~8ghnLrlahT7jF~hU5aQPYSlT10XR8Avq2s0muGaL8xMe8eWS4nXXDxKMlPor1KWfdGoEY6VB7XgX1bovt4M3j-GxdU5LRvP~vrPD5mu7Zww8m2CSiHk95ZbX~Zj4NJSsWdoVexNPystQzlR0-CS4IPjGjwbKutEGkCBROUqdZE2SabWi9u-4ftOIQtxKRmLISLJWFA7HPpAWKoOu52eaDnUFbkflNQOf7xfzZxjuO4SP7B9myeWneDhyBiL6OXafIeuqIzyAgfdqSZ3VlnyhyqA__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/fb6636a6-5d59-4b38-8785-f72253b5eb90.mp3","accent":"#3edbcb"},{"n":2,"title":"Tu experiencia tiene contexto","line":"Tu realidad orienta el recorrido.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__2/-t-e-x-t_-t-o_-i-m-a-g-e-c449598d-3290-40d8-92aa-e8e3cd0980a8.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=Rqk~r16SNDB73qQVwTsHTavrsahxbOwdrVOxP23iQJ3RsjELo~u3aplXfQH2hjNCAz4iqZZyK3~KNqeZ~TP49Fs~HMdkBtIJfwSSMRjE1i8DkmcQtRYxdzI4U9FTe3i1Vyq7cLbG21Hl8SfmIJi49gr3PeIvFffBGhpI3W6a3-H829sSmcLvGc5c0aMnB1cfPdszdGLMJlkWKJ3v3xlz~3hLdrnqgLMz7GAzzObOFJcWvvRrywuQ53G4xiykID2~kNxqYQNtSvxFs3CprTs~KgQ797CNKw~UKDMBUbJpAdMSySU3u-9dzSUx6XsEpSWLGVqOZKtn7zqxaJmZTvOH~A__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/849c0a79-d6dd-42a9-9f43-26fcd286afd3.mp3","accent":"#9cc19a"},{"n":3,"title":"Las áreas se conectan","line":"Firmeza, control, deseo y confianza se relacionan.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__3/-t-e-x-t_-t-o_-i-m-a-g-e-e9b8eccc-aebf-4a57-8d95-6867156802db.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=Rvnq-k~XcrE5Nmk9-5WrX7DoKZyJ~abeug4P1uvCAVb8befI1z8tIDbaptHrud9N5qmSlG-1GkErkdCwY6sCLjLerdsv0EGLmYO8x4l6TZjaVaZkvdtwO~5IgzKlQRk3eenHanqO36W2ikBb-5Ycuq5YmbRXSyL7KlrHlwkzL9Wp5B-nQHju7umL7CBlhhH0o0otckQTAiaImqot6pToEFKBGnzY6JWV-JPL9JJXqeIazZYebgSnYXJwKMFtX-YCz64Wyrs-u-SWvrCLKexchChzKrA-T0mXmwglK7MNREtkimVsrRWIFyZ0V9kR62cpOLyIRpARmG4rh2TyN~uIGQ__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/211ac370-c6f7-41f1-8b63-393422d69cd8.mp3","accent":"#58c5f5"},{"n":4,"title":"También hay recursos en ti","line":"Lo que ya funciona también guía tu avance.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__3/-t-e-x-t_-t-o_-i-m-a-g-e-aee30699-7455-47be-8aa8-d039792f9727.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=Lwfj9SZcR3ZTWJe1RBeDqJ56dRQLTX9aSUQaW0kan~sdW2uJWTzLVDUurR6Gfmesw7eWNRBSb4QeBePbknMJLZDEKTjtswt8JOHJHJLJk83PlkWftc5aoE7jaGcBPmHsmydjP-ffnhIyp6Xx1gNFlq2SUOMeAAAgHRBbFOi0evyfYIQ~F23P5XbGOD-19VqdhuoyNib7A~CQr66viU0Rx9YCDNRAH9uY84goJqGEIGSgKZzWvlr1QC7eZZ5fc8L5sS8JRyNRwt4MF1-Tday17trtPsk7AGJLmSj7VMnJDD1ptfTlv0s9~jFUAq9iT9xc1Zt3ALh9yzQdPrbGFmjNvA__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/ae148263-9c5c-49b4-8bd2-ac062c62e5d7.mp3","accent":"#ddb288"},{"n":5,"title":"Tu ruta necesita un orden","line":"Prioridades claras. Prácticas con propósito.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__2/-t-e-x-t_-t-o_-i-m-a-g-e-bd69e29c-7bf4-4bb7-94fb-fec6a9ad8a71.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=Bzg4YHwJ2QX5ugjdnT~Ga7niS-orK0pJWter-9EvuQZiogC42AxH25CEHEniTF5jwTHC6EFpCryAL696VWRfu0hhXUmzWfVDmJNQ~cPwENbmvVE3T8ndQJN5NLGgYbpwciJ4yEWxfefZvN2ljprcjONVqSdjnxGobZnLtMsjnGr2j3Z~Vsj4xO~TMKxYsCXIb7iSIw5mceOmSZLUC46MyB~JkEtkUxYUEIEjcozX3PQU3HQXB8CWTwHsY6~v0j495Em8EACBPe1L8NW36gL3kLos~AGcDb95v7SJrchjaGSvphq6312YtNmHrFdD2fHFwQLvJyFPI~zRsiBJhY8MGg__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/c103ccf7-69ea-4a0c-b9b6-d54202567a8e.mp3","accent":"#75d5c5"},{"n":6,"title":"Tu salud completa la lectura","line":"Tu salud forma parte de la lectura.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__10/-t-e-x-t_-t-o_-i-m-a-g-e-19753b38-45a4-4f55-940f-4ce3798a6aa3.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=pnUL7isWXi~xiq5wZMxW8DBNrCORcrEMy7nwyAYcHxUv5HyFyx-DgARiSwwbxSH2fvoYVfV5dcGZvTx4QueXa~n4JJrmlwbtNW7AKqsvtVUPJCSXHFpmHibstW~VNVB0f432H212Hi4Fh5Vf~M8nUs4kqa~U8FvdKdYtr4BG-vOAB3CrhB6Irwe1C~DehM1spTyf1Iba5qrtMS4BHC~P4fSvBImv42-Kkx2qXcw0yxkFs2Q0SUBwgz27zVAnuM4hjGLtWZiAQoha-gEIueuNTA1~TG2v0V622PVkb31qTylSXC0POX0VH8GXcVLUg31Fh5fX3ENaV3VTm2QKAszINA__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/ab3abcd5-9420-45f5-9915-57961ba44ecc.mp3","accent":"#b8d2a4"},{"n":7,"title":"Estamos uniendo las piezas","line":"Tus respuestas se convierten en prioridades claras.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__6/-t-e-x-t_-t-o_-i-m-a-g-e-272f9b08-60b8-41ce-84da-5607657cb174.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=a4PrZ4a03uaXh7yh6rJiS49-6mfnNVrx3Pu32jITbl8rQXeuuZiK~YzyuN2MNqQboZBciG189cprasB3HWLD62eq8dBXulKbMlWsjPUTtNZ7AOv9H9dHZe0NXaIsizRJtT8DAI0zxcs6IrcdofunbGH-uryG1XtLcAuKQez3mcfkZNgbkyQXaKhngZnV32Z5FJ6IzxxUDtdgr6oReY3hh81o2K5SOBI0mx-5Nvt949hRmcdbegk30O6ySfE5ufrriBxyT8q6yBaB8g1S8pB2vyyNz05WkYaCG3Q9gkgbcFEeDiX~yZ48u-NkkdMMTIiWTm2irCqf6Qllnb3Co~p2BQ__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/4f9b0980-741d-4b6f-ab3d-b8ca884d295f.mp3","accent":"#e1b879"},{"n":8,"title":"Ahora puedes avanzar con dirección","line":"De tu evaluación a una ruta para ti.","image":"https://cms-toolkit-artifacts.artlist.io/content/-t-e-x-t_-t-o_-i-m-a-g-e-v1/media__5/-t-e-x-t_-t-o_-i-m-a-g-e-44ba77a8-6966-4e01-be99-1740b4c1ef1a.png?Expires=2112662881&Key-Pair-Id=K2ZDLYDZI2R1DF&Signature=ns6~yWbBUGib69iNpO1tETuJeAAF0VIC0UcY17PCiNIWp3pi2TpcLE0EVyV6X2w7gntorDFsLDK1BfLFRxZTsi4aztNAI0aaxuqXFjcAZxdF6O1LZteKjQd2f5xx3yvLx64jkJdTpL1cCSonfe111iZTEI-U3Leb1vUiEBHsZYHYkElAc2NEfggySlKhHL6VEb~eyJl2Ph6rLaYCuMvhaSQKjQgaCwm6S0D7b4xM~EKNHVWEuHrlojXwBXi6k~F3VKY1UX-X7r2CCjuCfoH7DycecUS~crsofw12HBc-4TAlJ1Bcb-1XDU1MyzrFO9UQNfOhxLywbwfcJ8y1ArWKxw__","audio":"https://storage.googleapis.com/adm--audio-playback--7d--public/mcp-preview/9dc65adc-c366-42ff-8090-a6df4b224eed.mp3","accent":"#d9cfaa"}];
  const byNumber = new Map(CARD_SET.map(card => [card.n, card]));
  const seen = new Set(), answered = new Set(), preloadedImages = new Map();
  let lastKnownTotal = 42;
  let active = null, player = null, playToken = 0, returnFocus = null;
  const recording = new Audio();
  recording.preload = 'auto';
  recording.playsInline = true;
  recording.setAttribute('playsinline', '');
  recording.setAttribute('aria-hidden', 'true');
  recording.hidden = true;

  function plan(total) {
    if (total >= 40) return [1, 2, 3, 4, 5, 6, 7, 8];
    if (total >= 32) return [1, 2, 3, 4, 5, 6, 8];
    if (total >= 24) return [1, 2, 3, 4, 6, 8];
    if (total >= 16) return [1, 2, 3, 5, 8];
    return [1, 2, 5, 8];
  }
  function mediaSource(card) { return card?.audio || ''; }
  function warmImage(card) {
    if (!card || preloadedImages.has(card.n)) return;
    const img = new Image(); img.decoding = 'async'; img.src = card.image;
    preloadedImages.set(card.n, img);
  }
  function prepareNext() {
    const nextId = plan(lastKnownTotal).find(id => !seen.has(id)) ?? 8;
    const next = byNumber.get(nextId);
    if (!next || seen.has(next.n)) return;
    warmImage(next);
    // Preloading a fixed approved MP3 never starts speech without a user gesture.
    if (recording.src !== mediaSource(next)) {
      recording.src = mediaSource(next);
      try { recording.load(); } catch {}
    }
  }
  function setStatus(message, phase) {
    if (!active) return;
    active.node.dataset.audioState = phase || 'idle';
    active.status.textContent = message;
    active.button.textContent = phase === 'playing' ? '■ Detener' : '▶ Escuchar';
    active.button.setAttribute('aria-pressed', String(phase === 'playing'));
  }
  function stopAudio() {
    playToken++;
    recording.onplaying = recording.onwaiting = recording.onended = recording.onerror = null;
    try { recording.pause(); recording.currentTime = 0; } catch {}
    player = null;
    if (active) {
      active.button.textContent = '▶ Escuchar';
      active.button.setAttribute('aria-pressed', 'false');
    }
  }
  function playCard(card) {
    if (!active || !card) return;
    stopAudio();
    if (!recording.src || recording.src !== mediaSource(card) || recording.error) {
      recording.src = mediaSource(card);
      try { recording.load(); } catch {}
    }
    const current = active, token = playToken;
    player = card.n;
    const valid = () => active === current && playToken === token;
    setStatus('Preparando el audio…', 'loading');
    recording.onplaying = () => { if (valid()) setStatus('Reproduciendo el insight.', 'playing'); };
    recording.onwaiting = () => { if (valid()) setStatus('Cargando el audio…', 'loading'); };
    recording.onended = () => { if (valid()) { player = null; setStatus('Mensaje finalizado. Continúa cuando quieras.', 'ended'); } };
    recording.onerror = () => { if (valid()) { player = null; setStatus('Audio no disponible. Pulsa Escuchar para reintentar.', 'error'); } };
    // Called immediately from the validated Next or the Play gesture, not a timer.
    try {
      const attempt = recording.play();
      if (attempt?.catch) attempt.catch(error => {
        if (!valid()) return;
        player = null;
        setStatus(error?.name === 'NotAllowedError'
          ? 'Pulsa Escuchar para iniciar el audio.'
          : 'No se pudo reproducir. Pulsa Escuchar para reintentar.', 'blocked');
      });
    } catch { if (valid()) setStatus('Pulsa Escuchar para reintentar.', 'error'); }
  }
  function close(advance = false) {
    const current = active; active = null;
    stopAudio();
    current?.node?.remove();
    if (returnFocus?.isConnected) returnFocus.focus?.({ preventScroll: true });
    returnFocus = null;
    if (advance && current) {
      seen.add(current.card.n);
      current.next?.();
      prepareNext();
    }
  }
  function display(card, next) {
    if (active) return;
    const overlay = document.createElement('div');
    overlay.className = 'spmEliteInsightOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', card.title);
    overlay.style.setProperty('--insight-accent', card.accent);
    overlay.innerHTML = '<section class="spmEliteInsightFrame"><img class="spmEliteInsightImage" width="576" height="1024" alt=""><div class="spmEliteInsightShade"></div><div class="spmEliteInsightContent"><div class="spmEliteInsightBrand">SPM <small>DIGITAL WELLNESS</small></div><div class="spmEliteInsightWords"><h2 class="spmEliteInsightTitle"></h2><p class="spmEliteInsightLine"></p></div><div class="spmEliteInsightBottom"><div class="spmEliteInsightStatus" role="status" aria-live="polite"></div><div class="spmEliteInsightActions"><button type="button" class="spmEliteInsightListen" aria-label="Escuchar o detener mensaje" aria-pressed="false">▶ Escuchar</button><button type="button" class="spmEliteInsightContinue">Continuar →</button></div></div></div></section>';
    overlay.querySelector('.spmEliteInsightImage').src = card.image;
    overlay.querySelector('.spmEliteInsightTitle').textContent = card.title;
    overlay.querySelector('.spmEliteInsightLine').textContent = card.line;
    overlay.querySelector('.spmEliteInsightImage').onerror = () => overlay.classList.add('spmEliteInsightImageFailed');
    const button = overlay.querySelector('.spmEliteInsightListen');
    const status = overlay.querySelector('.spmEliteInsightStatus');
    returnFocus = document.activeElement;
    active = { card, next, node: overlay, button, status };
    document.body.appendChild(overlay);
    overlay.querySelector('.spmEliteInsightFrame').appendChild(recording);
    button.onclick = event => {
      event.preventDefault();
      event.stopPropagation();
      if (player === card.n && !recording.paused) {
        stopAudio();
        setStatus('Audio detenido. Puedes escucharlo otra vez.', 'idle');
      } else playCard(card);
    };
    overlay.querySelector('.spmEliteInsightContinue').onclick = event => { event.preventDefault(); close(true); };
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape') event.preventDefault();
    });
    overlay.querySelector('.spmEliteInsightContinue').focus({ preventScroll: true });
    playCard(card);
    warmImage(byNumber.get(card.n + 1));
  }
  function snapshot() { return { version: 1, answered: [...answered], seen: [...seen] }; }
  function restore(value) {
    close(false); seen.clear(); answered.clear();
    if (value?.version === 1) {
      for (const id of Array.isArray(value.answered) ? value.answered : [])
        if (typeof id === 'string' && id.length < 120) answered.add(id);
      for (const id of Array.isArray(value.seen) ? value.seen : [])
        if (Number.isInteger(id) && byNumber.has(id)) seen.add(id);
    }
    prepareNext();
  }
  function reset() { lastKnownTotal = 42; restore(null); }
  function advance(questionId, next, ctx = {}) {
    if (active || typeof next !== 'function') return;
    if (typeof questionId !== 'string' || !questionId) { next(); return; }
    answered.add(questionId);
    if (ctx.editing) { next(); return; }
    const total = Math.max(1, Math.floor(Number(ctx.total) || answered.size));
    lastKnownTotal = total;
    const progression = plan(total);
    let n = null;
    if (ctx.isLast) {
      if (!seen.has(8)) n = 8;
    } else if (ctx.forcePending) {
      n = progression.find(id => id !== 8 && !seen.has(id)) ?? null;
    } else {
      const candidate = progression.find(id => id !== 8 && !seen.has(id));
      const order = progression.indexOf(candidate) + 1;
      if (candidate && answered.size >= Math.ceil(total * order / progression.length)) n = candidate;
    }
    if (!n) { next(); return; }
    const card = byNumber.get(n);
    if (!card) { next(); return; }
    display(card, () => { seen.add(n); next(); });
  }
  window.SPM_ELITE_INSIGHTS = Object.freeze({ snapshot, restore, reset, advance });
  window.SPM_ELITE_INSIGHTS_PREVIEW = Object.freeze({
    open(n) { close(false); const card = byNumber.get(Number(n)); if (card) display(card, null); },
    close() { close(false); },
    cards: CARD_SET.map(({n, title, line}) => ({n, title, line}))
  });
  prepareNext();
})();
