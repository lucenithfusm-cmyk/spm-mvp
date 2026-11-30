(()=>{
'use strict';
const TIPS={
 nutrition:[
  {id:'nut.01',title:'Arma un plato más completo',body:'Mañana intenta incluir una fuente de proteína que ya toleres junto con una porción generosa de vegetales. Puede ser pescado, pollo, huevo, leguminosas, tofu u otra opción compatible con tu alimentación.',cta:'Abrir Nutrición SPM'},
  {id:'nut.02',title:'Añade color al plato',body:'Incluye mañana al menos dos tipos de vegetales o frutas de colores diferentes. La meta es variedad, no perfección.',cta:'Abrir Nutrición SPM'},
  {id:'nut.03',title:'Cambia una bebida',body:'Si mañana tomas una bebida azucarada, prueba reemplazar una por agua, agua con gas sin azúcar o una bebida sin azúcar que toleres.',cta:'Abrir Nutrición SPM'},
  {id:'nut.04',title:'Incluye una fuente cardioprotectora',body:'Elige para mañana una opción como leguminosas, frutos secos, pescado, aceite de oliva o vegetales variados, siempre que sea compatible con tus indicaciones médicas.',cta:'Abrir Nutrición SPM'},
  {id:'nut.05',title:'Haz una comida más predecible',body:'Evita llegar con hambre extrema. Si puedes, organiza para mañana una comida principal con proteína, vegetales y una porción de carbohidrato que te resulte adecuada.',cta:'Abrir Nutrición SPM'},
  {id:'nut.06',title:'Menos ultraprocesado, más comida real',body:'Elige para mañana una preparación sencilla hecha con alimentos reconocibles en lugar de uno de tus ultraprocesados habituales.',cta:'Abrir Nutrición SPM'},
  {id:'nut.07',title:'Observa cómo comes',body:'Come mañana una comida sin pantalla y un poco más despacio. SPM busca hábitos sostenibles, no reglas rígidas.',cta:'Abrir Nutrición SPM'},
  {id:'nut.08',title:'Planifica una opción fácil',body:'Deja lista una opción simple para mañana: fruta, yogur natural, frutos secos, huevos, leguminosas u otra alternativa adecuada para ti.',cta:'Abrir Nutrición SPM'},
  {id:'nut.09',title:'No busques un “afrodisíaco”',body:'Mañana enfócate en patrón y consistencia: alimentos variados, proteína suficiente para tus necesidades, vegetales y buena hidratación.',cta:'Abrir Nutrición SPM'},
  {id:'nut.10',title:'Revisa una sola mejora',body:'Elige para mañana una cosa de tu alimentación que puedas sostener esta semana. Una mejora pequeña y repetible vale más que una dieta extrema.',cta:'Abrir Nutrición SPM'}
 ],
 movement:[
  {id:'mov.01',title:'Camina con intención',body:'Si es seguro para ti, camina a un ritmo que te haga respirar un poco más rápido sin impedirte hablar. Elige una duración cómoda y observa cómo te sientes al terminar.',cta:'Abrir Movimiento SPM'},
  {id:'mov.02',title:'Rompe el tiempo sentado',body:'En una pausa de tus actividades, levántate a tu ritmo. Camina o cambia de posición antes de retomar lo que estabas haciendo.',cta:'Abrir Movimiento SPM'},
  {id:'mov.03',title:'Suma movimiento cotidiano',body:'Hoy elige una oportunidad concreta: caminar una distancia corta, usar escaleras si son seguras para ti o hacer una vuelta adicional.',cta:'Abrir Movimiento SPM'},
  {id:'mov.04',title:'Movilidad a tu ritmo',body:'Explora movimientos suaves de cuello, hombros, columna, caderas y tobillos a tu ritmo, sin llevar ninguna zona al dolor.',cta:'Abrir Movimiento SPM'},
  {id:'mov.05',title:'Un poco más de ritmo',body:'En una parte de tu caminata habitual, aumenta el ritmo mientras te resulte cómodo y vuelve luego a tu paso habitual.',cta:'Abrir Movimiento SPM'},
  {id:'mov.06',title:'Fuerza funcional',body:'Si tu condición física lo permite, practica a tu ritmo movimientos básicos como sentarte y levantarte de una silla, empujar una pared o elevar talones.',cta:'Abrir Movimiento SPM'},
  {id:'mov.07',title:'Muévete después de una comida',body:'Después de una comida, elige un recorrido cómodo y camina a paso suave. Al terminar, vuelve a tus actividades.',cta:'Abrir Movimiento SPM'},
  {id:'mov.08',title:'Hazlo fácil de repetir',body:'Elige hoy un tipo de movimiento que realmente podrías repetir varias veces por semana. SPM prioriza adherencia sobre intensidad.',cta:'Abrir Movimiento SPM'},
  {id:'mov.09',title:'Observa tu energía',body:'Después de moverte, registra mentalmente cómo quedó tu energía. La actividad debe adaptarse a tu tolerancia, no agotarte por obligación.',cta:'Abrir Movimiento SPM'}
 ],
 sleep:[
  {id:'slp.01',sleepTipId:'sl-horario-01',title:'Protege tu hora de despertar',body:'Intenta mantener mañana una hora de despertar similar a la habitual. La regularidad ayuda a ordenar el ritmo de sueño.',cta:'Abrir Sueño SPM'},
  {id:'slp.02',sleepTipId:'sl-pantallas-01',title:'Baja la estimulación esta noche',body:'Si puedes, reduce pantallas y luz intensa al prepararte para dormir y cambia a una actividad más tranquila.',cta:'Abrir Sueño SPM'},
  {id:'slp.03',sleepTipId:'sl-habitacion-01',title:'Prepara la habitación',body:'Haz hoy un ajuste sencillo: menos luz, menos ruido, una temperatura cómoda o retirar una distracción del dormitorio.',cta:'Abrir Sueño SPM'},
  {id:'slp.04',sleepTipId:'sl-rutina-01',title:'Crea una rutina de cierre',body:'Elige una actividad tranquila que puedas repetir antes de acostarte: higiene, lectura, música suave, estiramiento o ducha tibia. Hazla a tu ritmo y observa cómo te sientes.',cta:'Abrir Sueño SPM'},
  {id:'slp.05',sleepTipId:'sl-cafeina-01',title:'Revisa la cafeína',body:'Si sueles tomar café, té energizante o bebidas estimulantes tarde, prueba adelantar hoy la última toma y observa si cambia tu descanso.',cta:'Abrir Sueño SPM'},
  {id:'slp.06',sleepTipId:'sl-alcohol-01',title:'No uses alcohol para dormir',body:'El alcohol puede dar sueño al inicio pero fragmentar el descanso. Evita usarlo como estrategia para conciliar el sueño.',cta:'Abrir Sueño SPM'},
  {id:'slp.07',sleepTipId:'sl-cena-01',title:'Cena con margen',body:'Si es posible, evita acostarte inmediatamente después de una comida muy abundante. Deja algo de tiempo para que el cuerpo se acomode.',cta:'Abrir Sueño SPM'},
  {id:'slp.08',sleepTipId:'sl-movimiento-02',title:'Luz natural al comenzar el día',body:'Busca luz natural durante la mañana cuando sea posible y por el tiempo que te resulte cómodo. Es una señal útil para tu ritmo de sueño-vigilia.',cta:'Abrir Sueño SPM'},
  {id:'slp.09',sleepTipId:'sl-despertares-02',title:'Si no puedes dormir, evita pelear con el sueño',body:'Si llevas un buen rato despierto y frustrado, sal de la cama un momento, realiza una actividad tranquila con poca luz y vuelve cuando aparezca sueño.',cta:'Abrir Sueño SPM'}
 ]
};
if(window.SPM_NUTRITION_DAILY)TIPS.nutrition=window.SPM_NUTRITION_DAILY.cards;
const ORDER=['nutrition','movement','sleep'];
const META={
 nutrition:{label:'Nutrición',resourceId:'wellness.nutrition',icon:'🥗'},
 movement:{label:'Movimiento',resourceId:'wellness.movement',icon:'⚡'},
 sleep:{label:'Sueño',resourceId:'wellness.sleep',icon:'🌙'}
};
function day(){return Number(window.SPM_CURRENT_DAY||document.documentElement.dataset.spmCurrentDay||1)||1}
const SCHEDULE={nutrition:[1,4,7,10,13,16,19,22,25,28],movement:[2,5,8,11,14,17,20,23,26],sleep:[1,3,4,6,7,9,10,12,13,15,16,18,19,21,22,24,25,27]};
TIPS.movement[7]={id:'mov.08',movementId:'swim',title:'Actividad en el agua',body:'Si tienes acceso seguro y es adecuado para ti, elige movimiento suave en el agua. Consulta la ficha de actividad acuática. Si no puedes, elige una caminata cómoda como alternativa.',cta:'Ver actividad en el agua'};
TIPS.movement[8]={id:'mov.09',movementId:'dance',title:'Bailar y moverte',body:'Elige música que disfrutes y baila a un ritmo cómodo, adaptado a tu movilidad. Puedes hacerlo sentado o de pie. Consulta la ficha de baile y detente si aparece malestar.',cta:'Ver baile y movimiento'};
const MOVEMENT_STEPS={
 'mov.01':['Elige un recorrido seguro para caminar.','Si es seguro para ti, camina durante el tiempo que te resulte cómodo, a un ritmo que te haga respirar un poco más rápido y te permita hablar.','Al terminar, observa cómo se sienten tu cuerpo y tu energía.'],
 'mov.02':['En una pausa de tus actividades, levántate a tu ritmo.','Camina o cambia de posición antes de retomar lo que estabas haciendo.'],
 'mov.03':['Elige una oportunidad concreta para moverte hoy: caminar una distancia corta, usar escaleras si son seguras para ti o hacer una vuelta adicional.','Incorpora esa opción a una de tus actividades habituales.'],
 'mov.04':['Colócate en una postura cómoda para moverte.','Mueve suavemente cuello, hombros, columna, caderas y tobillos.','Mantén los movimientos dentro de un rango cómodo, sin llevar ninguna zona al dolor.'],
 'mov.05':['Empieza tu caminata habitual a un paso cómodo.','En una parte del recorrido, aumenta el ritmo mientras te resulte cómodo.','Después vuelve a tu paso cómodo.'],
 'mov.06':['Si tu condición física lo permite, elige movimientos básicos como sentarte y levantarte de una silla, empujar una pared o elevar talones.','Practícalos a tu ritmo, adaptando la actividad a tu capacidad. Al terminar, observa cómo te sientes.'],
 'mov.07':['Después de una comida, elige un recorrido cómodo.','Camina a paso suave y vuelve a tus actividades al terminar.'],
 'mov.08':['Revisa la ficha de actividad acuática. Hazla solo si sabes nadar y en un entorno seguro o supervisado; no nades solo.','Si es adecuado para ti, realiza movimiento suave en el agua.','Si no puedes realizarla, elige una caminata cómoda como alternativa.'],
 'mov.09':['Revisa la ficha de baile y elige música que disfrutes.','Baila a un ritmo cómodo, adaptado a tu movilidad. Puedes hacerlo sentado o de pie.','Detente si aparece malestar.']
};
// Añade las láminas recuperadas sin sustituir las indicaciones ni la agenda clínica.
// Las recomendaciones sin lámina conservan su presentación y funcionamiento actuales.
const MOVEMENT_VISUALS={
 'mov.01':{image:'assets/movement-daily-cards/day-02.webp',imageAlt:'Tarjeta de Movimiento del día 2: Camina con intención.',optionalBenefit:'Una caminata adaptada a tu capacidad contribuye al cuidado cardiovascular, que también participa en la función eréctil.'},
 'mov.02':{image:'assets/movement-daily-cards/day-05.webp',imageAlt:'Tarjeta de Movimiento del día 5: Rompe el tiempo sentado.',optionalBenefit:'Interrumpir periodos prolongados sentado facilita incorporar movimiento cotidiano al cuidado cardiometabólico.'},
 'mov.03':{image:'assets/movement-daily-cards/day-08.webp',imageAlt:'Tarjeta de Movimiento del día 8: Suma movimiento cotidiano.',optionalBenefit:'Acumular oportunidades de movimiento a lo largo del día ayuda a mantener la actividad física de forma sostenible.'},
 'mov.04':{image:'assets/movement-daily-cards/day-11.webp',imageAlt:'Tarjeta de Movimiento del día 11: Movilidad a tu ritmo.',optionalBenefit:'Conservar movilidad en caderas, columna y hombros puede facilitar posturas cómodas durante la vida cotidiana y la intimidad.'},
 'mov.05':{image:'assets/movement-daily-cards/day-14.webp',imageAlt:'Tarjeta de Movimiento del día 14: Un poco más de ritmo.',optionalBenefit:'Ajusta el ritmo a tu tolerancia y conserva la posibilidad de hablar con comodidad. La regularidad es parte del cuidado cardiovascular.'},
 'mov.08':{image:'assets/movement-daily-cards/day-23.webp',imageAlt:'Tarjeta de Movimiento del día 23: Actividad en el agua.',optionalBenefit:'Elige una actividad compatible con tu movilidad y tus indicaciones de salud para mantener el hábito de movimiento.'}
};
TIPS.movement.forEach(t=>{t.steps=MOVEMENT_STEPS[t.id];if(MOVEMENT_VISUALS[t.id])Object.assign(t,MOVEMENT_VISUALS[t.id]);});
function tipsFor(d=day()){
 return ORDER.flatMap(cat=>{
  const index=SCHEDULE[cat].indexOf(Number(d));if(index<0)return [];
  const sleep=window.SPM_SLEEP_LIBRARY_V1?.tips?.[index];
  const tip=cat==='sleep'&&sleep?{id:'slp.'+sleep.id,sleepTipId:sleep.id,title:sleep.title,body:sleep.body+' '+sleep.action,steps:sleep.steps,cta:'Abrir Sueño SPM'}:TIPS[cat][index];
  if(!tip)return [];
  return [{...tip,body:tip.body,category:cat,label:META[cat].label,icon:META[cat].icon,resourceId:META[cat].resourceId,day:Number(d)}];
 });
}
function tipFor(d=day()){return tipsFor(d)[0];}
function render(){
 const hero=document.getElementById('spmTodayHero');if(!hero)return;
 if(window.SPM_DAILY_PRACTICE){document.getElementById('spmWellnessTip')?.remove();return;}
 const tip=tipFor();let box=document.getElementById('spmWellnessTip');
 if(!box){box=document.createElement('section');box.id='spmWellnessTip';box.className='spm-wellness-tip';hero.appendChild(box)}
 box.dataset.category=tip.category;box.innerHTML='<div class="spm-wellness-tip-top"><div class="spm-wellness-tip-icon" aria-hidden="true">'+tip.icon+'</div><div><div class="spm-wellness-kicker">RECOMENDACIÓN DE BIENESTAR · '+tip.label.toUpperCase()+'</div><h3>'+tip.title+'</h3></div></div><p>'+tip.body+'</p><div class="spm-wellness-actions"><span>Una acción breve · '+tip.label+' reaparece cada 3 días</span><div class="spm-wellness-buttons"><button type="button" class="btn sec" id="spmWellnessOpen">'+tip.cta+'</button><button type="button" class="btn sec ghost" id="spmWellnessLibrary">Biblioteca Bienestar</button></div></div>';
 const btn=document.getElementById('spmWellnessOpen');
 if(btn)btn.onclick=()=>{if(tip.category==='nutrition'&&window.SPM_RESOURCES?.open)return window.SPM_RESOURCES.open('nutrition',tip.day,{origin:'dailyPlan'});if(tip.category==='movement'&&window.SPM_RESOURCES?.open)return window.SPM_RESOURCES.open('movement',tip.day,{origin:'dailyPlan'});if(tip.category==='sleep'&&window.SPM_SLEEP_LIBRARY_V1?.open)return window.SPM_SLEEP_LIBRARY_V1.open({origin:'dailyPlan',tip:tip.sleepTipId});window.dispatchEvent(new CustomEvent('spm:open-wellness-library',{detail:{resourceId:tip.resourceId,origin:'dailyPlan',day:tip.day}}));};document.getElementById('spmWellnessLibrary')?.addEventListener('click',()=>window.SPM_WELLNESS_LIBRARY_V1?.open?.({origin:'dailyPlan'}));
 try{localStorage.setItem('spm_wellness_tip_today_v1',JSON.stringify({...tip,shownAt:new Date().toISOString()}))}catch(_){}
}
document.addEventListener('click',e=>{if(e.target.closest('#navPlan,#goPlan,.phaseBtn,.doneBtn'))setTimeout(render,280)});
document.addEventListener('DOMContentLoaded',()=>setTimeout(render,1400),{once:true});
setTimeout(render,2200);
const css=document.createElement('style');css.textContent='.spm-wellness-tip{--well:#78dfc5;--wellText:#052018;position:relative;overflow:hidden;margin-top:12px;padding:15px 16px;border:1px solid color-mix(in srgb,var(--well) 28%,transparent);border-radius:18px;background:radial-gradient(circle at 92% 0,color-mix(in srgb,var(--well) 13%,transparent),transparent 38%),linear-gradient(145deg,rgba(11,31,38,.96),rgba(6,18,22,.96));box-shadow:0 14px 32px rgba(0,0,0,.18);transition:.22s ease}.spm-wellness-tip[data-category="movement"]{--well:#67cfe4;--wellText:#06202a}.spm-wellness-tip[data-category="sleep"]{--well:#b1a6ee;--wellText:#151327}.spm-wellness-tip:hover{transform:translateY(-1px);border-color:color-mix(in srgb,var(--well) 48%,transparent)}.spm-wellness-tip-top{display:flex;gap:11px;align-items:center}.spm-wellness-tip-icon{width:44px;height:44px;flex:0 0 auto;display:grid;place-items:center;border-radius:14px;background:color-mix(in srgb,var(--well) 12%,#0d2228);border:1px solid color-mix(in srgb,var(--well) 24%,transparent);font-size:22px}.spm-wellness-kicker{font-size:10px;font-weight:950;letter-spacing:.12em;color:var(--well)}.spm-wellness-tip h3{margin:4px 0 0}.spm-wellness-tip>p{margin:10px 0 0;color:var(--muted);line-height:1.5}.spm-wellness-actions{display:flex;gap:10px;justify-content:space-between;align-items:center;margin-top:12px}.spm-wellness-actions span{font-size:11px;color:#b8c9c6}.spm-wellness-buttons{display:flex;gap:8px;flex-wrap:wrap}.spm-wellness-actions .btn{white-space:nowrap;border-color:color-mix(in srgb,var(--well) 30%,transparent)!important;background:var(--well)!important;color:var(--wellText)!important}.spm-wellness-actions .btn.ghost{background:#102a32!important;color:#eaf4f3!important;border-color:#31515a!important}@media(max-width:650px){.spm-wellness-actions{align-items:stretch;flex-direction:column}.spm-wellness-actions .btn{width:100%}}@media(prefers-reduced-motion:reduce){.spm-wellness-tip{transition:none!important}.spm-wellness-tip:hover{transform:none}}';document.head.appendChild(css);
window.SPM_WELLNESS_DAILY_TIP_V1={tipFor,tipsFor,SCHEDULE,TIPS,ORDER,render};
})();
