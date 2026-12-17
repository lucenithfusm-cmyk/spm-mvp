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


const escapeText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const list = value => Array.isArray(value) ? value : [];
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

function safetyMarkup(safety, ctx) {
  if (!safety) return '';
  const notes=list(safety.notes).map(t=>'<p>'+escapeText(t)+'</p>').join('');
  if(safety.level==='none')return notes?'<aside class="r-advice"><b>Para tener en cuenta</b>'+notes+'</aside>':'';
  const tone = safety.level === 'urgent' ? 'urgent' : 'review';
  const id = `${ctx.idPrefix}-safety`;
  return `<aside class="spm-elite-report__safety spm-elite-report__safety--${tone}" aria-labelledby="${id}">
    ${heading(ctx.sectionLevel, safety.title, id)}
    ${safety.text ? `<p>${escapeText(safety.text)}</p>` : ''}
    ${list(safety.items).length ? `<ul>${safety.items.map(item => `<li>${item.title ? `<strong>${escapeText(item.title)}</strong> ` : ''}${escapeText(item.text)}</li>`).join('')}</ul>` : ''}
    ${safety.level==="urgent"?"":notes}
  </aside>`;
}

function actionButton(action, label, callback, className = '') {
  return `<button type="button" class="spm-elite-report__button ${className}" data-report-action="${action}"${hasCallback(callback) ? '' : ' disabled'}>${escapeText(label)}</button>`;
}

