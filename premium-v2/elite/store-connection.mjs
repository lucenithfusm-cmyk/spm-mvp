import {mountInitialReport} from './report-view.mjs';
const PROGRAM_ORIGIN='https://spm-premium-staging.vercel.app';
const STORE_ORIGIN='https://spmdigitalwellness.lovable.app';
const EVALUATION=PROGRAM_ORIGIN+'/premium-v2/elite/evaluacion.html';
const INITIAL_REPORT=PROGRAM_ORIGIN+'/premium-v2/elite/landing.html';

// Mount inside the existing Elite landing. Only an initial report crosses this
// bridge. No assessment answers, account credentials or full report are sent.
export async function mountStoreReport(container,{fetcher=fetch,location=window.location,history=window.history}={}){
 if(!container?.ownerDocument)throw Error('A report container is required');
 if(location.origin!==STORE_ORIGIN)throw Error('This connection belongs to the official SPM store');
 const doc=container.ownerDocument;
 function fallback(message){
  container.replaceChildren();
  const title=doc.createElement('h2');title.textContent='Tu informe inicial SPM';
  const text=doc.createElement('p');text.textContent=message;
  const start=doc.createElement('a');start.href=EVALUATION;start.textContent='Hacer mi evaluación gratuita';
  const recover=doc.createElement('a');recover.href=INITIAL_REPORT;recover.textContent='Recuperar mi informe inicial';
  container.append(title,text,start,doc.createTextNode(' · '),recover);
 }
 const url=new URL(location.href),ticket=new URLSearchParams(url.hash.slice(1)).get('spm_elite');
 if(!ticket){fallback('Empieza con tu evaluación para conocer tus prioridades y la propuesta de entrenamiento SPM Elite.');return null;}
 // Consume the opaque one-use handoff in memory, then remove it before other
 // scripts or a shared link can reuse it. Answers never appear in this URL.
 const clean=new URLSearchParams(url.hash.slice(1));clean.delete('spm_elite');
 history.replaceState(null,'',url.pathname+url.search+(clean.size?'#'+clean.toString():''));
 if(!/^[a-f0-9]{64}$/.test(ticket)){fallback('Abre nuevamente el enlace de tu evaluación para recuperar tu vista inicial.');return null;}
 container.setAttribute('aria-busy','true');container.textContent='Preparando tu informe inicial…';
 try{
  const response=await fetcher(PROGRAM_ORIGIN+'/api/spm-elite-bridge',{method:'POST',credentials:'omit',cache:'no-store',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'exchange',ticket})});
  if(!response.ok)throw Error('exchange');const value=await response.json();
  const checkout=new URL(value.checkoutUrl);
  if(checkout.origin!==PROGRAM_ORIGIN||checkout.pathname!=='/elite/'||checkout.username||checkout.password||checkout.search||!/^#spm_elite=[a-f0-9]{64}$/.test(checkout.hash)||value.report?.kind!=='initial')throw Error('response');
  return mountInitialReport(container,value.report,{onContinue:()=>location.assign(checkout.href)});
 }catch{fallback('Puedes recuperar tu informe inicial desde la evaluación y continuar con tu programa.');return null;}
 finally{container.removeAttribute('aria-busy');}
}
