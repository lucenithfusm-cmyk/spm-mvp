/**
 * Pure, Spanish report projections for the approved SPM assessment catalog.
 *
 * buildInitialReport({ questions, motives, answers, profile?, responseScales?,
 *   routeContext? }) returns the visitor's initial report ON the Elite landing.
 * buildCompleteReport(input) adds findings and the validated baseline. It must
 * be called by a trusted service only AFTER access and welcome are verified.
 * Neither builder authorizes access; a client-supplied paid/access flag has no
 * effect. Do not send the complete projection with the public response.
 *
 * `questions`, `responseScales` and scorer `profile` come from approved server
 * configuration. `routeContext` must be supplied by the trusted route resolver,
 * never forwarded from request JSON. A resolved context contains
 * { source: 'server-resolved', routeId, assignments: [{ day, contentId }] }.
 * Structural checking here is not authentication of that context.
 *
 * Ordinal responses remain their original satisfaction/frequency/feeling
 * labels. Goal selection determines training priorities, not a diagnosis.
 * No medical severity, cause, erection percentage, or prognosis is inferred.
 */

export const REPORT_VERSION = 'spm-elite-report-v1';

const MOTIVES = ['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing', 'optimization'];
const COMMON_SECTIONS = ['goal', 'lifestyle', 'health', 'pelvic_floor', 'safety'];
const SCALES = {
  satisfaction: { es: ['Nada satisfecho', 'Poco satisfecho', 'Más o menos', 'Satisfecho', 'Muy satisfecho'] },
  frequency: { es: ['Nunca', 'Rara vez', 'A veces', 'Frecuentemente', 'Casi siempre'] },
  feeling: { es: ['Para nada', 'Un poco', 'Algo', 'Bastante', 'Mucho'] },
};
const AREAS = {
  erection: {
    title: 'Erección y firmeza',
    anchors: ['e_firm', 'e_maint', 'e_init', 'e_loss', 'e_position', 'e_solo_partner', 'e_morning'],
    focus: 'reconocer tu respuesta eréctil y entrenar la atención a las sensaciones durante la actividad sexual',
  },
  ejaculation: {
    title: 'Control eyaculatorio',
    anchors: ['ej_control', 'ej_sat', 'ej_awareness', 'ej_slow', 'ej_distress', 'ej_pattern'],
    focus: 'reconocer cómo aumenta tu excitación y practicar la regulación del ritmo, las pausas y el estímulo',
  },
  desire: {
    title: 'Deseo y excitación',
    anchors: ['d_desire', 'd_arousal', 'd_init', 'd_responsive'],
    focus: 'reconocer los contextos y las sensaciones que acompañan tu deseo y tu excitación',
  },
  confidence: {
    title: 'Confianza y presencia',
    anchors: ['c_conf', 'c_fail', 'c_presence', 'c_monitor', 'c_avoid'],
    focus: 'practicar la atención a las sensaciones y una forma de vivir la intimidad con menos autoevaluación',
  },
  wellbeing: {
    title: 'Bienestar y conexión',
    anchors: ['w_sat', 'w_comm', 'w_connect', 'w_test'],
    focus: 'dar espacio a tus preferencias, la comunicación, las sensaciones y el disfrute individual o compartido',
  },
  lifestyle: {
    title: 'Hábitos y energía',
    anchors: ['l_sleep', 'l_stress', 'l_energy', 'l_activity'],
    focus: 'organizar hábitos de descanso, movimiento y manejo del estrés acordes con tus objetivos',
  },
  pelvic_floor: {
    title: 'Reconocimiento del piso pélvico',
    anchors: ['pf_awareness', 'pf_tension'],
    focus: 'reconocer la contracción suave y la relajación del piso pélvico',
  },
};
const SECTION_TITLES = {
  goal: 'Tu objetivo y su contexto',
  ...Object.fromEntries(Object.entries(AREAS).map(([key, area]) => [key, area.title])),
  health: 'Contexto de salud que compartiste',
  safety: 'Señales revisadas en tu evaluación',
};
const FREQUENCY = {
  e_init: 'logras una erección cuando deseas actividad sexual',
  e_maint: 'mantienes la erección durante la actividad sexual que deseas',
  e_loss: 'pierdes firmeza antes o poco después de la penetración',
  e_position: 'notas que la erección disminuye al cambiar de posición o estímulo',
  e_morning: 'notas erecciones matutinas o espontáneas',
  ej_awareness: 'reconoces el aumento de excitación antes de que la eyaculación se vuelva inevitable',
  ej_slow: 'logras bajar el ritmo, pausar o cambiar el estímulo cuando la excitación sube rápido',
  ej_distress: 'el tiempo eyaculatorio te genera angustia, frustración o evitación',
  d_init: 'sientes interés en iniciar intimidad',
  d_responsive: 'el deseo aumenta después de iniciar la intimidad en un contexto relajado y placentero',
  c_monitor: 'vigilas tu erección, el tiempo o tu desempeño durante el sexo',
  c_fail: 'los pensamientos sobre fallar interfieren con tu excitación o disfrute',
  c_presence: 'logras concentrarte en las sensaciones agradables en lugar de evaluarte',
  c_avoid: 'evitas o pospones la intimidad por preocupación sobre tu desempeño',
  w_test: 'el sexo se siente como una prueba que debes aprobar',
  l_sleep: 'logras un sueño suficiente y reparador',
  l_activity: 'realizas actividad física en una semana habitual',
  l_stress: 'notas que un estrés alto afecta tu energía, tu estado de ánimo o tu intimidad',
  pf_tension: 'notas tensión, dolor perineal o pélvico, o dificultad para relajarte después de la actividad sexual',
};
const SATISFACTION = {
  e_firm: 'la firmeza de tus erecciones',
  ej_sat: 'tu tiempo eyaculatorio habitual',
  d_desire: 'tu nivel de deseo sexual',
  w_sat: 'tu experiencia sexual general',
  l_energy: 'tu nivel habitual de energía durante el día',
};
const FEELING = {
  ej_control: 'el control que sientes sobre el momento de eyacular',
  d_arousal: 'la facilidad que sientes para excitarte mental y físicamente',
  c_conf: 'la seguridad que sientes antes de la actividad sexual',
  w_comm: 'tu comodidad al comunicar tu ritmo, tus preferencias y tus necesidades',
  w_connect: 'tu conexión y comodidad emocional durante la intimidad',
};

