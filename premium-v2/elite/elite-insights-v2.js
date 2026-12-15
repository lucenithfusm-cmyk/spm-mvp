
(() => {
  'use strict';
  // Elite-only; shared Control and original SPM insight controllers are untouched.
  if (window.SPM_ELITE_INSIGHTS) return;
  const CARD_SET = [{"n":1,"title":"Conocerte es el primer avance","line":"Comprender tu respuesta es el primer paso.","image":"/premium-v2/elite/assets/insights/elite-insight-01.png","audio":"/premium-v2/elite/assets/insights/elite-insight-01-deep.mp3","accent":"#3edbcb"},{"n":2,"title":"Tu experiencia tiene contexto","line":"Tu realidad orienta el recorrido.","image":"/premium-v2/elite/assets/insights/elite-insight-02.png","audio":"/premium-v2/elite/assets/insights/elite-insight-02-deep.mp3","accent":"#9cc19a"},{"n":3,"title":"Las áreas se conectan","line":"Firmeza, control, deseo y confianza se relacionan.","image":"/premium-v2/elite/assets/insights/elite-insight-03.png","audio":"/premium-v2/elite/assets/insights/elite-insight-03-deep.mp3","accent":"#58c5f5"},{"n":4,"title":"También hay recursos en ti","line":"Lo que ya funciona también guía tu avance.","image":"/premium-v2/elite/assets/insights/elite-insight-04.png","audio":"/premium-v2/elite/assets/insights/elite-insight-04-deep.mp3","accent":"#ddb288"},{"n":5,"title":"Tu ruta necesita un orden","line":"Prioridades claras. Prácticas con propósito.","image":"/premium-v2/elite/assets/insights/elite-insight-05.png","audio":"/premium-v2/elite/assets/insights/elite-insight-05-deep.mp3","accent":"#75d5c5"},{"n":6,"title":"Tu salud completa la lectura","line":"Tu salud forma parte de la lectura.","image":"/premium-v2/elite/assets/insights/elite-insight-06.png","audio":"/premium-v2/elite/assets/insights/elite-insight-06-deep.mp3","accent":"#b8d2a4"},{"n":7,"title":"Estamos uniendo las piezas","line":"Tus respuestas se convierten en prioridades claras.","image":"/premium-v2/elite/assets/insights/elite-insight-07.png","audio":"/premium-v2/elite/assets/insights/elite-insight-07-deep.mp3","accent":"#e1b879"},{"n":8,"title":"Ahora puedes avanzar con dirección","line":"De tu evaluación a una ruta para ti.","image":"/premium-v2/elite/assets/insights/elite-insight-08.png","audio":"/premium-v2/elite/assets/insights/elite-insight-08-deep.mp3","accent":"#d9cfaa"}];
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
