/** Public Elite assessment: approved catalogue, no client-side clinical scoring. */
export const ELITE_REVIEW_KEY = 'spm_elite_review_v1';
export const ELITE_DRAFT_KEY = 'spm_elite_assessment_draft_v1';
export const ELITE_API = '/api/spm-elite-assessment';

export const MOTIVE_DEFINITIONS = Object.freeze([
  ['confidence', 'Quiero sentirme más seguro y tranquilo en la intimidad'],
  ['desire', 'Quiero tener más energía y deseo'],
  ['wellbeing', 'Quiero disfrutar más y cuidar la conexión en mi vida sexual'],
  ['ejaculation', 'Quiero tener más control y durar más'],
  ['erection', 'Quiero lograr erecciones más firmes y consistentes'],
  ['optimization', 'Quiero cuidar mi bienestar y prevenir a futuro']
]);

const REVIEW_EXAMPLES = Object.freeze({
  'firmness-control': { label:'Firmeza + control', motives:['erection', 'ejaculation'] },
  'firmness-desire': { label:'Firmeza + deseo', motives:['erection', 'desire'] },
  'control-desire-confidence': { label:'Control + deseo + confianza', motives:['ejaculation', 'desire', 'confidence'] },
  'desire-primary': { label:'Deseo predominante', motives:['desire'] },
  'confidence-primary': { label:'Confianza predominante', motives:['confidence'] }
});

const SECTION_LABELS = Object.freeze({ goal: 'Tu experiencia', erection: 'Erección y firmeza', ejaculation: 'Control de la eyaculación', desire: 'Deseo y excitación', confidence: 'Confianza', wellbeing: 'Disfrute y conexión', lifestyle: 'Tu bienestar cotidiano', health: 'Tu contexto de salud', pelvic_floor: 'Piso pélvico', safety: 'Tu salud actual' });
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const sessionFor = window => { try { return window.sessionStorage; } catch { return null; } };
const readJSON = (storage, key) => { try { return JSON.parse(storage?.getItem(key) || 'null'); } catch { return null; } };
const writeJSON = (storage, key, value) => { try { storage?.setItem(key, JSON.stringify(value)); return !!storage; } catch { return false; } };
const remove = (storage, key) => { try { storage?.removeItem(key); } catch {} };

export function readReviewAssessment(storage) {
  const value = readJSON(storage, ELITE_REVIEW_KEY);
  return value?.version === 1 && value.mode === 'review' && Array.isArray(value.motives) && object(value.answers) ? value : null;
}

/** Only the owned Elite landing and the verified official web route may receive the handoff. */
export function safeLandingURL(value, base) {
  if (value == null || value === '') return './landing.html';
  try {
    const destination = new URL(value, base), local = new URL('./landing.html', base);
    if (destination.username || destination.password) return null;
    const ownLanding = destination.origin === local.origin && destination.pathname === local.pathname;
    const officialLanding = destination.origin === 'https://spmdigitalwellness.lovable.app' && destination.pathname === '/catalogo/elite';
    return destination.protocol === 'https:' && (ownLanding || officialLanding) ? destination.href : null;
  } catch { return null; }
}

/** Remove stale conditional descendants and answers outside selected sections. */
export function relevantAnswers(questions, motives, answers, policy) {
  const queue = policy.queue(questions, motives);
  const allowed = new Set(queue.map(question => question.id));
  const next = Object.fromEntries(Object.entries(object(answers) ? answers : {}).filter(([key]) => allowed.has(key)));
  let changed = true;
  while (changed) {
    changed = false;
    for (const question of queue) {
      if (Object.hasOwn(next, question.id) && (!policy.visible(question, next) || !policy.valid(question, next[question.id]))) {
        delete next[question.id]; changed = true;
      }
    }
  }
  return next;
}

export function questionOptions(question, assessment) {
  if (question.type === 'boolean') return [{ value: true, label: 'Sí' }, { value: false, label: 'No' }];
  if (question.type.startsWith('scale5')) {
    const labels = assessment.responseScales?.[question.response_scale]?.es;
    if (!Array.isArray(labels) || labels.length !== 5) throw new Error('Approved response scale is unavailable.');
    return labels.map((label, index) => ({ value: index + 1, label }));
  }
  return (question.options ?? []).map(option => ({ value: option.value, label: option.es }));
}

export function answerLabel(question, value, assessment) {
  if (question.type === 'text') return String(value ?? '');
  return questionOptions(question, assessment).find(option => option.value === value)?.label ?? '';
}