function valid(question, value) {
  if (question.type === 'boolean') return typeof value === 'boolean';
  if (question.type === 'text') return typeof value === 'string' && value.trim().length > 0 && value.length <= 2000;
  if (question.type === 'scale5' || question.type === 'scale5_reverse') return Number.isInteger(value) && value >= 1 && value <= 5;
  return question.type === 'single' && question.options?.some(option => option.value === value) === true;
}

function label(question, value, scales) {
  if (question.type === 'boolean') return value ? 'Sí' : 'No';
  if (question.type === 'text') return value.trim();
  if (question.type.startsWith('scale5')) return scales[question.response_scale]?.es?.[value - 1] || null;
  return question.options?.find(option => option.value === value)?.es || null;
}

function narrative(question, value, responseLabel) {
  const id = question.id;
  if (FREQUENCY[id] && question.response_scale === 'frequency') return `${responseLabel} ${FREQUENCY[id]}.`;
  if (SATISFACTION[id] && question.response_scale === 'satisfaction') {
    return `Al valorar tu satisfacción con ${SATISFACTION[id]}, respondes «${responseLabel}».`;
  }
  if (FEELING[id] && question.response_scale === 'feeling') return `Al valorar ${FEELING[id]}, respondes «${responseLabel}».`;
  if (id === 'e_solo_partner') return `Al comparar la erección a solas y en pareja, indicas: «${responseLabel}».`;
  if (id === 'ej_pattern') return `Sobre la preocupación por el tiempo eyaculatorio, indicas: «${responseLabel}».`;
  if (id === 'duration') return `El tiempo que llevas notando lo que quieres mejorar es: «${responseLabel}».`;
  if (id === 'pf_awareness') return `Sobre identificar, contraer y relajar el piso pélvico, indicas: «${responseLabel}».`;
  return `Tu respuesta: «${responseLabel}».`;
}

