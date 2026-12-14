/**
 * SPM Elite report presentation.
 *
 * The initial report belongs at the top of the public Elite landing. This module
 * deliberately renders only its public projection, even if extra fields arrive.
 *
 * Complete reports must be fetched by the caller through trusted access checks
 * and presented after the welcome. A `kind` check is a rendering contract, never
 * an entitlement check. This component does not read storage, URLs or purchases.
 */

let instanceCount = 0;

const PUBLIC_BOUNDARY = 'Este es el resumen inicial de tu evaluación. Al activar SPM Elite recibirás tu informe completo y comenzarás tu recorrido de 28 días.';

const escapeText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const list = value => Array.isArray(value) ? value : [];
const text = (value, fallback = '') => value == null || value === '' ? fallback : String(value);
const hasCallback = value => typeof value === 'function';

function context(report, expectedKind, options) {
  if (!report || report.kind !== expectedKind) {
    throw new TypeError(`Expected an ${expectedKind} report projection.`);
  }
  const idPrefix = options.idPrefix ?? `spm-elite-${expectedKind}-${++instanceCount}`;
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(idPrefix)) {
    throw new TypeError('Report idPrefix must be a valid, unique HTML identifier.');
  }
  const titleLevel = options.titleLevel ?? 2;
  if (![1, 2, 3].includes(titleLevel)) {
    throw new TypeError('Report titleLevel must be 1, 2 or 3.');
  }
  return { idPrefix, titleLevel, sectionLevel: titleLevel + 1, cardLevel: titleLevel + 2 };
}

function heading(level, title, id, className = '') {
  return `<h${level}${id ? ` id="${id}"` : ''}${className ? ` class="${className}"` : ''}>${escapeText(title)}</h${level}>`;
}

function cardSection(items, { title, name, className = '', ...ctx }) {
  const entries = list(items);
  if (!entries.length) return '';
  const sectionId = `${ctx.idPrefix}-${name}`;
  return `<section class="spm-elite-report__section ${className}" aria-labelledby="${sectionId}">
    ${heading(ctx.sectionLevel, title, sectionId)}
    <ul class="spm-elite-report__cards" role="list">${entries.map(item => `<li class="spm-elite-report__card" data-report-key="${escapeText(item.key)}">
      ${heading(ctx.cardLevel, item.title, '')}
      <p>${escapeText(item.text)}</p>
    </li>`).join('')}</ul>
  </section>`;
}

function safetyMarkup(safety, ctx) {
  if (!safety || safety.level === 'none') return '';
  const tone = safety.level === 'urgent' ? 'urgent' : 'review';
  const id = `${ctx.idPrefix}-safety`;
  return `<aside class="spm-elite-report__safety spm-elite-report__safety--${tone}" aria-labelledby="${id}">
    ${heading(ctx.sectionLevel, safety.title, id)}
    ${safety.text ? `<p>${escapeText(safety.text)}</p>` : ''}
    ${list(safety.items).length ? `<ul>${safety.items.map(item => `<li>${item.title ? `<strong>${escapeText(item.title)}</strong> ` : ''}${escapeText(item.text)}</li>`).join('')}</ul>` : ''}
  </aside>`;
}

function actionButton(action, label, callback, className = '') {
  return `<button type="button" class="spm-elite-report__button ${className}" data-report-action="${action}"${hasCallback(callback) ? '' : ' disabled'}>${escapeText(label)}</button>`;
}

function nextStepMarkup(report, ctx, options) {
  const step = report.nextStep;
  if (!step) return '';
  const initial = report.kind === 'initial';
  const enabled = step.enabled === true && report.status !== 'incomplete' && report.safety?.level !== 'urgent';
  const id = `${ctx.idPrefix}-next`;
  // The initial boundary is explicit. Incomplete or urgent assessments retain
  // the model's recovery/orientation text and never show the purchase action.
  const boundary = initial && enabled ? PUBLIC_BOUNDARY : step.text;
  return `<section class="spm-elite-report__next" aria-labelledby="${id}">
    ${heading(ctx.sectionLevel, text(step.title, initial ? 'Tu evaluación continúa en SPM Elite' : 'Tu siguiente paso'), id)}
    ${boundary ? `<p>${escapeText(boundary)}</p>` : ''}
    ${list(step.items).length ? `<ul class="spm-elite-report__value-list">${step.items.map(item => `<li>${escapeText(item)}</li>`).join('')}</ul>` : ''}
    ${enabled ? actionButton('continue', initial ? 'Comenzar mi programa SPM Elite' : text(step.buttonLabel, 'Continuar mi programa'), options.onContinue, 'spm-elite-report__button--primary') : ''}
  </section>`;
}