function exampleAnswers(assessment, policy, scenario) {
  const answers = {};
  const preferred = { duration:'3_12m', e_solo_partner:'na', ej_pattern:'variable', pf_awareness:'unsure' };
  for (const question of policy.queue(assessment.questions, scenario.motives)) {
    if (!policy.visible(question, answers)) continue;
    let value;
    if (question.type === 'boolean') value = false;
    else if (question.type === 'text') value = 'Respuesta de ejemplo para revisión';
    else if (question.type.startsWith('scale5')) {
      const rating = question.section === 'pelvic_floor' ? 5 : scenario.motives.includes(question.section) ? 2 : 4;
      value = question.type === 'scale5_reverse' ? 6 - rating : rating;
    } else {
      const options = question.options ?? [];
      value = options.find(option => option.value === preferred[question.id])?.value
        ?? options.find(option => ['none', 'no', 'na', 'unsure'].includes(option.value))?.value
        ?? options[0]?.value;
    }
    if (!policy.valid(question, value)) throw new Error('Approved example value unavailable.');
    answers[question.id] = value;
  }
  if (policy.missing(assessment.questions, scenario.motives, answers).length) throw new Error('Incomplete example.');
  return answers;
}

/** All production assessment operations are same-origin JSON POSTs. */
export async function postEliteOperation(fetcher, payload) {
  if (typeof fetcher !== 'function') throw Object.assign(new Error('Service unavailable'), { code: 'network_unavailable' });
  let response;
  try {
    response = await fetcher(ELITE_API, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
  } catch {
    throw Object.assign(new Error('Service unavailable'), { code: 'network_unavailable' });
  }
  let data;
  try { data = await response.json(); } catch { throw Object.assign(new Error('Invalid response'), { code: 'invalid_response', status: response.status }); }
  if (!response.ok || data?.error) {
    const error = Object.assign(new Error('Assessment request failed'), { code: typeof data?.error === 'string' ? data.error : data?.error?.code ?? data?.code ?? 'request_failed', status: response.status });
    if (Array.isArray(data?.missingQuestionIds)) error.missingQuestionIds = data.missingQuestionIds;
    throw error;
  }
  return data;
}

export function mountAssessment(container, options = {}) {
  if (!container?.ownerDocument) throw new TypeError('Assessment container required.');
  const document = container.ownerDocument, window = document.defaultView;
  const assessment = options.assessment ?? window.ENGINE?.assessment;
  const policy = options.policy ?? window.SPM_ASSESSMENT_POLICY;
  if (!assessment?.questions?.length || !policy?.queue) throw new Error('Approved assessment catalogue unavailable.');
  const mode = (options.mode ?? document.body.dataset.eliteMode) === 'review' ? 'review' : 'live';
  // Examples require the distinct review document, not an option or URL query.
  const examplePanel = mode === 'review' && document.body.dataset.eliteMode === 'review' && /\/evaluacion-review\.html$/.test(window.location.pathname)
    ? document.querySelector('[data-elite-review-examples]') : null;
  const storage = options.storage === undefined ? sessionFor(window) : options.storage;
  const fetcher = options.fetch ?? window.fetch?.bind(window);
  const navigate = options.navigate ?? (url => window.location.assign(url));
  const draftKey = ELITE_DRAFT_KEY + (mode === 'review' ? '_review' : '');
  const saved = readJSON(storage, draftKey);
  const knownMotives = new Set(policy.motives);
  const motives = saved?.version === 1 && Array.isArray(saved.motives) ? [...new Set(saved.motives.filter(key => knownMotives.has(key)))] : [];
  const state = {
    adult: saved?.adult === true, motives,
    answers: relevantAnswers(assessment.questions, motives, saved?.answers, policy),
    stage: saved?.adult === true && ['motives', 'question', 'review'].includes(saved?.stage) ? saved.stage : 'intro',
    questionId: typeof saved?.questionId === 'string' ? saved.questionId : null,
    editing: false, consent: false, submitting: false, error: '', destroyed: false
  };

  const visibleQuestions = () => policy.queue(assessment.questions, state.motives).filter(question => policy.visible(question, state.answers));
  const missing = () => policy.missing(assessment.questions, state.motives, state.answers);
  const save = () => writeJSON(storage, draftKey, { version: 1, adult: state.adult, motives: state.motives, answers: state.answers, stage: state.stage, questionId: state.questionId });
  const currentQuestion = () => visibleQuestions().find(question => question.id === state.questionId) ?? visibleQuestions()[0];
  const errorMarkup = () => `<p class="funnel-notice funnel-notice--error" id="assessment-error" role="alert"${state.error ? '' : ' hidden'}>${escape(state.error)}</p>`;
  const secondaryButton = (action, label) => `<button class="funnel-button funnel-button--secondary" type="button" data-action="${action}">${label}</button>`;
  const clearButton = () => '<button class="funnel-text-button" type="button" data-action="clear">Borrar mis respuestas</button>';

  function introMarkup() {
    return `<section class="funnel-card funnel-intro" aria-labelledby="assessment-title">
      <p class="funnel-eyebrow">EVALUACIÓN GRATUITA · SPM ELITE</p>
      <h1 id="assessment-title" tabindex="-1">Empecemos por conocerte.</h1>
      <p class="funnel-lead">Cuéntanos qué deseas mejorar. Tus respuestas nos ayudarán a identificar tus prioridades de entrenamiento y las áreas que pueden apoyarlas.</p>
      <ul class="funnel-benefits"><li>Puedes elegir varias áreas de interés.</li><li>Responde a tu ritmo, sin crear una cuenta.</li><li>Al finalizar encontrarás tu informe inicial en la página de SPM Elite.</li></ul>
      <form data-form="intro" novalidate>
        <label class="funnel-check"><input type="checkbox" name="adult"${state.adult ? ' checked' : ''}> <span>Tengo 18 años o más.</span></label>
        ${errorMarkup()}
        <button class="funnel-button funnel-button--primary" type="submit">Comenzar mi evaluación gratuita</button>
      </form>
      <p class="funnel-small">Tu avance se conserva durante esta sesión del navegador. Puedes borrarlo con «Borrar mis respuestas».</p>
      ${clearButton()}
    </section>`;
  }

  function motivesMarkup() {
    return `<section class="funnel-card" aria-labelledby="motives-title">
      <p class="funnel-eyebrow">TUS ÁREAS DE INTERÉS</p>
      <h1 id="motives-title" tabindex="-1">¿Qué te gustaría mejorar?</h1>
      <p>Selecciona todas las opciones que representen lo que buscas.</p>
      <form data-form="motives" novalidate><fieldset class="funnel-options"><legend class="visually-hidden">Selecciona tus áreas de interés</legend>
        ${MOTIVE_DEFINITIONS.map(([key, label]) => `<label class="funnel-option"><input type="checkbox" name="motive" value="${key}"${state.motives.includes(key) ? ' checked' : ''}><span>${escape(label)}</span></label>`).join('')}
      </fieldset>${errorMarkup()}<div class="funnel-navigation">${secondaryButton('intro', 'Atrás')}<button class="funnel-button funnel-button--primary" type="submit">Continuar</button></div></form>
      ${clearButton()}
    </section>`;
  }

  function questionMarkup() {
    const question = currentQuestion();
    if (!question) { state.stage = 'motives'; return motivesMarkup(); }
    state.questionId = question.id;
    const questions = visibleQuestions(), index = questions.findIndex(item => item.id === question.id), value = state.answers[question.id];
    const fields = question.type === 'text'
      ? `<label class="visually-hidden" for="assessment-answer">${escape(question.prompt_es)}</label><textarea id="assessment-answer" name="answer" rows="4" maxlength="2000" placeholder="${escape(question.placeholder_es ?? '')}" autocomplete="off" required>${escape(value ?? '')}</textarea><p class="funnel-small">Máximo 2.000 caracteres.</p>`
      : `<div class="funnel-options">${questionOptions(question, assessment).map((option, optionIndex) => `<label class="funnel-option"><input type="radio" name="answer" value="${optionIndex}"${value === option.value ? ' checked' : ''} required><span>${escape(option.label)}</span></label>`).join('')}</div>`;
    return `<section class="funnel-card" data-question-id="${escape(question.id)}">
      <div class="funnel-progress"><p id="assessment-progress-label">Pregunta ${index + 1} de ${questions.length}</p><progress max="${questions.length}" value="${index + 1}" aria-labelledby="assessment-progress-label"></progress></div>
      <p class="funnel-eyebrow">${escape(SECTION_LABELS[question.section] ?? 'Tu evaluación')}</p>
      <form data-form="question" novalidate><fieldset class="funnel-question"><legend tabindex="-1">${escape(question.prompt_es)}</legend>${fields}</fieldset>
        ${errorMarkup()}
        <div class="funnel-navigation">${secondaryButton('back', 'Atrás')}<button class="funnel-button funnel-button--primary" type="submit">${state.editing ? 'Confirmar cambio' : index === questions.length - 1 ? 'Revisar mis respuestas' : 'Siguiente'}</button></div>
      </form>
      <div class="funnel-quiet-actions">${secondaryButton('motives', 'Cambiar áreas de interés')}${clearButton()}</div>
    </section>`;
  }

  function reviewMarkup() {
    const questions = visibleQuestions();
    const groups = [...new Set(questions.map(question => question.section))];
    return `<section class="funnel-card" aria-labelledby="review-title">
      <p class="funnel-eyebrow">ANTES DE VER TU INFORME</p>
      <h1 id="review-title" tabindex="-1">Revisa tus respuestas.</h1>
      <p>Puedes cambiar cualquier respuesta antes de continuar.</p>
      <div class="funnel-answer-review">${groups.map(section => `<details><summary>${escape(SECTION_LABELS[section] ?? section)}</summary><dl>${questions.filter(question => question.section === section).map(question => `<div><dt>${escape(question.prompt_es)}</dt><dd>${escape(answerLabel(question, state.answers[question.id], assessment))}</dd><dd><button class="funnel-text-button" type="button" data-edit-question="${escape(question.id)}" aria-label="Editar respuesta: ${escape(question.prompt_es)}">Editar respuesta</button></dd></div>`).join('')}</dl></details>`).join('')}</div>
      <form data-form="submit" novalidate>
        <div class="funnel-consent"><p id="consent-purpose">Usaremos tus respuestas para preparar tu informe y tu ruta SPM.</p><label class="funnel-check"><input type="checkbox" name="consent" aria-describedby="consent-purpose"${state.consent ? ' checked' : ''}><span>Autorizo el uso de mis respuestas para esta evaluación y mi programa SPM.</span></label><p class="funnel-small"><a href="https://spmdigitalwellness.lovable.app/privacidad" target="_blank" rel="noopener noreferrer">Consulta nuestra política de privacidad</a>.</p></div>
        ${errorMarkup()}
        <div class="funnel-navigation">${secondaryButton('back', 'Atrás')}<button class="funnel-button funnel-button--primary" type="submit"${state.submitting ? ' disabled aria-busy="true"' : ''}>${state.submitting ? 'Preparando tu informe' : 'Ver mi informe inicial SPM'}</button></div>
      </form>
      <p class="funnel-small">${mode === 'review' ? 'Revisión: estas respuestas permanecen en esta sesión del navegador y no activan una compra.' : 'Al continuar se enviarán tus respuestas para elaborar tu informe. No necesitas crear una cuenta.'}</p>
      <div class="funnel-quiet-actions">${secondaryButton('motives', 'Cambiar áreas de interés')}${clearButton()}</div>
    </section>`;
  }

  function render(focus = false) {
    if (state.destroyed) return;
    container.innerHTML = state.stage === 'intro' ? introMarkup() : state.stage === 'motives' ? motivesMarkup() : state.stage === 'review' ? reviewMarkup() : questionMarkup();
    save();
    if (focus) container.querySelector('h1, legend[tabindex]')?.focus({ preventScroll: true });
  }

  function setError(message) {
    state.error = message;
    const error = container.querySelector('#assessment-error');
    if (error) { error.textContent = message; error.hidden = !message; }
  }

  function syncQuestion(target) {
    const question = currentQuestion();
    if (!question || target.name !== 'answer') return;
    if (question.type === 'text') {
      if (target.value.trim()) state.answers[question.id] = target.value;
      else delete state.answers[question.id];
    } else {
      const choice = questionOptions(question, assessment)[Number(target.value)];
      if (choice) state.answers[question.id] = choice.value;
    }
    state.answers = relevantAnswers(assessment.questions, state.motives, state.answers, policy);
    state.consent = false;
    const questions = visibleQuestions(), index = questions.findIndex(item => item.id === question.id);
    const label = container.querySelector('#assessment-progress-label'), progress = container.querySelector('progress');
    if (label) label.textContent = `Pregunta ${index + 1} de ${questions.length}`;
    if (progress) { progress.max = questions.length; progress.value = index + 1; }
    setError(''); save();
  }

  function change(event) {
    const target = event.target;
    if (state.submitting) return;
    if (target.name === 'adult') { state.adult = target.checked; setError(''); save(); }
    if (target.name === 'consent') { state.consent = target.checked; setError(''); }
    if (target.name === 'motive') {
      state.motives = [...container.querySelectorAll('input[name="motive"]:checked')].map(input => input.value).filter(key => knownMotives.has(key));
      state.answers = relevantAnswers(assessment.questions, state.motives, state.answers, policy);
      state.consent = false; setError(''); save();
    }
    if (target.name === 'answer' && target.type !== 'textarea') syncQuestion(target);
  }

  function input(event) {
    if (event.target.tagName === 'TEXTAREA' && !state.submitting) syncQuestion(event.target);
  }

  function click(event) {
    const button = event.target.closest('button');
    if (!button || !container.contains(button) || state.submitting) return;
    if (button.dataset.editQuestion) {
      if (!visibleQuestions().some(question => question.id === button.dataset.editQuestion)) return;
      state.questionId = button.dataset.editQuestion; state.stage = 'question'; state.editing = true; state.consent = false;
    } else if (button.dataset.action === 'clear') {
      state.adult = false; state.motives = []; state.answers = {}; state.stage = 'intro'; state.questionId = null; state.consent = false; state.editing = false;
      remove(storage, draftKey);
      if (mode === 'review') remove(storage, ELITE_REVIEW_KEY);
    } else if (button.dataset.action === 'intro' || button.dataset.action === 'motives') {
      state.stage = button.dataset.action; state.consent = false; state.editing = false;
    } else if (button.dataset.action === 'back') {
      if (state.stage === 'review' || state.editing) {
        if (state.editing) { state.stage = 'review'; state.editing = false; }
        else { state.stage = 'question'; state.questionId = visibleQuestions().at(-1)?.id; }
      } else {
        const questions = visibleQuestions(), index = questions.findIndex(question => question.id === state.questionId);
        if (index > 0) state.questionId = questions[index - 1].id;
        else state.stage = 'motives';
      }
    } else return;
    state.error = ''; render(true);
  }

  async function submit(event) {
    const form = event.target.closest('form[data-form]');
    if (!form || !container.contains(form)) return;
    event.preventDefault();
    if (state.submitting) return;
    const action = form.dataset.form;
    if (action === 'intro') {
      if (!state.adult) return setError('Para realizar esta evaluación debes tener 18 años o más.');
      state.stage = 'motives'; state.error = ''; render(true); return;
    }
    if (action === 'motives') {
      if (!state.motives.length) return setError('Selecciona al menos un área de interés.');
      const firstMissing = missing()[0];
      state.questionId = firstMissing?.id ?? visibleQuestions()[0]?.id;
      state.stage = firstMissing ? 'question' : 'review'; state.error = ''; render(true); return;
    }
    if (action === 'question') {
      const question = currentQuestion();
      if (!policy.valid(question, state.answers[question.id])) return setError(question.type === 'text' ? 'Escribe tu respuesta para continuar.' : 'Selecciona una respuesta para continuar.');
      const questions = visibleQuestions(), index = questions.findIndex(item => item.id === question.id);
      if (state.editing) { state.editing = false; state.questionId = missing()[0]?.id; state.stage = state.questionId ? 'question' : 'review'; }
      else if (index < questions.length - 1) state.questionId = questions[index + 1].id;
      else { state.stage = 'review'; state.consent = false; }
      state.error = ''; render(true); return;
    }
    if (action !== 'submit') return;
    if (!state.adult || !state.motives.length) { state.stage = !state.adult ? 'intro' : 'motives'; render(true); return; }
    const pending = missing();
    if (pending.length) { state.questionId = pending[0].id; state.stage = 'question'; state.error = 'Completa esta respuesta para preparar tu informe.'; render(true); return; }
    if (!state.consent) return setError('Confirma el uso de tus respuestas para preparar tu informe.');
    state.submitting = true; state.error = ''; render();
    try {
      const answers = relevantAnswers(assessment.questions, state.motives, state.answers, policy);
      let landingUrl = './landing.html';
      if (mode === 'review') {
        const build = options.buildInitialReport ?? (await import('./report-model.mjs')).buildInitialReport;
        const report = build({ questions: assessment.questions, responseScales: assessment.responseScales, motives: state.motives, answers });
        if (report.status !== 'ready') throw Object.assign(new Error('Incomplete review'), { code: 'incomplete_assessment' });
        const assessmentId = `review-${window.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
        if (!writeJSON(storage, ELITE_REVIEW_KEY, { version: 1, mode: 'review', assessmentId, motives: state.motives, answers, createdAt: new Date().toISOString() })) {
          throw Object.assign(new Error('Session unavailable'), { code: 'session_unavailable' });
        }
      } else {
        const result = await postEliteOperation(fetcher, { op: 'submit', motives: state.motives, answers, consent: true });
        if (result?.report?.kind !== 'initial' || typeof result.assessmentId !== 'string') throw Object.assign(new Error('Invalid response'), { code: 'invalid_response' });
        landingUrl = safeLandingURL(result.landingUrl, window.location.href);
        if (!landingUrl) throw Object.assign(new Error('Invalid landing'), { code: 'invalid_response' });
      }
      if (state.destroyed) return;
      remove(storage, draftKey);
      navigate(mode === 'review' ? './landing-review.html' : landingUrl);
    } catch (error) {
      if (state.destroyed) return;
      state.submitting = false;
      const missingId = error.missingQuestionIds?.find(id => visibleQuestions().some(question => question.id === id));
      if (missingId) { state.stage = 'question'; state.questionId = missingId; state.error = 'Completa esta respuesta para preparar tu informe.'; }
      else state.error = error.code === 'session_unavailable' ? 'Activa el almacenamiento de esta sesión para continuar con la revisión.' : error.status === 429 ? 'Espera un momento y vuelve a solicitar tu informe. Tus respuestas siguen en esta página.' : 'No pudimos preparar tu informe. Revisa tu conexión e inténtalo de nuevo. Tus respuestas siguen en esta página.';
      render(true);
    }
  }

  async function selectExample(event) {
    const button = event.target.closest('[data-elite-example]');
    const scenario = button && REVIEW_EXAMPLES[button.dataset.eliteExample];
    if (!examplePanel || !scenario || !examplePanel.contains(button) || state.submitting || state.destroyed) return;
    state.submitting = true;
    const buttons = [...examplePanel.querySelectorAll('[data-elite-example]')];
    const status = examplePanel.querySelector('[data-review-example-status]');
    buttons.forEach(control => { control.disabled = true; });
    if (status) status.textContent = 'Preparando este caso de ejemplo.';
    try {
      const answers = exampleAnswers(assessment, policy, scenario);
      const build = options.buildInitialReport ?? (await import('./report-model.mjs')).buildInitialReport;
      const report = build({ questions:assessment.questions, responseScales:assessment.responseScales, motives:scenario.motives, answers });
      if (report.status !== 'ready') throw new Error('Incomplete example report.');
      const record = { version:1, mode:'review', assessmentId:`review-${window.crypto?.randomUUID?.() ?? Date.now().toString(36)}`,
        motives:[...scenario.motives], answers, exampleLabel:scenario.label, createdAt:new Date().toISOString() };
      if (!writeJSON(storage, ELITE_REVIEW_KEY, record)) throw new Error('Review session unavailable.');
      if (!state.destroyed) navigate('./landing-review.html');
    } catch {
      if (status && !state.destroyed) status.textContent = 'No pudimos abrir este ejemplo. Comprueba que el navegador permita conservar esta sesión e inténtalo de nuevo.';
    } finally {
      state.submitting = false;
      if (!state.destroyed) buttons.forEach(control => { control.disabled = false; });
    }
  }

  if (state.stage !== 'intro' && !state.motives.length) state.stage = 'motives';
  if (state.stage === 'review' && missing().length) { state.stage = 'question'; state.questionId = missing()[0].id; }
  container.addEventListener('change', change);
  container.addEventListener('input', input);
  container.addEventListener('click', click);
  container.addEventListener('submit', submit);
  examplePanel?.addEventListener('click', selectExample);
  render();
  return {
    getState: () => ({ stage: state.stage, motives: [...state.motives], answers: { ...state.answers }, questionId: state.questionId, submitting: state.submitting }),
    destroy() { state.destroyed = true; container.removeEventListener('change', change); container.removeEventListener('input', input); container.removeEventListener('click', click); container.removeEventListener('submit', submit); examplePanel?.removeEventListener('click', selectExample); }
  };
}

if (typeof document !== 'undefined') {
  const container = document.querySelector('[data-elite-assessment]');
  if (container) {
    try { mountAssessment(container); }
    catch { container.textContent = 'No pudimos cargar tu evaluación. Recarga esta página para intentarlo de nuevo.'; }
  }
}