// A small decorative signature only, never a score or quantitative graphic.
function signature(){
  return '<svg class="r-mark" aria-hidden="true" viewBox="0 0 240 150" fill="none">'+
    Array.from({length:13},(_,i)=>'<path d="M-6 '+(12+10*i)+' C 65 '+(150-i*8)+',105 '+(20+i*8)+',165 75 S 210 '+(95-i*4)+',260 '+(40+i*4)+'" stroke="'+(i===6?'#f2cb8a':'#75d4c8')+'" opacity="'+(i===6?1:.3)+'" stroke-width="'+(i===6?2:1)+'"/>').join('')+
    '<circle cx="165" cy="75" r="22" stroke="#73e8d7" opacity=".4"/><circle cx="165" cy="75" r="11" fill="#103438" stroke="#eccc8e"/><circle cx="165" cy="75" r="4" fill="#f8d39a"/></svg>';
}
function wrapReport(report,ctx,inner){
  const id=ctx.idPrefix+'-title';
  return '<section class="spm-elite-report spm-elite-report--'+report.kind+'" data-spm-report="'+report.kind+'" aria-labelledby="'+id+'">'+
    '<header class="r-head">'+signature()+'<p class="r-label">SPM Elite  ·  '+escapeText(report.badge)+'</p>'+
    heading(ctx.titleLevel,report.kind==='initial'?'Tu informe inicial SPM':'Tu informe completo SPM',id)+'</header>'+
    '<div class="r-content">'+safetyMarkup(report.safety,ctx)+inner+'<p data-report-status role="status" aria-live="polite" hidden></p></div></section>';
}
function intro(report,ctx){
  const paragraphs=list(report.summary);
  if(!paragraphs.length)return '';
  const end=report.kind==='initial'?continuation(report):'';
  return '<div class="r-narrative">'+paragraphs.map((x,index)=>{
    if(!end||index!==paragraphs.length-1)return '<p>'+escapeText(x.text)+'</p>';
    // Keep the last word, the three dots and the lock on the same line on mobile.
    const text=String(x.text).trimEnd().replace(/[.\u2026]+$/u,'');
    const split=text.lastIndexOf(' ')+1;
    return '<p>'+escapeText(text.slice(0,split))+'<span class="r-ending">'+
      escapeText(text.slice(split))+end+'</span></p>';
  }).join('')+'</div>';
}
function next(report,ctx,options){
  const step=report.nextStep;
  if(!step?.title||report.safety?.level==='urgent')return '';
  const button=step.enabled===true&&report.status==='ready'&&hasCallback(options.onContinue)?
    actionButton('continue',step.buttonLabel,options.onContinue,'r-primary'):'';
  return '<section class="r-next">'+heading(ctx.sectionLevel,step.title,'')+'<p>'+escapeText(step.text)+'</p>'+button+'</section>';
}
// Mark the end of a free preview without rendering any locked material.
// Safety alerts and incomplete responses remain independent of the marker.
function continuation(report){
  if(report.status!=='ready'||!report.nextStep?.enabled||!list(report.summary).length)return '';
  return '<span class="r-continuation" role="img" aria-label="El informe continúa dentro de SPM Elite.">'+
    '<span class="r-ellipsis" aria-hidden="true">...</span>'+
    '<svg class="r-lock" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor" fill-opacity=".09"/>'+
    '<circle cx="12" cy="15" r="1.35" fill="currentColor" stroke="none"/><path d="M12 16v2"/></svg></span>';
}
export function initialReportMarkup(report,options={}){
  const ctx=context(report,'initial',options);
  if(report.safety?.level==='urgent')return wrapReport(report,ctx,'');
  return wrapReport(report,ctx,intro(report,ctx)+next(report,ctx,options));
}
function weekView(schedule,ctx,primary){
  if(!Array.isArray(schedule)||schedule.length!==28||schedule.some(d=>!Array.isArray(d)))return '';
  const counts=(n,sing,plural)=>n+' '+(n===1?sing:plural);
  function day(cards,n){
    const main=cards.find(x=>x.role==='primary'&&!x.optional);
    const support=cards.filter(x=>x!==main&&!x.optional);
    const resources=cards.filter(x=>x.optional);
    const listItems=items=>items.map(o=>'<li>'+escapeText(o.title)+'</li>').join('');
    const extra=resources.length?'<li class="r-extra">Opcional</li>'+listItems(resources):'';
    const more=(support.length||extra)?'<ul>'+listItems(support)+extra+'</ul>':'';
    return '<li><span class="r-label">Día '+n+'</span><div>'+
      (main?'<strong>'+escapeText(main.title)+'</strong>':'')+more+(!cards.length?'Sin actividades disponibles por ahora.':'')+'</div></li>';
  }
  function week(w){
    const days=schedule.slice(w*7,w*7+7);
    const activities=days.flat();
    const area={erection:'la firmeza',ejaculation:'el control eyaculatorio',desire:'el deseo',confidence:'la confianza',wellbeing:'la conexión y el disfrute'}[primary];
    const frequency=days.filter(rows=>rows.some(x=>x.trainingDomain===primary&&!x.optional)).length;
    const focus=area&&frequency?'Esta semana dedicarás '+counts(frequency,'día','días')+' a trabajar '+area+'.':'';
    const lab=activities.filter(x=>x.family==='pelvic_lab');
    const strength=activities.filter(x=>x.family==='pelvic_strength').length;
    const opt=lab.every(x=>x.optional);
    const cadence=lab.length?'El trabajo de piso pélvico incluye '+
      counts(lab.length,opt?'sesión opcional de reconocimiento':'sesión de reconocimiento',opt?'sesiones opcionales de reconocimiento':'sesiones de reconocimiento')+
      (strength?' y '+counts(strength,'sesión opcional de fuerza','sesiones opcionales de fuerza'):'')+'.':'';
    const note=[focus,cadence].filter(Boolean).join(' ');
    return '<details class="r-week spm-elite-report__details"><summary>Semana '+(w+1)+'<span>Días '+(7*w+1)+' a '+(7*w+7)+'</span></summary>'+
      (note?'<p>'+escapeText(note)+'</p>':'')+
      '<ol>'+days.map((cards,j)=>day(cards,w*7+j+1)).join('')+'</ol></details>';
  }
  return '<section class="r-weeks" id="'+ctx.idPrefix+'-agenda" tabindex="-1">'+
    '<p>Abre cada semana para ver el orden de las prácticas. Puedes elegir los recursos opcionales que te resulten útiles.</p>'+
    [0,1,2,3].map(week).join('')+'</section>';
}
export function completeReportMarkup(report,options={}){
  const ctx=context(report,'complete',options);
  if(report.safety?.level==='urgent'||report.status!=='ready')return wrapReport(report,ctx,next(report,ctx,options));
  const route=weekView(options.schedule,ctx,options.primary);
  const plan=report.plan?'<section class="r-approach">'+heading(ctx.sectionLevel,'Cómo vamos a trabajarlo','')+
    '<p>'+escapeText(report.plan)+'</p><p'+(report.progress?.includes('¿')?' class="r-question"':'')+'>'+escapeText(report.progress)+'</p></section>':'';
  const schedule=route?'<details class="r-calendar"><summary>Ver mi ruta de 28 días</summary>'+route+
    '<p class="r-timing">El día 14 revisarás tus avances. El día 28 tendrás tu evaluación de cierre y tu informe final.</p></details>':'';
  const start=report.nextStep?.enabled&&hasCallback(options.onContinue)?actionButton('continue',report.nextStep.buttonLabel,options.onContinue,'r-primary'):'';
  return wrapReport(report,ctx,intro(report,ctx)+plan+schedule+start);
}
function mountReport(container, report, options, markup) {
  if (!container || typeof container.querySelector !== 'function' || !('innerHTML' in container)) {
    throw new TypeError('A report container element is required.');
  }
  container.innerHTML = markup(report, options);
  const element = container.querySelector('[data-spm-report]');
  const status = element.querySelector('[data-report-status]');
  const cleanups = [];
  let destroyed = false;
  for (const button of element.querySelectorAll('[data-report-action="continue"]')) {
    const callback = options.onContinue;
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
          status.textContent = 'No pudimos continuar. Inténtalo de nuevo.';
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
