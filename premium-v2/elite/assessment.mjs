/** Public Elite assessment: approved catalogue, no client-side clinical scoring. */
export const ELITE_REVIEW_KEY = 'spm_elite_review_v1';
export const ELITE_DRAFT_KEY = 'spm_elite_assessment_draft_v1';
export const ELITE_API = '/api/spm-elite-assessment';

export const MOTIVE_DEFINITIONS = Object.freeze([
  ['erection', '¿Te cuesta lograr o mantener una erección?'],
  ['ejaculation', '¿Eyaculas antes de lo que quisieras?'],
  ['desire', '¿Sientes que ha disminuido tu deseo sexual?'],
  ['confidence', '¿Te cuesta relajarte por miedo a fallar en la intimidad?'],
  ['wellbeing', '¿Disfrutas menos de tus encuentros sexuales?'],
  ['optimization', '¿Quieres cuidar tu salud sexual y prevenir dificultades?']
]);

const DURATION_PROMPTS = Object.freeze({
  erection: '¿Desde cuándo te cuesta lograr o mantener una erección?',
  ejaculation: '¿Desde cuándo eyaculas antes de lo que quisieras?',
  desire: '¿Desde cuándo sientes menos deseo sexual?',
  confidence: '¿Desde cuándo te preocupa fallar en la intimidad?',
  wellbeing: '¿Desde cuándo disfrutas menos de tus encuentros sexuales?',
  optimization: '¿Desde cuándo te interesa cuidar tu salud sexual?'
});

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
export async function postEliteOperation(fetcher, payload, journey) {
  if (typeof fetcher !== 'function') throw Object.assign(new Error('Service unavailable'), { code: 'network_unavailable' });
  let response;
  const abort = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = abort ? setTimeout(() => abort.abort(), 32000) : null;
  try {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (payload.op === 'submit') {
      try {
        const metadata = journey?.header();
        if (metadata) headers['X-SPM-Journey'] = metadata;
      } catch { /* Optional measurement must never prevent submitting. */ }
    }
    response = await fetcher(ELITE_API, { signal:abort?.signal, method: 'POST', credentials: 'same-origin', cache: 'no-store', headers, body: JSON.stringify(payload) });
  } catch {
    throw Object.assign(new Error('Service unavailable'), { code: 'network_unavailable' });
  } finally {if(!response)clearTimeout(timer);}
  let data;
  try { data = await response.json(); } catch { throw Object.assign(new Error('Invalid response'), { code: 'invalid_response', status: response.status }); } finally { clearTimeout(timer); }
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
    stage: saved?.stage === 'age' ? 'age' : saved?.adult === true && ['motives', 'question', 'review'].includes(saved?.stage) ? saved.stage : 'intro',
    questionId: typeof saved?.questionId === 'string' ? saved.questionId : null,
    editing: saved?.stage === 'question' && saved?.editing === true, consent: false, submitting: false, error: '', destroyed: false,
    insightPending: false, insightQuestionId: null
  };
  const insightFlow = options.insights ?? window.SPM_ELITE_INSIGHTS ?? window.SPM_INSIGHT_FLOW;
  const insights = ['advance', 'snapshot', 'restore', 'reset'].every(key => typeof insightFlow?.[key] === 'function') ? insightFlow : null;
  const previousLanguage = window.SPM_LANG, hadLanguage = Object.hasOwn(window, 'SPM_LANG');
  const assessmentLanguage = document.documentElement.lang || 'es';
  if (insights) window.SPM_LANG = assessmentLanguage;

  const visibleQuestions = () => policy.queue(assessment.questions, state.motives).filter(question => policy.visible(question, state.answers));
  const missing = () => policy.missing(assessment.questions, state.motives, state.answers);
  const save = () => writeJSON(storage, draftKey, { version: 1, adult: state.adult, motives: state.motives, answers: state.answers, stage: state.stage, questionId: state.questionId, editing: state.editing,
    ...(insights ? { insights: insights.snapshot(), insightQuestionId: state.insightQuestionId } : {}) });
  const currentQuestion = () => visibleQuestions().find(question => question.id === state.questionId) ?? visibleQuestions()[0];
  const errorMarkup = () => `<p class="funnel-notice funnel-notice--error" id="assessment-error" role="alert"${state.error ? '' : ' hidden'}>${escape(state.error)}</p>`;
  const secondaryButton = (action, label) => `<button class="funnel-button funnel-button--secondary btn sec" type="button" data-action="${action}">${label}</button>`;
  const clearButton = () => '<button class="funnel-text-button" type="button" data-action="clear">Borrar mis respuestas</button>';

  function introMarkup() {
    return `<section class="spmGuestLanding spmGuestLandingFocused" aria-labelledby="assessment-title">
      <div class="spmGuestIntro"><h1 id="assessment-title" tabindex="-1">¿Te cuesta mantener la erección, eyaculas antes de lo que quisieras o sientes menos deseo sexual?</h1>
        <p class="spmGuestBenefit">Puede ser un cambio o varios a la vez. Tu informe inicial te ayudará a saber por dónde empezar.</p>
        <form data-form="intro" novalidate>${errorMarkup()}<button class="spmGuestButton funnel-button funnel-button--primary" type="submit">EMPEZAR MI EVALUACIÓN GRATUITA</button></form>
        <div class="spmGuestFacts"><span>Gratis</span><span>Sin registro</span><span>En pocos minutos</span></div>
        <p class="spmGuestPrivacyStatement"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>Tu evaluación es privada.</p>
      </div><figure class="spmGuestHero spmGuestEntryPhoto"><img src="/premium-v2/assets/commercial-cinema/spm-new-beginning-v1.webp" width="1586" height="992" fetchpriority="high" alt="Un hombre adulto, solo y tranquilo, mira hacia la luz desde una terraza."></figure>
    </section><footer class="spmGuestEntryFooter"><span>Para mayores de 18 años. Orientación educativa.</span>${Object.keys(state.answers).length ? clearButton() : ''}</footer>`;
  }

  function ageMarkup() {
    return `<section class="funnel-card card elite-age" aria-labelledby="age-title">
      <span class="stepBadge">Paso 1 • Edad</span>
      <h1 id="age-title" tabindex="-1">¿Tienes 18 años o más?</h1>
      <p class="micro">Esta evaluación es para adultos. No necesitas crear una cuenta.</p>
      <form data-form="age" novalidate><div class="ageChoices">
        <button class="choice" data-age="1" type="button"><b>Sí, tengo 18 años o más</b></button><button class="choice" data-age="0" type="button"><b>No</b></button>
      </div>${errorMarkup()}</form><div class="funnel-navigation actions">${secondaryButton('intro', 'Atrás')}</div>
    </section>`;
  }

  function motivesMarkup() {
    return `<section class="funnel-card card elite-motives" aria-labelledby="motives-title">
      <span class="stepBadge">Paso 2 • Tu experiencia</span>
      <h1 id="motives-title" tabindex="-1">¿Qué te está pasando?</h1>
      <p class="micro">Marca todas las preguntas a las que responderías «sí».</p>
      <form data-form="motives" novalidate><fieldset class="funnel-options motiveGrid"><legend class="visually-hidden">Marca lo que te pasa o lo que buscas</legend>
        ${MOTIVE_DEFINITIONS.map(([key, label]) => `<label class="funnel-option choice"><input type="checkbox" name="motive" value="${key}"${state.motives.includes(key) ? ' checked' : ''}><b>${escape(label)}</b></label>`).join('')}
      </fieldset>${errorMarkup()}<div class="funnel-navigation actions">${secondaryButton('age', 'Atrás')}<button class="funnel-button funnel-button--primary btn pri" type="submit">Continuar</button></div></form>
      ${clearButton()}
    </section>`;
  }

  function promptFor(question) {
    if (question.id !== 'duration') return question.prompt_es;
    const concerns = state.motives.filter(key => key !== 'optimization');
    if (concerns.length > 1) return '¿Desde cuándo notas la dificultad que más te preocupa?';
    return DURATION_PROMPTS[concerns[0] || 'optimization'];
  }

  function questionMarkup() {
    const question = currentQuestion();
    if (!question) { state.stage = 'motives'; return motivesMarkup(); }
    state.questionId = question.id;
    const questions = visibleQuestions(), index = questions.findIndex(item => item.id === question.id), value = state.answers[question.id];
    const fields = question.type === 'text'
      ? `<label class="visually-hidden" for="assessment-answer">${escape(promptFor(question))}</label><textarea class="assessmentText" id="assessment-answer" name="answer" rows="4" maxlength="2000" placeholder="${escape(question.placeholder_es ?? '')}" autocomplete="off" required>${escape(value ?? '')}</textarea><p class="funnel-small">Máximo 2.000 caracteres.</p>`
      : `<div class="funnel-options opts ${question.type.startsWith('scale5') ? 'scale' : question.type === 'boolean' ? 'binary' : 'single'}">${questionOptions(question, assessment).map((option, optionIndex) => `<label class="funnel-option opt"><input type="radio" name="answer" value="${optionIndex}"${value === option.value ? ' checked' : ''} required><span>${escape(option.label)}</span></label>`).join('')}</div>`;
    return `<section class="funnel-card card elite-question" data-question-id="${escape(question.id)}">
      
      <div class="funnel-progress"><span id="assessment-progress-label" class="visually-hidden">Avance de mi evaluación</span><progress max="${questions.length}" value="${index + 1}" aria-labelledby="assessment-progress-label"></progress></div>
      <form data-form="question" novalidate><fieldset class="funnel-question"><legend class="qtitle" tabindex="-1">${escape(promptFor(question))}</legend>${fields}</fieldset>
        ${errorMarkup()}
        <div class="funnel-navigation actions">${secondaryButton('back', 'Atrás')}<button class="funnel-button funnel-button--primary btn pri" type="submit">${state.editing ? 'Confirmar cambio' : index === questions.length - 1 ? 'Revisar mis respuestas' : 'Siguiente'}</button></div>
      </form>
      <div class="funnel-quiet-actions">${secondaryButton('motives', 'Cambiar mis motivos')}${clearButton()}</div>
    </section>`;
  }

  function reviewMarkup() {
    const questions = visibleQuestions();
    const groups = [...new Set(questions.map(question => question.section))];
    return `<section class="funnel-card card" aria-labelledby="review-title">
      <p class="funnel-eyebrow">ANTES DE VER TU INFORME</p>
      <h1 id="review-title" tabindex="-1">Revisa tus respuestas.</h1>
      <p>Puedes cambiar cualquier respuesta antes de continuar.</p>
      <div class="funnel-answer-review">${groups.map(section => `<details><summary>${escape(SECTION_LABELS[section] ?? section)}</summary><dl>${questions.filter(question => question.section === section).map(question => `<div><dt>${escape(promptFor(question))}</dt><dd>${escape(answerLabel(question, state.answers[question.id], assessment))}</dd><dd><button class="funnel-text-button" type="button" data-edit-question="${escape(question.id)}" aria-label="Editar respuesta: ${escape(promptFor(question))}">Editar respuesta</button></dd></div>`).join('')}</dl></details>`).join('')}</div>
      <form data-form="submit" novalidate>
        <div class="funnel-consent"><p id="consent-purpose">Usaremos tus respuestas para preparar tu informe y tu ruta SPM.</p><label class="funnel-check"><input type="checkbox" name="consent" aria-describedby="consent-purpose"${state.consent ? ' checked' : ''}><span>Autorizo el uso de mis respuestas para esta evaluación y mi programa SPM.</span></label><p class="funnel-small"><a href="https://spmdigitalwellness.lovable.app/privacidad" target="_blank" rel="noopener noreferrer">Consulta nuestra política de privacidad</a>.</p></div>
        ${errorMarkup()}
        <div class="funnel-navigation actions">${secondaryButton('back', 'Atrás')}<button class="funnel-button funnel-button--primary btn pri" type="submit"${state.submitting ? ' disabled aria-busy="true"' : ''}>${state.submitting ? 'Preparando tu informe' : 'Ver mi informe inicial SPM'}</button></div>
      </form>
      <p class="funnel-small">${mode === 'review' ? 'Revisión: estas respuestas permanecen en esta sesión del navegador y no activan una compra.' : 'Al continuar se enviarán tus respuestas para elaborar tu informe. No necesitas crear una cuenta.'}</p>
      <div class="funnel-quiet-actions">${secondaryButton('motives', 'Cambiar mis motivos')}${clearButton()}</div>
    </section>`;
  }

  function render(focus = false) {
    if (state.destroyed) return;
    container.innerHTML = state.stage === 'intro' ? introMarkup() : state.stage === 'age' ? ageMarkup() : state.stage === 'motives' ? motivesMarkup() : state.stage === 'review' ? reviewMarkup() : questionMarkup();
    container.dataset.eliteStage = state.stage;
    // Report only after the form and its event handlers are ready.
    if (mode === 'live') {
      try { window.SPMEliteJourney?.progress?.(); } catch { /* Optional metrics. */ }
    }
    save();
    if (focus) {
      container.querySelector('h1, legend[tabindex]')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }

  function validInsightSnapshot(snapshot) {
    const validIds = new Set(visibleQuestions().filter(question => policy.valid(question, state.answers[question.id])).map(question => question.id));
    return { version: 1,
      answered: [...new Set(snapshot?.version === 1 && Array.isArray(snapshot.answered) ? snapshot.answered.filter(id => validIds.has(id)) : [])],
      seen: [...new Set(snapshot?.version === 1 && Array.isArray(snapshot.seen) ? snapshot.seen.filter(n => [1, 2, 3, 4, 5, 6, 7, 8].includes(n)) : [])] };
  }

  function syncInsightAnswers() {
    if (!insights) return;
    const before = insights.snapshot(), next = validInsightSnapshot(before);
    if (JSON.stringify(before) !== JSON.stringify(next)) insights.restore(next);
  }

  function resetInsights() {
    insights?.reset(); state.insightPending = false; state.insightQuestionId = null; container.inert = false;
  }

  function advanceQuestion(question) {
    const questionId = question.id;
    const currentQueue = visibleQuestions();
    const position = currentQueue.findIndex(item => item.id === questionId);
    const isComplete = missing().length === 0;
    const advance = () => {
      if (state.destroyed) return;
      state.insightPending = false; state.insightQuestionId = null; container.inert = false;
      if (state.stage !== 'question' || currentQuestion()?.id !== questionId) return;
      const questions = visibleQuestions(), index = questions.findIndex(item => item.id === questionId);
      if (state.editing) { state.editing = false; state.questionId = missing()[0]?.id; state.stage = state.questionId ? 'question' : 'review'; }
      else if (missing().length === 0) { state.stage = 'review'; state.consent = false; }
      else if (index < questions.length - 1) state.questionId = questions[index + 1].id;
      else { state.stage = 'review'; state.consent = false; }
      state.error = ''; render(true);
    };
    if (!insights) { advance(); return; }
    state.insightPending = true; state.insightQuestionId = questionId; container.inert = true;
    insights.advance(questionId, advance, { total: currentQueue.length, position: position + 1, isLast: isComplete, editing: state.editing });
    // The flow records an answered ID before opening its overlay. Save both
    // pieces here; closing the overlay marks it seen before advance/render.
    save();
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
    syncInsightAnswers();
    state.consent = false;
    const questions = visibleQuestions(), index = questions.findIndex(item => item.id === question.id);
    const label = container.querySelector('#assessment-progress-label'), progress = container.querySelector('progress');
    if (label) label.textContent = 'Avance de mi evaluación';
    if (progress) { progress.max = questions.length; progress.value = index + 1; }
    setError(''); save();
  }

  function change(event) {
    const target = event.target;
    if (state.submitting || state.insightPending || state.destroyed) return;
    if (target.name === 'consent') { state.consent = target.checked; setError(''); }
    if (target.name === 'motive') {
      state.motives = [...container.querySelectorAll('input[name="motive"]:checked')].map(input => input.value).filter(key => knownMotives.has(key));
      state.answers = relevantAnswers(assessment.questions, state.motives, state.answers, policy);
      syncInsightAnswers();
      state.consent = false; setError(''); save();
    }
    if (target.name === 'answer' && target.type !== 'textarea') syncQuestion(target);
  }

  function input(event) {
    if (event.target.tagName === 'TEXTAREA' && !state.submitting && !state.insightPending && !state.destroyed) syncQuestion(event.target);
  }

  function click(event) {
    const button = event.target.closest('button');
    if (!button || !container.contains(button) || state.submitting || state.destroyed) return;
    if (state.insightPending && button.dataset.action !== 'clear') return;
    if (button.dataset.age !== undefined) {
      if (state.stage !== 'age') return;
      state.adult = button.dataset.age === '1';
      if (!state.adult) { setError('Para realizar esta evaluación debes tener 18 años o más.'); save(); return; }
      state.stage = 'motives'; state.consent = false;
    } else if (button.dataset.editQuestion) {
      if (!visibleQuestions().some(question => question.id === button.dataset.editQuestion)) return;
      state.questionId = button.dataset.editQuestion; state.stage = 'question'; state.editing = true; state.consent = false;
    } else if (button.dataset.action === 'clear') {
      resetInsights();
      state.adult = false; state.motives = []; state.answers = {}; state.stage = 'intro'; state.questionId = null; state.consent = false; state.editing = false;
      remove(storage, draftKey);
      if (mode === 'review') remove(storage, ELITE_REVIEW_KEY);
    } else if (['intro', 'age', 'motives'].includes(button.dataset.action)) {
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
    if (state.submitting || state.insightPending || state.destroyed) return;
    const action = form.dataset.form;
    if (action === 'intro') {
      state.stage = state.adult ? 'motives' : 'age'; state.error = ''; render(true); return;
    }
    if (action === 'age') {
      if (!state.adult) return setError('Para realizar esta evaluación debes tener 18 años o más.');
      state.stage = 'motives'; state.error = ''; render(true); return;
    }
    if (action === 'motives') {
      if (!state.motives.length) return setError('Marca al menos una opción para continuar.');
      const firstMissing = missing()[0];
      state.questionId = firstMissing?.id ?? visibleQuestions()[0]?.id;
      state.stage = firstMissing ? 'question' : 'review'; state.error = ''; render(true); return;
    }
    if (action === 'question') {
      const question = currentQuestion();
      if (!policy.valid(question, state.answers[question.id])) return setError(question.type === 'text' ? 'Escribe tu respuesta para continuar.' : 'Selecciona una respuesta para continuar.');
      state.error = ''; advanceQuestion(question); return;
    }
    if (action !== 'submit') return;
    if (!state.adult || !state.motives.length) { state.stage = !state.adult ? 'age' : 'motives'; render(true); return; }
    const pending = missing();
    if (pending.length) { state.questionId = pending[0].id; state.stage = 'question'; state.error = 'Completa esta respuesta para preparar tu informe.'; render(true); return; }
    if (!state.consent) return setError('Confirma el uso de tus respuestas para preparar tu informe.');
    state.submitting = true; state.error = ''; render();
    try {
      const answers = relevantAnswers(assessment.questions, state.motives, state.answers, policy);
      let landingUrl = './landing.html';
      if (mode === 'review') {
        const build = options.buildInitialReport ?? (await import('./report-model.mjs?v=elite16final')).buildInitialReport;
        const report = build({ questions: assessment.questions, responseScales: assessment.responseScales, motives: state.motives, answers });
        if (report.status !== 'ready') throw Object.assign(new Error('Incomplete review'), { code: 'incomplete_assessment' });
        const assessmentId = `review-${window.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
        if (!writeJSON(storage, ELITE_REVIEW_KEY, { version: 1, mode: 'review', assessmentId, motives: state.motives, answers, createdAt: new Date().toISOString() })) {
          throw Object.assign(new Error('Session unavailable'), { code: 'session_unavailable' });
        }
      } else {
        const journey = window.SPMEliteJourney;
        const result = await postEliteOperation(fetcher, { op: 'submit', motives: state.motives, answers, consent: true }, journey);
        if (result?.report?.kind !== 'initial' || typeof result.assessmentId !== 'string') throw Object.assign(new Error('Invalid response'), { code: 'invalid_response' });
        landingUrl = safeLandingURL(result.landingUrl, window.location.href);
        if (!landingUrl) throw Object.assign(new Error('Invalid landing'), { code: 'invalid_response' });
        try { journey?.finish(); } catch { /* Continue to the report. */ }
      }
      if (state.destroyed) return;
      remove(storage, draftKey);
      if (mode === 'review') { navigate('./landing-review.html'); return; }
      // The report is already saved. Do not submit the same assessment again.
      const showReportLink = () => {
        if (state.destroyed || !state.submitting) return;
        const follow = document.createElement('a');
        follow.className = 'spmGuestButton funnel-button funnel-button--primary';
        follow.textContent = 'Ver mi informe inicial';
        follow.href = landingUrl;
        container.replaceChildren(follow);
        follow.focus();
      };
      window.addEventListener('pageshow',e=>{if(e.persisted)showReportLink();},{once:true});
      try { navigate(landingUrl); setTimeout(showReportLink,4000); }
      catch { showReportLink(); }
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
    if (!examplePanel || !scenario || !examplePanel.contains(button) || state.submitting || state.insightPending || state.destroyed) return;
    state.submitting = true;
    const buttons = [...examplePanel.querySelectorAll('[data-elite-example]')];
    const status = examplePanel.querySelector('[data-review-example-status]');
    buttons.forEach(control => { control.disabled = true; });
    if (status) status.textContent = 'Preparando este caso de ejemplo.';
    try {
      const answers = exampleAnswers(assessment, policy, scenario);
      const build = options.buildInitialReport ?? (await import('./report-model.mjs?v=elite16final')).buildInitialReport;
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

  if (!['intro', 'age'].includes(state.stage) && !state.motives.length) state.stage = 'motives';
  if (state.stage === 'review' && missing().length) { state.stage = 'question'; state.questionId = missing()[0].id; }
  // Old drafts have no interlude state. Keep their answers and exact position;
  // new validated advances begin tracking the restored presentation.
  insights?.restore(validInsightSnapshot(saved?.insights));
  container.addEventListener('change', change);
  container.addEventListener('input', input);
  container.addEventListener('click', click);
  container.addEventListener('submit', submit);
  examplePanel?.addEventListener('click', selectExample);
  render();
  const pendingQuestion = currentQuestion();
  if (insights && state.stage === 'question' && saved?.insightQuestionId === pendingQuestion?.id
      && saved?.insights?.answered?.includes(pendingQuestion.id) && policy.valid(pendingQuestion, state.answers[pendingQuestion.id])) advanceQuestion(pendingQuestion);
  return {
    getState: () => ({ stage: state.stage, motives: [...state.motives], answers: { ...state.answers }, questionId: state.questionId, submitting: state.submitting, insightPending: state.insightPending }),
    destroy() {
      state.destroyed = true; resetInsights();
      if (insights && window.SPM_LANG === assessmentLanguage) { if (hadLanguage) window.SPM_LANG = previousLanguage; else delete window.SPM_LANG; }
      container.removeEventListener('change', change); container.removeEventListener('input', input); container.removeEventListener('click', click); container.removeEventListener('submit', submit); examplePanel?.removeEventListener('click', selectExample);
    }
  };
}

if (typeof document !== 'undefined') {
  const container = document.querySelector('[data-elite-assessment]');
  if (container) {
    try { mountAssessment(container); }
    catch { container.textContent = 'No pudimos cargar tu evaluación. Recarga esta página para intentarlo de nuevo.'; }
  }
}
