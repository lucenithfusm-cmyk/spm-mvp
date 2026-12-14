import { mountInitialReport } from './report-view.mjs';
import { postEliteOperation, readReviewAssessment } from './assessment.mjs';

export function safeCheckoutURL(value, base) {
  try {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

export async function mountEliteLanding(container, options = {}) {
  if (!container?.ownerDocument) throw new TypeError('Elite landing container required.');
  const document = container.ownerDocument, window = document.defaultView;
  const mode = (options.mode ?? document.body.dataset.eliteMode) === 'review' ? 'review' : 'live';
  const fetcher = options.fetch ?? window.fetch?.bind(window);
  const navigate = options.navigate ?? (url => window.location.assign(url));
  let storage = options.storage;
  if (storage === undefined) { try { storage = window.sessionStorage; } catch { storage = null; } }
  const reportHost = container.querySelector('[data-report-container]');
  const status = container.querySelector('[data-landing-status]');
  const checkoutStatus = container.querySelector('[data-checkout-status]');
  const retry = container.querySelector('[data-landing-retry]');
  const evaluateLinks = container.querySelectorAll('[data-evaluate-link]');
  const commerceButtons = [...container.querySelectorAll('[data-start-program]')];
  const exampleBanner = document.querySelector('[data-review-example-banner]');
  if (!reportHost || !status || !checkoutStatus) throw new Error('Landing structure is incomplete.');
  for (const link of evaluateLinks) link.href = mode === 'review' ? './evaluacion-review.html' : './evaluacion.html';
  let report = null, mounted = null, destroyed = false, checkingOut = false, loadVersion = 0;

  function message(element, text) { element.textContent = text; element.hidden = !text; }
  function setCommercialAccess(enabled) {
    for (const button of commerceButtons) {
      button.hidden = !enabled;
      button.disabled = !enabled;
      if (mode === 'review') button.textContent = 'Continuar revisión del programa';
    }
    for (const link of evaluateLinks) link.hidden = enabled && link.hasAttribute('data-evaluate-fallback');
  }

  async function checkout() {
    if (checkingOut || destroyed || !report || report.status !== 'ready' || report.safety?.level === 'urgent' || report.nextStep?.enabled !== true) return;
    if (mode === 'review') {
      navigate(document.body.dataset.reviewProgram || './review.html');
      return;
    }
    checkingOut = true;
    commerceButtons.forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
    message(checkoutStatus, 'Preparando tu acceso a SPM Elite.');
    try {
      const result = await postEliteOperation(fetcher, { op: 'checkout' });
      const url = safeCheckoutURL(result?.checkoutUrl, window.location.href);
      if (!url) throw Object.assign(new Error('Checkout unavailable'), { code: 'checkout_unavailable' });
      if (!destroyed) navigate(url);
    } catch (error) {
      if (destroyed) return;
      const unavailable = error.code === 'checkout_unavailable';
      message(checkoutStatus, unavailable
        ? 'La activación de SPM Elite todavía no está disponible desde este enlace. Tu informe inicial sigue disponible en esta página.'
        : 'No pudimos abrir la activación de SPM Elite. Revisa tu conexión e inténtalo de nuevo. Tu informe sigue en esta página.');
      checkoutStatus.focus({ preventScroll: false });
    } finally {
      checkingOut = false;
      if (!destroyed) commerceButtons.forEach(button => { button.disabled = false; button.removeAttribute('aria-busy'); });
    }
  }

  async function load() {
    const version = ++loadVersion;
    container.setAttribute('aria-busy', 'true');
    report = null; mounted?.destroy(); mounted = null;
    reportHost.replaceChildren(); setCommercialAccess(false);
    if (exampleBanner) { exampleBanner.hidden = true; exampleBanner.textContent = ''; }
    message(status, 'Preparando tu informe inicial SPM.');
    message(checkoutStatus, '');
    if (retry) retry.hidden = true;
    try {
      let result;
      if (mode === 'review') {
        const record = readReviewAssessment(storage);
        if (!record) throw Object.assign(new Error('Assessment missing'), { code: 'assessment_missing' });
        if (exampleBanner && typeof record.exampleLabel === 'string' && record.exampleLabel.length <= 120) {
          exampleBanner.textContent = 'Respuestas de ejemplo: ' + record.exampleLabel + '. Este caso es ficticio y se utiliza para revisar el informe y su recorrido.';
          exampleBanner.hidden = false;
        }
        const assessment = options.assessment ?? window.ENGINE?.assessment;
        if (!assessment?.questions?.length) throw new Error('Approved catalogue unavailable.');
        const build = options.buildInitialReport ?? (await import('./report-model.mjs')).buildInitialReport;
        result = { report: build({ questions: assessment.questions, responseScales: assessment.responseScales, motives: record.motives, answers: record.answers }) };
      } else result = await postEliteOperation(fetcher, { op: 'preview' });
      if (result?.report?.kind !== 'initial') throw Object.assign(new Error('Invalid report'), { code: 'invalid_response' });
      if (destroyed || version !== loadVersion) return;
      report = result.report;
      mounted = mountInitialReport(reportHost, report, { onContinue: checkout, idPrefix: 'elite-initial', titleLevel: 2 });
      if (mode === 'review') {
        const action = mounted.element.querySelector('[data-report-action="continue"]');
        if (action) action.textContent = 'Continuar revisión del programa';
      }
      const enabled = report.status === 'ready' && report.safety?.level !== 'urgent' && report.nextStep?.enabled === true;
      setCommercialAccess(enabled);
      message(status, '');
    } catch (error) {
      if (destroyed || version !== loadVersion) return;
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
  await load();
  return {
    reload: load,
    getReport: () => report,
    destroy() { destroyed = true; loadVersion++; mounted?.destroy(); retry?.removeEventListener('click', retryListener); commerceButtons.forEach(button => button.removeEventListener('click', checkout)); }
  };
}

if (typeof document !== 'undefined') {
  const container = document.querySelector('[data-elite-landing]');
  if (container) void mountEliteLanding(container).catch(() => {
    const status = container.querySelector('[data-landing-status]');
    if (status) { status.hidden = false; status.textContent = 'No pudimos cargar esta página. Recárgala para intentarlo de nuevo.'; }
  });
}
