/* Elite resolves the server-prepared route through the approved shared renderers. */
(function installEliteAgenda(root) {
  'use strict';
  const base = root.SPM_AGENDA;
  if (!base || root.SPM_ELITE_AGENDA) return;
  const VERSION = 'spm-20261203-v4', ROUTE_VERSION = 'spm-elite-20261214-v1';
  const clone = value => JSON.parse(JSON.stringify(value));
  let current = null;
  const eligible = c => c?.productKey === 'elite';
  function install(route) {
    if (route?.routeVersion !== ROUTE_VERSION || route?.scheduleVersion !== VERSION || typeof route.routeId !== 'string') throw Error('invalid_elite_route');
    for (let day = 1; day <= 28; day++) {
      const rows = route.days?.[day];
      if (!Array.isArray(rows) || !rows.length || rows.length > 6 || rows.some(a => a.scheduledDay !== day ||
        a.scheduleVersion !== VERSION || a.routeVersion !== ROUTE_VERSION || typeof a.contentId !== 'string' ||
        typeof a.assignmentId !== 'string' || !a.assignmentId.startsWith(ROUTE_VERSION + ':' + route.routeId + ':')) ||
        new Set(rows.map(a => a.id)).size !== rows.length || new Set(rows.map(a => a.contentId)).size !== rows.length) throw Error('invalid_elite_route');
    }
    current = clone(route);
    return current.routeId;
  }
  function selection(c) {
    if (!eligible(c)) return base.selection(c);
    const rows = current?.days?.[Number(c.day)];
    if (!rows) return null;
    return { primary: clone(rows[0]), support: null, resources: clone(rows.slice(1)) };
  }
  function hydrate(spec, c) {
    // A neutral source context loads content only. Access, safety, module
    // readiness and persistence continue to use the real account/plan/day.
    const source = { ...c, productKey: undefined, userId: 'spm-content-catalog', planId: spec.sourceRoute,
      primary: spec.sourceRoute, secondary: null, motives: [spec.sourceRoute], day: Number(spec.sourceDay),
      answers: { ...c.answers, pf_awareness: 'unsure', pf_tension: 1 }, safety: 'none', flags: [], checkins: [],
      completed: [], scheduleVersion: 'legacy' };
    let item = base.resolve(source).assignments?.find(a => a.id === spec.sourceActivityId);
    if (spec.kind === 'pelvic' && spec.pelvicIntent === 'scheduled') item = { kind: 'pelvic', pelvicIntent: 'scheduled', pelvicPreference: 'classic', summary: 'Sesión de contracción y relajación según tu preparación guardada.' };
    if (spec.kind === 'video' && !item) {
      const video = root.SPM_VIDEO_LIBRARY?.find(x => x.key === spec.videoKey);
      if (video) item = { kind: 'video', videoKey: video.key, duration: video.duration, summary: root.SPM_VIDEO_ACTIONS?.summary(video.key) || 'Abre la explicación de hoy.' };
    }
    if (spec.kind === 'program-checkpoint') item = { kind: 'program-checkpoint', summary: 'Reúne lo que reconoces de tu proceso y elige tus próximos pasos.' };
    if (!item) throw Error('elite_content_unavailable');
    return { ...item, ...spec, optional: spec.optional === true,
      confidenceDay: spec.confidenceDay || undefined,
      connectionDay: spec.connectionDay || (spec.kind === 'connection' ? spec.sourceDay : undefined),
      label: spec.role === 'primary' ? 'TU PRÁCTICA PRINCIPAL' : spec.trainingRole === 'support' ? 'APOYO SEGÚN TU EVALUACIÓN' : spec.selectedCore ? 'TU RECORRIDO PERSONAL' : 'APOYO DE HOY',
      optionalLabel: spec.role === 'primary' ? 'PRÁCTICA PRINCIPAL · VOLUNTARIA' : 'APOYO · VOLUNTARIO', integratedExplanations: [] };
  }
  function resolve(c) {
    if (!eligible(c)) return base.resolve(c);
    const day = Number(c?.day), rows = current?.days?.[day];
    const failure = { ok: false, code: 'elite-route-unavailable', reason: 'No se pudo recuperar tu recorrido. Recarga para continuar con tus registros.', version: VERSION, route: current?.routeId, day, assignments: [], required: [], resources: [] };
    if (!c.userId || !c.planId || c.scheduleVersion !== VERSION || !Number.isInteger(day) || day < 1 || day > 28 || !rows) return failure;
    try {
      const assignments = rows.filter(a => a.condition !== 'strength' || root.SPM_DAILY_RESOURCES?.strengthEligible?.(c) === true).map(a => hydrate(a, c));
      return { ok: true, version: VERSION, routeVersion: ROUTE_VERSION, route: current.routeId, day, assignments,
        required: assignments.filter(a => a.required), resources: assignments.filter(a => a.role === 'resource'), conditionalSupport: null };
    } catch { return { ...failure, code: 'elite-content-unavailable', reason: 'No se pudo preparar una práctica de tu recorrido. Recarga para reintentar.' }; }
  }
  function metadata(a) {
    const value = base.metadata(a);
    return a?.routeVersion === ROUTE_VERSION ? { ...value, routeVersion: ROUTE_VERSION } : value;
  }
  function matches(a, record) {
    return base.matches(a, record) && (a?.routeVersion !== ROUTE_VERSION || record?.routeVersion === ROUTE_VERSION);
  }
  root.SPM_AGENDA = Object.freeze({ ...base, resolve, selection, metadata, matches });
  root.SPM_ELITE_AGENDA = Object.freeze({ install, clear: () => { current = null; }, current: () => clone(current), assignment: (day, id) => clone(current?.days?.[Number(day)]?.find(a => a.id === id) || null), resolve, VERSION, ROUTE_VERSION });
})(window);
