import { mountAssessment, ELITE_API } from './assessment.mjs?v=elite16final';
import { mountInitialReport } from './report-view.mjs?v=elite16final';

const service = '/api/spm-elite-training';
const errors = {
  invalid_login: 'Revisa el correo y la contraseña de tu cuenta SPM.',
  denied: 'No pudimos confirmar una compra con acceso a Elite. Antes de volver a pagar, solicita ayuda con tu acceso.',
  rate_limited: 'Espera unos minutos antes de volver a intentarlo.',
  expired: 'La sesión terminó. Verifica tu cuenta para comenzar de nuevo.',
  unavailable: 'No pudimos completar la verificación. Inténtalo de nuevo en unos minutos.'
};

export function startContinuity(win, doc, assess = mountAssessment, present = mountInitialReport) {
  const el = id => doc.getElementById(id);
  const note = (text = '') => { el('notice').textContent = text; };
  let proof, pending, view, busy = false, version = 0;
  const setBusy = value => {
    busy = value;
    for (const id of ['check', 'claim', 'cancel']) el(id).disabled = value;
  };
  function screen(id) {
    for (const name of ['access','assessment','summary','ready']) el(name).hidden = name !== id;
    el('cancel').hidden = id !== 'assessment' && id !== 'summary';
    doc.body.classList.toggle('elite-assessment', id === 'assessment');
    doc.body.classList.toggle('report-page', id === 'summary');
    note();
    win.scrollTo(0, 0);
  }
  function clear() {
    ++version;
    proof = pending = undefined;
    view?.destroy();
    view = null;
    el('report').replaceChildren();
    el('assessment').replaceChildren();
    el('confirm').hidden = true;
    el('agree').checked = false;
    el('password').value = el('account').value = '';
    setBusy(false);
  }
  function finish() {
    clear();
    screen('ready');
    el('success').focus();
  }
  function request(action, detail = {}) {
    return win.fetch(service, { method:'POST', credentials:'same-origin', cache:'no-store',
      redirect:'error', headers:{'Content-Type':'application/json', Accept:'application/json'},
      body:JSON.stringify({ op:'continuity-' + action, ...detail }) });
  }
  async function cancel() {
    clear();
    screen('access');
    setBusy(true);
    const current = version;
    try {
      if (!(await request('cancel')).ok) throw Error();
      if (current === version) note('Saliste de la verificación.');
    } catch {
      if (current === version) note('Borramos tus respuestas de esta pantalla. Revisa tu conexión antes de continuar.');
    } finally {
      if (current === version) { setBusy(false); el('start').focus(); }
    }
  }
  function fail(error) {
    if (error === 'expired' || error === 'denied' || error === 'invalid_login') {
      clear();
      screen('access');
    }
    note(Object.hasOwn(errors, error) ? errors[error] : errors.unavailable);
    el('notice').focus();
  }
  function showReport() {
    if (!pending || !proof) return;
    view?.destroy();
    view = null;
    el('assessment').replaceChildren();
    const { report, claimProof } = pending;
    const allowed = report.status === 'ready' && report.safety?.level !== 'urgent' &&
      report.nextStep?.enabled === true && typeof claimProof === 'string' && !!claimProof;
    screen('summary');
    // Keep the original findings and any safety advice. This flow has no commercial CTA.
    view = present(el('report'), { ...report, nextStep:{ enabled:allowed } }, { titleLevel:1 });
    el('confirm').hidden = !allowed;
    if (!allowed) {
      pending = undefined;
      if (report.safety?.level !== 'urgent') note(errors.unavailable);
    }
    el('report').focus();
  }
  async function submit(url, options) {
    const current = version;
    const {op, consent, motives, answers} = JSON.parse(options.body);
    if (url !== ELITE_API || op !== 'submit' || consent !== true || !proof || busy) throw Error();
    setBusy(true);
    try {
      const response = await request('submit', { proof, motives, answers, consent:true });
      const data = await response.clone().json();
      if (current !== version) throw Error();
      if (!response.ok) {
        if (['expired','denied','invalid_login'].includes(data.error)) fail(data.error);
      } else if (data.report?.kind === 'initial' && typeof data.assessmentId === 'string') {
        pending = { report:data.report, assessmentId:data.assessmentId, claimProof:data.claimProof };
      }
      return response;
    } finally {
      if (current === version) setBusy(false);
    }
  }
  async function verify(event) {
    event.preventDefault();
    if (busy || el('access').hidden) return;
    const current = version;
    setBusy(true);
    note('Verificando tu acceso…');
    try {
      const task = request('check', { email:el('account').value.trim(), password:el('password').value });
      el('password').value = '';
      const response = await task;
      const data = await response.json();
      if (current !== version) return;
      if (!response.ok) return fail(data.error);
      if (data.state === 'active') return finish();
      if (data.state !== 'eligible' || typeof data.proof !== 'string' || !data.proof) return fail();
      proof = data.proof;
      el('account').value = '';
      screen('assessment');
      view = assess(el('assessment'), { mode:'live', storage:null, fetch:submit, navigate:showReport });
      el('assessment').querySelector('h1')?.focus();
    } catch {
      if (current === version) { clear(); screen('access'); fail(); }
    } finally {
      el('password').value = '';
      if (current === version) setBusy(false);
    }
  }
  async function claim(event) {
    event.preventDefault();
    if (busy || !proof || !pending?.claimProof || el('confirm').hidden || !el('agree').checked) return;
    const current = version;
    setBusy(true);
    note('Activando tu acceso…');
    try {
      const response = await request('claim', { proof, claimProof:pending.claimProof,
        assessmentId:pending.assessmentId, consent:true });
      const data = await response.json();
      if (current !== version) return;
      if (response.ok && data.state === 'active') finish();
      else fail(data.error);
    } catch {
      if (current === version) fail();
    } finally {
      if (current === version) setBusy(false);
    }
  }
  el('verify').addEventListener('submit', verify);
  el('confirm').addEventListener('submit', claim);
  el('cancel').addEventListener('click', cancel);
  win.addEventListener('pagehide', () => { clear(); screen('access'); });
  win.addEventListener('pageshow', event => { if (event.persisted) { clear(); screen('access'); } });
  el('agree').checked = false;
  setBusy(false);
  note();
}
if (typeof window !== 'undefined' && window.top === window) startContinuity(window, document);