function mainSections(report, ctx) {
  const titles = report.sectionTitles ?? {};
  return cardSection(report.summary, { ...ctx, title: text(titles.summary, 'Lo que nos cuentas'), name: 'summary', className: 'spm-elite-report__summary' })
    + cardSection(report.priorities, { ...ctx, title: text(titles.priorities, 'Tus prioridades de entrenamiento'), name: 'priorities', className: 'spm-elite-report__priorities' })
    + cardSection(report.supportAreas, { ...ctx, title: text(titles.supportAreas, 'Áreas de apoyo'), name: 'support', className: 'spm-elite-report__support' });
}

function findingsMarkup(report, ctx, options) {
  const findings = list(report.findings);
  if (!findings.length) return '';
  const id = `${ctx.idPrefix}-findings`;
  return `<details class="spm-elite-report__section spm-elite-report__details spm-elite-report__findings" aria-labelledby="${id}"${options.expandedDetails === true ? ' open' : ''}>
    <summary>${heading(ctx.sectionLevel, 'Tu evaluación en detalle', id)}</summary>
    ${findings.map(group => `<section class="spm-elite-report__finding-group">
      ${heading(ctx.cardLevel, group.title, '')}
      <dl>${list(group.items).map(item => `<div><dt>${escapeText(item.title)}</dt><dd>${escapeText(item.text)}</dd>${item.responseLabel ? `<dd class="spm-elite-report__response">Tu respuesta: ${escapeText(item.responseLabel)}</dd>` : ''}</div>`).join('')}</dl>
    </section>`).join('')}
  </details>`;
}

function baselineMarkup(report, ctx, options) {
  const dimensions = list(report.baseline?.dimensions).filter(item => list(item.observations).length);
  if (!dimensions.length) return '';
  const id = `${ctx.idPrefix}-baseline`;
  return `<details class="spm-elite-report__section spm-elite-report__details spm-elite-report__baseline" aria-labelledby="${id}"${options.expandedDetails === true ? ' open' : ''}>
    <summary>${heading(ctx.sectionLevel, 'Tu punto de partida', id)}</summary>
    <p>Tus respuestas iniciales servirán como referencia para observar tu evolución durante el programa.</p>
    ${dimensions.map(dimension => `<section class="spm-elite-report__finding-group">
      ${heading(ctx.cardLevel, dimension.title, '')}
      <dl>${list(dimension.observations).map(observation => `<div><dt>${escapeText(observation.question)}</dt><dd>${escapeText(observation.responseLabel)}</dd></div>`).join('')}</dl>
    </section>`).join('')}
  </details>`;
}

function wrapReport(report, ctx, inner) {
  const initial = report.kind === 'initial';
  const titleId = `${ctx.idPrefix}-title`;
  const title = initial ? 'Tu informe inicial SPM' : text(report.title, 'Tu informe completo SPM');
  const badge = initial ? 'Vista inicial de tu evaluación' : text(report.badge, 'Tu evaluación completa');
  return `<section class="spm-elite-report spm-elite-report--${report.kind}" data-spm-report="${report.kind}" aria-labelledby="${titleId}">
    <header class="spm-elite-report__header">
      <p class="spm-elite-report__badge">${escapeText(badge)}</p>
      ${heading(ctx.titleLevel, title, titleId)}
    </header>
    ${inner}
    <p class="spm-elite-report__status" data-report-status role="status" aria-live="polite" hidden></p>
  </section>`;
}

