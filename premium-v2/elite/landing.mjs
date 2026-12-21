import { mountInitialReport } from './report-view.mjs?v=elite16final';
import { postEliteOperation, readReviewAssessment } from './assessment.mjs?v=elite20flow';

export function safeCheckoutURL(value, base) {
  try {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.origin !== new URL(base).origin || url.pathname !== '/elite/' || url.search || url.hash) return null;
    return url.href;
  } catch { return null; }
}

export async function mountEliteLanding(container, options = {}) {
  if (!container?.ownerDocument) throw new TypeError('Elite landing container required.');
  const document = container.ownerDocument, window = document.defaultView;
  const mode = document.body.dataset.eliteMode;
  const reviewPath = window.location.pathname.endsWith('/landing-review.html');
  if (!['live', 'review'].includes(mode) || reviewPath !== (mode === 'review')) {
    throw new Error('Unexpected landing mode.');
  }
  const fetcher = options.fetch ?? window.fetch?.bind(window);
  const navigate = options.navigate ?? (url => window.location.assign(url));
  let storage;
  if (mode === 'review') {
    try { storage = options.storage ?? window.sessionStorage; } catch { storage = null; }
  }
  const commercial = container.querySelector('[data-commercial]');
  const welcome = container.querySelector('[data-elite-welcome]');
  const unlock = container.querySelector('[data-unlock-template]');
  const offers = [...container.querySelectorAll('[data-offer]')];
  const price = commercial?.querySelector('.offer-price');
  const reportHost = container.querySelector('[data-report-container]');
  const status = container.querySelector('[data-landing-status]');
  const checkoutStatus = container.querySelector('[data-checkout-status]');
  const retry = container.querySelector('[data-landing-retry]');
  const evaluateLinks = container.querySelectorAll('[data-evaluate-link]');
  const commerceButtons = [...container.querySelectorAll('[data-start-program]')];
  const exampleBanner = document.querySelector('[data-review-example-banner]');
  if (!reportHost || !status || !checkoutStatus || !commercial || !price || !welcome || !unlock?.content || !offers.length || !commerceButtons.length) throw new Error('Landing structure is incomplete.');
  for (const link of evaluateLinks) link.href = mode === 'review' ? './evaluacion-review.html' : './evaluacion.html';
  let report = null, mounted = null, destroyed = false, checkingOut = false, loadVersion = 0;

  function message(element, text) { element.textContent = text; element.hidden = !text; }
  function canStart() {
    return report?.status === 'ready' && report.safety?.level !== 'urgent' && report.nextStep?.enabled === true;
  }
  function setCommercialAccess(enabled) {
    commercial.hidden = report?.safety?.level === 'urgent';
    welcome.hidden = !enabled;
    for (const offer of offers) {
      offer.hidden = !enabled;
      if (!enabled && offer.hasAttribute('data-initial-passed')) {
        offer.dataset.initialPassed = 'false';
        offer.dataset.finalVisible = 'false';
      }
    }
    for (const button of commerceButtons) {
      button.hidden = !enabled;
      button.disabled = !enabled;
      button.removeAttribute('aria-busy');
    }
    for (const link of evaluateLinks) link.hidden = enabled && link.hasAttribute('data-evaluate-fallback');
  }

  let fallbackTimer;
  function checkoutNote(text, href) {
    message(checkoutStatus, text);
    if (href) {
      const follow = document.createElement('a');
      follow.href = href;
      follow.textContent = 'Continuar a la página de pago';
      checkoutStatus.append(' ',follow);
    }
    const hide = document.createElement('button');
    hide.type='button';
    hide.textContent='Volver a mi informe';
    hide.onclick=()=>{message(checkoutStatus,'');reportHost.querySelector('[data-report-action="continue"]')?.focus();};
    checkoutStatus.append(hide);
  }
  async function checkout() {
    if (checkingOut || destroyed || !canStart()) return;
    if (mode === 'review') {
      navigate('./review.html');
      return;
    }
    const version = loadVersion;
    checkingOut = true;
    let redirected = false;
    const buttons = container.querySelectorAll('[data-start-program], [data-report-action="continue"]');
    buttons.forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
    clearTimeout(fallbackTimer);
    message(checkoutStatus, 'Abriendo la página de pago de SPM Elite…');
    try {
      const result = await postEliteOperation(fetcher, { op: 'checkout' });
      const url = safeCheckoutURL(result?.checkoutUrl, window.location.href);
      if (!url) throw Object.assign(new Error('Checkout unavailable'), { code: 'checkout_unavailable' });
      if (!destroyed && version === loadVersion && canStart()) {
        const resume = () => {
          if (destroyed || version !== loadVersion || !canStart()) return;
          checkoutNote('Tu página de pago está lista. Si sigues aquí, puedes continuar con el botón.',url);
          checkoutStatus.focus({preventScroll:true});
          checkingOut = false;
          buttons.forEach(button => { button.disabled = false; button.removeAttribute('aria-busy'); });
        };
        try { navigate(url); redirected = true; fallbackTimer=setTimeout(resume,12000); }
        catch { resume(); }
      }
    } catch (error) {
      if (destroyed || version !== loadVersion) return;
      const unavailable = error.code === 'checkout_unavailable';
      checkoutNote(unavailable
        ? 'La activación de SPM Elite todavía no está disponible desde este enlace. Tu informe inicial sigue disponible en esta página.'
        : 'No pudimos abrir la activación de SPM Elite. Revisa tu conexión e inténtalo de nuevo. Tu informe sigue en esta página.');
      checkoutStatus.focus({ preventScroll: true });
    } finally {
      if (!redirected && !destroyed && version === loadVersion) {
        checkingOut = false;
        buttons.forEach(button => { button.disabled = false; button.removeAttribute('aria-busy'); });
      }
    }
  }

  function reset() {
    clearTimeout(fallbackTimer);
    ++loadVersion;
    checkingOut = false;
    container.setAttribute('aria-busy', 'true');
    report = null; mounted?.destroy(); mounted = null;
    reportHost.replaceChildren(); setCommercialAccess(false);
    if (exampleBanner) { exampleBanner.hidden = true; exampleBanner.textContent = ''; }
    message(status, '');
    message(checkoutStatus, '');
    if (retry) retry.hidden = true;
  }

  async function load() {
    if (destroyed) return;
    reset();
    const version = loadVersion;
    message(status, 'Preparando tu informe inicial SPM.');
    try {
      let result;
      if (mode === 'review') {
        const record = readReviewAssessment(storage);
        if (!record) throw Object.assign(new Error('Assessment missing'), { code: 'assessment_missing' });
        if (exampleBanner && typeof record.exampleLabel === 'string' && record.exampleLabel.length <= 120) {
          exampleBanner.textContent = 'Caso ficticio · ' + record.exampleLabel;
          exampleBanner.hidden = false;
        }
        const assessment = options.assessment ?? window.ENGINE?.assessment;
        if (!assessment?.questions?.length) throw new Error('Approved catalogue unavailable.');
        const build = options.buildInitialReport ?? (await import('./report-model.mjs?v=elite16final')).buildInitialReport;
        if (destroyed || version !== loadVersion) return;
        const profile = window.SPM_ASSESSMENT_POLICY?.score(assessment.questions, record.motives, record.answers);
        result = { report: build({ profile, questions: assessment.questions, responseScales: assessment.responseScales, motives: record.motives, answers: record.answers }) };
      } else result = await postEliteOperation(fetcher, { op: 'preview' });
      if (result?.report?.kind !== 'initial') throw Object.assign(new Error('Invalid report'), { code: 'invalid_response' });
      if (destroyed || version !== loadVersion) return;
      report = result.report;
      // Only adjust the commercial heading, including reports saved before the copy update.
      const preview = canStart() && report.nextStep.title === 'Tu ruta de 28 días en Elite'
        ? { ...report, nextStep: { ...report.nextStep, title: 'Tu entrenamiento personalizado en Elite' } }
        : report;
      mounted = mountInitialReport(reportHost, preview, { onContinue: checkout, idPrefix: 'elite-initial', titleLevel: 2 });
      if (canStart()) {
        // The report renderer owns all clinical copy and the inline continuation.
        const narrative = mounted.element.querySelector('.r-narrative');
        if (narrative) narrative.after(unlock.content.cloneNode(true));
        const action = mounted.element.querySelector('[data-report-action="continue"]');
        if (!action) throw new Error('Missing report action.');
        action.textContent = 'Quiero mi programa';
        const more = document.createElement('a');
        more.href = '#elite-program-title';
        more.className = 'trial-details';
        more.textContent = 'Conocer SPM Elite';
        action.before(price.cloneNode(true));
        action.after(more);
        const methods = document.createElement('p');
        methods.className = 'ec-pay-methods';
        methods.textContent = 'Nequi · PSE · Tarjetas con Wompi';
        action.after(methods);
        const gift = container.querySelector('[data-recetario-template]');
        if (gift?.content) action.after(gift.content.cloneNode(true));
      }
      setCommercialAccess(canStart());
      message(status, '');
    } catch (error) {
      if (destroyed || version !== loadVersion) return;
      mounted?.destroy();
      mounted = null;
      report = null;
      reportHost.replaceChildren();
      setCommercialAccess(false);
      const absent = ['assessment_missing', 'assessment_not_found', 'assessment_expired', 'session_expired', 'not_found', 'no_assessment'].includes(error.code) || [401, 404, 410].includes(error.status);
      message(status, absent ? 'Comienza con tu evaluación gratuita para recibir tu informe inicial SPM en esta página.' : 'No pudimos recuperar tu informe inicial. Revisa tu conexión y vuelve a intentarlo.');
      if (retry) retry.hidden = absent;
    } finally {
      if (!destroyed && version === loadVersion) container.removeAttribute('aria-busy');
    }
  }

  const retryListener = () => { void load(); };
  retry?.addEventListener('click', retryListener);
  commerceButtons.forEach(button => button.addEventListener('click', checkout));
  const refresh = event => { if (event.persisted) void load(); };
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', refresh);
  await load();
  return {
    reload: load,
    getReport: () => report,
    destroy() {
      destroyed = true;
      reset();
      container.removeAttribute('aria-busy');
      window.removeEventListener('pagehide', reset);
      window.removeEventListener('pageshow', refresh);
      retry?.removeEventListener('click', retryListener);
      commerceButtons.forEach(button => button.removeEventListener('click', checkout));
    }
  };
}

if (typeof document !== 'undefined') {
  const container = document.querySelector('[data-elite-landing]');
  if (container) void mountEliteLanding(container).catch(() => {
    const status = container.querySelector('[data-landing-status]');
    if (status) { status.hidden = false; status.textContent = 'No pudimos cargar esta página. Recárgala para intentarlo de nuevo.'; }
  });
}
