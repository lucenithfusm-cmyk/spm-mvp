import { mountInitialReport } from './report-view.mjs?v=elite16final';
import { postEliteOperation, readReviewAssessment } from './assessment.mjs?v=elite16final';

export function safeCheckoutURL(value, base) {
  try {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.origin === new URL(base).origin && url.pathname !== '/elite/') return null;
    return url.href;
  } catch { return null; }
}

// Only the separate review document has local answers. The public landing
// presents the server's projection and never opens the assessment draft.
function reviewLead(record, fallback) {
  const goals = record.motives;
  if (Array.isArray(goals)) {
    if (goals.includes('wellbeing') && goals.includes('erection') && [1, 2].includes(record.answers.w_connect)) {
      return '¿Qué cambia en tu excitación al pasar del juego previo a la penetración o al variar el ritmo? En Elite podrás trabajar la conexión sexual y la firmeza en una misma ruta.';
    } else if (goals.includes('wellbeing') && goals.includes('desire') && [1, 2].includes(record.answers.w_connect)) {
      return 'Las prácticas de deseo y conexión sexual te ayudarán a explorar qué despierta tu interés, qué te excita en pareja y cuándo disfrutas más del contacto.';
    } else if (goals.includes('erection') && goals.includes('ejaculation')) {
      return 'Si quieres mejorar la firmeza y tener más control al eyacular, vale la pena trabajar ambos objetivos juntos. Por ejemplo, ¿qué pasa con tu erección cuando bajas el ritmo?';
    } else if (goals.length === 1) {
      return ({
        erection:'Querer mejorar la erección es motivo suficiente para elegir Elite. Empezar el encuentro y mantener la firmeza cuando cambia el ritmo son dos momentos distintos. Tu evaluación nos ayuda a saber cuál merece más atención.',
        ejaculation:'Puedes elegir Elite para trabajar únicamente el control eyaculatorio. Tu evaluación nos orienta para saber si conviene empezar por reconocer que la excitación está subiendo o por aprender qué hacer cuando ya lo notas.',
        desire:'En Elite explorarás qué despierta tu deseo sexual y cómo cambia con la estimulación. El juego previo, las fantasías y el ritmo del contacto te darán pistas para elegir lo que más disfrutas.',
        confidence:'La preocupación puede aparecer antes del encuentro o cuando ya estás disfrutando. Entender en qué momento surge nos ayuda a elegir por dónde empezar.',
        wellbeing:'En Elite vas a construir tu mapa personal de placer. Reconocerás qué estímulos te excitan, qué cambia al compartirlos con tu pareja y qué ritmo te ayuda a disfrutar del encuentro sexual.',
        optimization:'Cuidar tu bienestar sexual también es una razón para elegir Elite. Tu evaluación nos ayuda a identificar qué hábitos encajan mejor en tu rutina.'
      })[goals[0]] || fallback;
    }
  }
  return fallback;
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
  const lead = container.querySelector('[data-elite-lead]');
  const defaultLead = lead?.textContent;
  const offer = container.querySelector('[data-offer]');
  const price = offer?.querySelector('.offer-price');
  const reportHost = container.querySelector('[data-report-container]');
  const status = container.querySelector('[data-landing-status]');
  const checkoutStatus = container.querySelector('[data-checkout-status]');
  const retry = container.querySelector('[data-landing-retry]');
  const evaluateLinks = container.querySelectorAll('[data-evaluate-link]');
  const commerceButtons = [...container.querySelectorAll('[data-start-program]')];
  const exampleBanner = document.querySelector('[data-review-example-banner]');
  if (!reportHost || !status || !checkoutStatus || !commercial || !price || !lead) throw new Error('Landing structure is incomplete.');
  for (const link of evaluateLinks) link.href = mode === 'review' ? './evaluacion-review.html' : './evaluacion.html';
  let report = null, mounted = null, destroyed = false, checkingOut = false, loadVersion = 0;

  function message(element, text) { element.textContent = text; element.hidden = !text; }
  function canStart() {
    return report?.status === 'ready' && report.safety?.level !== 'urgent' && report.nextStep?.enabled === true;
  }
  function setCommercialAccess(enabled) {
    commercial.hidden = report?.safety?.level === 'urgent';
    offer.hidden = !enabled;
    for (const button of commerceButtons) {
      button.hidden = !enabled;
      button.disabled = !enabled;
      button.removeAttribute('aria-busy');
    }
    for (const link of evaluateLinks) link.hidden = enabled && link.hasAttribute('data-evaluate-fallback');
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
    message(checkoutStatus, 'Preparando tu acceso a SPM Elite.');
    try {
      const result = await postEliteOperation(fetcher, { op: 'checkout' });
      const url = safeCheckoutURL(result?.checkoutUrl, window.location.href);
      if (!url) throw Object.assign(new Error('Checkout unavailable'), { code: 'checkout_unavailable' });
      if (!destroyed && version === loadVersion) { navigate(url); redirected = true; }
    } catch (error) {
      if (destroyed || version !== loadVersion) return;
      const unavailable = error.code === 'checkout_unavailable';
      message(checkoutStatus, unavailable
        ? 'La activación de SPM Elite todavía no está disponible desde este enlace. Tu informe inicial sigue disponible en esta página.'
        : 'No pudimos abrir la activación de SPM Elite. Revisa tu conexión e inténtalo de nuevo. Tu informe sigue en esta página.');
      checkoutStatus.focus({ preventScroll: false });
    } finally {
      if (!redirected && !destroyed && version === loadVersion) {
        checkingOut = false;
        buttons.forEach(button => { button.disabled = false; button.removeAttribute('aria-busy'); });
      }
    }
  }

  function reset() {
    ++loadVersion;
    checkingOut = false;
    lead.textContent = defaultLead;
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
      let result, review = null;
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
        review = record;
        const profile = window.SPM_ASSESSMENT_POLICY?.score(assessment.questions, record.motives, record.answers);
        result = { report: build({ profile, questions: assessment.questions, responseScales: assessment.responseScales, motives: record.motives, answers: record.answers }) };
      } else result = await postEliteOperation(fetcher, { op: 'preview' });
      if (result?.report?.kind !== 'initial') throw Object.assign(new Error('Invalid report'), { code: 'invalid_response' });
      if (destroyed || version !== loadVersion) return;
      report = result.report;
      mounted = mountInitialReport(reportHost, report, { onContinue: checkout, idPrefix: 'elite-initial', titleLevel: 2 });
      if (canStart()) {
        if (review) lead.textContent = reviewLead(review, defaultLead);
        const action = mounted.element.querySelector('[data-report-action="continue"]');
        if (!action) throw new Error('Missing report action.');
        action.textContent = 'Quiero mi programa';
        const more = document.createElement('a');
        more.href = '#elite-program-title';
        more.className = 'trial-details';
        more.textContent = 'Conocer SPM Elite';
        action.before(price.cloneNode(true));
        action.after(more);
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