function readAssessment(input) {
  if (!input || !Array.isArray(input.questions) || !input.questions.length) throw new TypeError('An approved question catalog is required');
  const questions = input.questions;
  if (questions.some(q => !q || typeof q.id !== 'string' || !q.id || typeof q.type !== 'string' || typeof q.prompt_es !== 'string') || new Set(questions.map(q => q.id)).size !== questions.length) {
    throw new TypeError('Invalid approved question catalog');
  }
  const motives = [...new Set((Array.isArray(input.motives) ? input.motives : []).filter(key => MOTIVES.includes(key)))];
  const answers = input.answers && typeof input.answers === 'object' && !Array.isArray(input.answers) ? input.answers : {};
  const sections = new Set(COMMON_SECTIONS);
  motives.filter(key => key !== 'optimization').forEach(key => sections.add(key));
  if (motives.includes('optimization')) ['confidence', 'wellbeing', 'desire'].forEach(key => sections.add(key));
  const scales = input.responseScales || SCALES;
  const byId = new Map(questions.map(q => [q.id, q]));
  // Validate the whole parent chain: a stale hidden follow-up never becomes a
  // reported answer merely because its own immediate condition still matches.
  function visible(q, ancestors = new Set()) {
    if (!q.show_if) return true;
    const parent = byId.get(q.show_if.id);
    if (!parent || ancestors.has(q.id) || !sections.has(parent.section)) return false;
    return valid(parent, answers[parent.id]) && answers[parent.id] === q.show_if.equals && visible(parent, new Set([...ancestors, q.id]));
  }
  const active = questions.filter(q => sections.has(q.section) && visible(q));
  const observations = active.flatMap(q => {
    const value = answers[q.id];
    if (!valid(q, value)) return [];
    const responseLabel = label(q, value, scales);
    if (!responseLabel) return [];
    return [{ question: q, value, responseLabel, text: narrative(q, value, responseLabel) }];
  });
  const observedIds = new Set(observations.map(o => o.question.id));
  const missingQuestionIds = active.filter(q => !observedIds.has(q.id)).map(q => q.id);
  return { motives, observations, missingQuestionIds, ready: motives.length > 0 && missingQuestionIds.length === 0 };
}

// These checks describe literal endorsed responses, not clinical thresholds:
// a concern occurring at all, a reported lack/low level, or a stated skill gap.
function hasTrainingEvidence(observation) {
  const { question: q, value } = observation;
  if (q.type === 'scale5_reverse') return value !== 1;
  if (q.type === 'scale5') return value === 1 || value === 2;
  return q.id === 'pf_awareness' && ['hard_to_relax', 'unsure', 'no_control'].includes(value);
}

function areaObservations(context, key) {
  const order = AREAS[key]?.anchors || [];
  return context.observations.filter(o => o.question.section === key)
    .sort((a, b) => order.indexOf(a.question.id) - order.indexOf(b.question.id));
}

function previewText(observations, count = 2) {
  // Include an explicitly reported concern when present and another observed
  // anchor. This also preserves positive answers in a mixed presentation.
  const first = observations.find(hasTrainingEvidence) || observations[0];
  return [first, ...observations.filter(o => o !== first)].filter(Boolean).slice(0, count).map(o => o.text).join(' ');
}

function safetyProjection(context) {
  const flags = context.observations.filter(o => ['urgent', 'review'].includes(o.question.safety) && o.value === true);
  const level = flags.some(o => o.question.safety === 'urgent') ? 'urgent' : flags.length ? 'review' : 'none';
  if (level === 'none') return { level, title: '', text: '', items: [] };
  return {
    level,
    title: level === 'urgent' ? 'Tu seguridad va primero' : 'Hay información que conviene revisar',
    text: level === 'urgent'
      ? 'Tus respuestas incluyen una señal que requiere valoración médica urgente antes de continuar con un programa de entrenamiento.'
      : 'Tus respuestas incluyen información que conviene revisar con un profesional antes de avanzar con actividades de mayor intensidad.',
    // Keep urgent AND review findings visible in both projections, even when
    // the rest of the assessment is incomplete. They are never a paid benefit.
    items: flags.sort((a, b) => (a.question.safety === 'urgent' ? 0 : 1) - (b.question.safety === 'urgent' ? 0 : 1))
      .map(o => ({ key: o.question.id, title: o.question.prompt_es, text: 'Marcaste «Sí» en esta pregunta.' })),
  };
}

function routeIsResolved(route) {
  return route?.source === 'server-resolved' && typeof route.routeId === 'string' && route.routeId.trim().length > 0
    && Array.isArray(route.assignments) && route.assignments.length > 0
    && route.assignments.every(a => Number.isInteger(a.day) && a.day >= 1 && a.day <= 28 && typeof a.contentId === 'string' && a.contentId.trim().length > 0);
}

function nextStep(kind, ready, safety, routeContext) {
  if (safety.level === 'urgent') return { title: 'Primero, atiende esta señal', text: safety.text, items: [], buttonLabel: '', enabled: false };
  if (!ready) return { title: 'Completa tu evaluación', text: 'Faltan respuestas válidas para preparar una lectura fiel de tus prioridades.', items: [], buttonLabel: '', enabled: false };
  const routeText = routeIsResolved(routeContext)
    ? 'Tu ruta de trabajo ya está preparada a partir de esta evaluación.'
    : 'Tu evaluación será la base para organizar tu recorrido de entrenamiento.';
  if (kind === 'complete') return {
    title: 'Tu evaluación orienta el recorrido', text: routeText,
    items: [], buttonLabel: 'Comenzar mi recorrido', enabled: true,
  };
  return {
    title: 'Continúa con tu informe completo',
    text: `Esta es la vista inicial de tu evaluación. Al ingresar a SPM Elite recibirás, después de la bienvenida, tu informe completo y la guía de trabajo. ${routeText}`,
    items: ['La lectura detallada de las áreas que evaluaste.', 'Tu punto de partida para seguir tu evolución.', 'La guía que integra tus prioridades de entrenamiento.', 'Tu informe completo para guardar o descargar dentro del programa.'],
    buttonLabel: 'Ingresar a SPM Elite', enabled: true,
  };
}

