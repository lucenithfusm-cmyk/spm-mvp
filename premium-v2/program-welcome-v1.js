(()=>{
'use strict';
const note='SPM complementa tu cuidado de la salud. No reemplaza una valoración médica ni tu tratamiento. Si tienes un medicamento prescrito para la función eréctil u otra condición, participar en el programa no es motivo para suspenderlo ni cambiar su dosis. Cualquier ajuste debe acordarse con el profesional que te lo indique.';
const areas={
 erection:['Erección y firmeza','Comprender la respuesta eréctil y reconocer los contextos que la acompañan.','Prácticas de atención a las sensaciones, regulación, confianza y trabajo pélvico según tu perfil.'],
 ejaculation:['Control eyaculatorio','Reconocer cómo aumenta la excitación y aprender a regular el ritmo.','Entrenamiento gradual de control con descansos, apoyos de respiración y conciencia pélvica.'],
 desire:['Deseo sexual','Explorar qué favorece tu interés, tu excitación y la conexión.','Actividades de deseo, sensaciones y contexto, sin exigirte una respuesta concreta.'],
 confidence:['Ansiedad de rendimiento y confianza','Reconocer la presión, la vigilancia del desempeño y los pensamientos que interfieren en el disfrute.','Regulación, focalización, registros de confianza y recursos de recuperación ante una caída.'],
 wellbeing:['Satisfacción y conexión','Dar espacio a tus preferencias, necesidades y comunicación.','Prácticas de conexión, comunicación y atención al disfrute.'],
 lifestyle:['Hábitos y bienestar','Identificar hábitos cotidianos con margen de trabajo.','Recomendaciones de sueño, movimiento y nutrición que se alternan durante el calendario.']
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let signature='';
function mount(){
 const c=window.SPM_RESOURCE_CONTEXT?.(),map=document.getElementById('map');if(!c||!map)return;
 const sig=JSON.stringify([c.userId,c.planId,c.day,c.primary,c.secondary,c.completed,c.answers,c.safety,c.flags]);if(sig===signature)return;signature=sig;
 let card=document.getElementById('spmProgramWelcome');if(!card){card=document.createElement('section');card.id='spmProgramWelcome';card.className='card';map.prepend(card);}
 if(window.SPM_CONTROL_WELCOME?.eligible(c)){
  const start=()=>{document.getElementById('navPlan')?.click();window.SPM_DAILY_PRACTICE?.open();};
  card.innerHTML='<div class="spm-welcome-brand">SPM <span>Digital Wellness · CONTROL</span></div><h1>Tu entrenamiento SPM Control</h1><p>Consulta la bienvenida o continúa en tu jornada de hoy.</p>'+(window.SPM_PROGRAM_RECOVERY?.notice(c)||'')+'<button type="button" class="btn pri" data-welcome-start>Ver mis actividades de hoy →</button><button type="button" class="btn sec" data-control-welcome>Ver bienvenida</button><p class="spm-welcome-note">'+esc(note)+'</p>';
  card.querySelector('[data-welcome-start]').onclick=start;
  card.querySelector('[data-control-welcome]').onclick=()=>window.SPM_CONTROL_WELCOME.open({force:true,start});
  if(window.SPM_CONTROL_WELCOME.shouldOffer(c))window.SPM_CONTROL_WELCOME.open({start});
  return;
 }
 const priorities=[...new Set([c.primary,c.secondary].filter(k=>areas[k]))];
 const complete=(c.completed||[]).length;
 const pending=window.SPM_PROGRAM_RECOVERY?.pending(c).length||0;
 card.innerHTML=`<div class="spm-welcome-brand">SPM <span>Digital Wellness</span></div><h1>Bienvenido a SPM.</h1><p>Qué bueno que estás aquí.</p><p class="spm-welcome-lead">En tu ruta de 28 días encontrarás guías y actividades para explorar tu respuesta sexual y registrar tu experiencia a tu ritmo.</p><p>🔒 Tu programa está protegido por tu cuenta. Tu proceso no se muestra a otros usuarios.</p><h2>Tu ruta es así de simple:</h2><div class="spm-welcome-roadmap"><div><span>1. COMPRENDE</span><p>Conoce tu punto de partida.</p></div><div><span>2. PRACTICA</span><p>Consulta las actividades de hoy y elige las prácticas disponibles.</p></div><div><span>3. OBSERVA</span><p>Si lo deseas, responde los seguimientos de los días 14 y 28.</p></div></div><p>Empieza por hoy. Un día a la vez.</p>${window.SPM_PROGRAM_RECOVERY?.notice(c)||''}<button type="button" class="btn pri" data-welcome-start>Ver mis actividades de hoy →</button><p class="spm-welcome-note">SPM es educativo y complementa tu cuidado de salud. No sustituye una valoración médica ni tu tratamiento. No suspendas medicamentos ni cambies dosis sin indicación profesional.</p>`;
 card.querySelector('[data-welcome-start]').onclick=()=>{document.getElementById('navPlan')?.click();window.SPM_DAILY_PRACTICE?.open();};
}
const style=document.createElement('style');style.textContent='#spmProgramWelcome{background:radial-gradient(ellipse at 100% 0,#234947,transparent 60%),#0b242d;border-color:#4b706e}#spmProgramWelcome h1{font-size:clamp(30px,5vw,46px);line-height:1.1;letter-spacing:-.03em;max-width:620px}.spm-welcome-lead{font-size:20px;max-width:650px}#spmProgramWelcome p,#spmProgramWelcome li{line-height:1.7;color:#c6d8d8}#spmProgramWelcome h2{margin-top:32px;font-size:23px}.spm-welcome-areas{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px}.spm-welcome-areas article,.spm-welcome-progress{border:1px solid #41656b;border-radius:18px;padding:20px;background:#0b232bcc}.spm-welcome-areas h3{color:#8ae3ca;font-size:21px;margin:0 0 12px}#spmProgramWelcome ol{padding-left:24px}#spmProgramWelcome li{padding:5px 0}.spm-welcome-progress{margin:24px 0}#spmProgramWelcome button{min-height:52px;margin:6px 8px 8px 0}.spm-welcome-note{font-size:13px;border-top:1px solid #365960;padding-top:22px;margin:25px 0 0!important}';style.textContent += '.spm-welcome-brand{color:#dfc18f;font-size:36px;font-weight:850;letter-spacing:-.04em;margin-bottom:24px}.spm-welcome-brand span{display:block;color:#dce4ea;font-size:12px;letter-spacing:.17em;font-weight:500;margin-top:4px}#spmProgramWelcome{background:linear-gradient(135deg,#0f2e4f,#0b242d);border-color:#c5a46c77}.spm-welcome-roadmap{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin:28px 0}.spm-welcome-roadmap>div{border-top:1px solid #c5a46c88;padding-top:18px}.spm-welcome-roadmap span{display:block;color:#dfc18f;font-size:12px;letter-spacing:.08em;margin-bottom:10px}.spm-welcome-roadmap b{font-size:19px}.spm-welcome-roadmap p{font-size:15px;margin:8px 0}#spmProgramWelcome .btn.pri{background:#c5a46c;color:#091e30}#spmProgramWelcome .spm-welcome-note{font-size:14px}@media(max-width:620px){.spm-welcome-roadmap{grid-template-columns:1fr;gap:14px}.spm-welcome-roadmap>div{padding-top:14px}}';document.head.append(style);
window.addEventListener('spm:resourcecontext',mount);window.addEventListener('spm:session-change',()=>{signature='';document.getElementById('spmProgramWelcome')?.remove();});
window.SPM_PROGRAM_WELCOME={mount};mount();
})();