/** Public projection only; no findings, baseline, downloads or print controls. */
export function initialReportMarkup(report, options = {}) {
  const ctx = context(report, 'initial', options);
  return wrapReport(report, ctx, mainSections(report, ctx) + safetyMarkup(report.safety, ctx) + nextStepMarkup(report, ctx, options));
}

/**
 * Rendering only: the caller must already have trusted access and complete the
 * welcome. Print/download controls exist only for callbacks supplied by caller.
 */
export function completeReportMarkup(report, options = {}) {
  const ctx = context(report, 'complete', options);
  const exportActions = [
    hasCallback(options.onDownload) ? actionButton('download', 'Descargar mi informe', options.onDownload, 'spm-elite-report__button--secondary') : '',
    hasCallback(options.onPrint) ? actionButton('print', 'Imprimir mi informe', options.onPrint, 'spm-elite-report__button--secondary') : ''
  ].join('');
  const actions = exportActions ? `<div class="spm-elite-report__actions" role="group" aria-label="Acciones de tu informe completo">${exportActions}</div>` : '';
  return wrapReport(report, ctx, mainSections(report, ctx) + safetyMarkup(report.safety, ctx) + nextStepMarkup(report, ctx, options) + findingsMarkup(report, ctx, options) + baselineMarkup(report, ctx, options) + actions);
}

function mountReport(container, report, options, markup) {
  if (!container || typeof container.querySelector !== 'function' || !('innerHTML' in container)) {
    throw new TypeError('A report container element is required.');
  }
  container.innerHTML = markup(report, options);
  const element = container.querySelector('[data-spm-report]');
  const status = element.querySelector('[data-report-status]');
  const callbacks = { continue: options.onContinue };
  if (report.kind === 'complete') {
    callbacks.print = options.onPrint;
    callbacks.download = options.onDownload;
  }
  const cleanups = [];
  let destroyed = false;
  if (report.kind === 'complete') {
    const view = container.ownerDocument.defaultView;
    let beforePrintState = null;
    const expandForPrint = () => {
      if (beforePrintState) return;
      beforePrintState = [...element.querySelectorAll('details.spm-elite-report__details')].map(detail => ({ detail, open:detail.open }));
      beforePrintState.forEach(({ detail }) => { detail.open = true; });
    };
    const restoreAfterPrint = () => {
      beforePrintState?.forEach(({ detail, open }) => { detail.open = open; });
      beforePrintState = null;
    };
    view?.addEventListener('beforeprint', expandForPrint);
    view?.addEventListener('afterprint', restoreAfterPrint);
    cleanups.push(() => {
      view?.removeEventListener('beforeprint', expandForPrint);
      view?.removeEventListener('afterprint', restoreAfterPrint);
      restoreAfterPrint();
    });
  }
  for (const button of element.querySelectorAll('[data-report-action]')) {
    const action = button.dataset.reportAction;
    const callback = callbacks[action];
    if (!hasCallback(callback)) continue;
    let pending = false;
    const listener = async () => {
      if (pending || destroyed) return;
      pending = true;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      status.textContent = '';
      status.hidden = true;
      try {
        await callback(report);
      } catch {
        if (!destroyed) {
          status.textContent = action === 'continue' ? 'No pudimos continuar. Inténtalo de nuevo.' : 'No pudimos preparar tu informe. Inténtalo de nuevo.';
          status.hidden = false;
        }
      } finally {
        pending = false;
        if (!destroyed) {
          button.disabled = false;
          button.removeAttribute('aria-busy');
        }
      }
    };
    button.addEventListener('click', listener);
    cleanups.push(() => button.removeEventListener('click', listener));
  }
  return {
    element,
    destroy() {
      destroyed = true;
      cleanups.forEach(cleanup => cleanup());
    }
  };
}

/** Embed immediately after assessment, inside the actual Elite landing. */
export function mountInitialReport(container, report, options = {}) {
  return mountReport(container, report, options, initialReportMarkup);
}

/** Caller has already checked access, fetched the full report and shown welcome. */
export function mountCompleteReport(container, report, options = {}) {
  return mountReport(container, report, options, completeReportMarkup);
}