function commonProjection(input, kind) {
  const context = readAssessment(input);
  const primaryKeys = context.motives.map(key => key === 'optimization' ? 'lifestyle' : key)
    .filter(key => areaObservations(context, key).length > 0);
  // Scorer metadata can order already supported goals; it cannot invent a
  // diagnosis, a missing answer, or an additional chosen training priority.
  if (primaryKeys.includes(input.profile?.primary)) {
    primaryKeys.sort((a, b) => (a === input.profile.primary ? 0 : 1) - (b === input.profile.primary ? 0 : 1));
  }
  const priorities = primaryKeys.map(key => ({
    key, title: AREAS[key].title,
    text: `Elegiste trabajar esta área. El foco de entrenamiento es ${AREAS[key].focus}.`,
  }));
  const summary = primaryKeys.map(key => ({ key, title: AREAS[key].title, text: previewText(areaObservations(context, key)) }));
  // Optimization already asks these areas. The approved scorer may select a
  // support area even when its literal responses are neutral, rather than a
  // reported lack. Keep that support aligned with the resolved curriculum,
  // require its actual answers, and leave the visitor's chosen goal intact.
  const optimizationSupport = context.motives.includes('optimization')
    && ['desire', 'confidence', 'wellbeing'].includes(input.profile?.primary)
    ? input.profile.primary : null;
  const supportAreas = Object.keys(AREAS).filter(key => !primaryKeys.includes(key))
    .map(key => [key, areaObservations(context, key)])
    .filter(([key, observations]) => observations.some(hasTrainingEvidence)
      || (key === optimizationSupport && AREAS[key].anchors.every(id => observations.some(o => o.question.id === id))))
    .map(([key, observations]) => ({ key, title: AREAS[key].title,
      text: `${previewText(observations, 1)} ${key === optimizationSupport ? 'Para complementar tu objetivo de hábitos y energía, el trabajo de apoyo se centra en' : 'El trabajo de apoyo se centra en'} ${AREAS[key].focus}.` }));
  const safety = safetyProjection(context);
  const report = {
    version: REPORT_VERSION, kind, placement: kind === 'initial' ? 'landing' : 'after-welcome',
    title: kind === 'initial' ? 'Tu informe inicial SPM' : 'Tu informe completo SPM',
    badge: kind === 'initial' ? 'Vista inicial de tu evaluación' : 'Tu evaluación y tu punto de partida',
    status: context.ready ? 'ready' : 'incomplete',
    sectionTitles: { summary: 'Lo que nos cuentas', priorities: priorities.length === 1 ? 'Tu prioridad de entrenamiento' : 'Tus prioridades de entrenamiento', supportAreas: 'Áreas de apoyo' },
    summary, priorities, supportAreas, safety,
    nextStep: nextStep(kind, context.ready, safety, input.routeContext),
  };
  if (!context.ready) {
    report.missingQuestionIds = [...context.missingQuestionIds];
    report.needsMotives = context.motives.length === 0;
  }
  return { context, report };
}

/** Public allowlist: no raw answers, medical history, scores, IDs or full report. */
export function buildInitialReport(input) {
  return commonProjection(input, 'initial').report;
}

/** Private projection; trusted caller must verify purchase/access and welcome. */
export function buildCompleteReport(input) {
  const { context, report } = commonProjection(input, 'complete');
  const sections = [...new Set(context.observations.map(o => o.question.section))];
  report.findings = sections.map(key => ({
    key, title: SECTION_TITLES[key] || key,
    items: context.observations.filter(o => o.question.section === key).map(o => ({
      key: o.question.id, title: o.question.prompt_es, text: o.text,
      questionId: o.question.id, responseLabel: o.responseLabel,
    })),
  }));
  report.baseline = {
    source: 'initial-assessment',
    dimensions: sections.map(key => ({
      key, title: SECTION_TITLES[key] || key,
      observations: context.observations.filter(o => o.question.section === key).map(o => ({
        questionId: o.question.id, question: o.question.prompt_es,
        responseLabel: o.responseLabel, value: typeof o.value === 'string' ? o.value.trim() : o.value,
      })),
    })),
  };
  return report;
}
