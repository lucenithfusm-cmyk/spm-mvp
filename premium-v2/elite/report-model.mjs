// Spanish SPM report projections. Only the server determines eligibility for the full report.
export const REPORT_VERSION = 'spm-elite-report-v7';
const MOTIVES = ['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing', 'optimization'];
const COMMON_SECTIONS = ['goal', 'lifestyle', 'health', 'pelvic_floor', 'safety'];
const AREAS = {
  erection: {
    title: 'Erección y firmeza',
    anchors: ['e_firm', 'e_maint', 'e_init', 'e_loss', 'e_position', 'e_solo_partner', 'e_morning'],
  },
  ejaculation: {
    title: 'Control eyaculatorio',
    anchors: ['ej_control', 'ej_sat', 'ej_awareness', 'ej_slow', 'ej_distress', 'ej_pattern'],
  },
  desire: {
    title: 'Deseo y excitación',
    anchors: ['d_desire', 'd_arousal', 'd_init', 'd_responsive'],
  },
  confidence: {
    title: 'Confianza y presencia',
    anchors: ['c_conf', 'c_fail', 'c_presence', 'c_monitor', 'c_avoid'],
  },
  wellbeing: {
    title: 'Bienestar y conexión',
    anchors: ['w_sat', 'w_comm', 'w_connect', 'w_test'],
  },
  lifestyle: {
    title: 'Hábitos y energía',
    anchors: ['l_sleep', 'l_stress', 'l_energy', 'l_activity'],
  },
  pelvic_floor: {
    title: 'Reconocimiento del piso pélvico',
    anchors: ['pf_awareness', 'pf_tension'],
  },
};
function valid(question, value) {
  if (question.type === 'boolean') return typeof value === 'boolean';
  if (question.type === 'text') return typeof value === 'string' && value.trim().length > 0 && value.length <= 2000;
  if (question.type === 'scale5' || question.type === 'scale5_reverse') return Number.isInteger(value) && value >= 1 && value <= 5;
  return question.type === 'single' && question.options?.some(option => option.value === value) === true;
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
    return [{question:q,value}];
  });
  const observedIds = new Set(observations.map(o => o.question.id));
  const missingQuestionIds = active.filter(q => !observedIds.has(q.id)).map(q => q.id);
  return { motives, observations, missingQuestionIds, ready: motives.length > 0 && missingQuestionIds.length === 0 };
}

// Interpret only the answers the patient chose to share. The ordinal groupings
// below select language, not a grade of severity or a medical diagnosis.
function interpret(a) {
  const low = k => [1,2].includes(a[k]), high = k => [4,5].includes(a[k]);
  const rows = {};
  function add(key, focus, observation, firstStep, method, track) {
    rows[key]={key,title:AREAS[key].title,focus,observation,firstStep,method,track};
  }
  const firm = (...args) => add('erection',...args);
  if (high('e_init') && low('e_maint')) {
    firm('Sostener la firmeza',high('e_position') ?
      'Sueles lograr la erección, pero al cambiar de posición o de estímulo tiendes a perder firmeza.' :
      high('e_loss') ? 'La erección suele aparecer, aunque la firmeza tiende a disminuir antes de la penetración o poco después.' :
      'La erección suele aparecer al empezar. La dificultad está en mantener la firmeza durante el encuentro.',
      'Empezaremos por identificar qué te ayuda a mantener la excitación cuando cambia el ritmo.',
      'Compararás distintos estímulos y observarás qué te ayuda a sostener la excitación al pasar de uno a otro.',
      'Al retomar el contacto, ¿te resulta más fácil mantener o recuperar la firmeza?');
  } else if (low('e_init') && low('e_maint')) {
    firm('Reconocer qué favorece la erección','Te cuesta tanto lograr la erección como mantenerla durante el encuentro.',
      'El primer paso será explorar con qué tipo de estímulo te resulta más fácil empezar.',
      'Primero observarás cómo se inicia la erección. Después compararás qué pasa cuando mantienes el estímulo y cuando lo cambias.',
      '¿En qué momento notas más facilidad, al empezar o al sostener la erección?');
  } else if (low('e_init')) {
    firm('Facilitar el inicio',high('e_maint')?'Lo que más te cuesta es lograr la erección. Una vez que aparece, sueles mantenerla durante el encuentro.':'Al comenzar el encuentro cuesta conseguir la erección. Ese primer momento merece atención propia.',
      'Exploraremos qué sensaciones y qué ritmo favorecen el inicio de tu respuesta.',
      'Las prácticas de exploración te ayudarán a distinguir entre el interés por el encuentro y el momento en que aparece la respuesta física.',
      '¿Te resulta más fácil reconocer qué tipo de contacto favorece la erección?');
  } else if (low('e_maint') || high('e_position') || high('e_loss')) {
    firm('Identificar cuándo cambia la firmeza',high('e_position')?'Los cambios de postura o estímulo destacan como momentos en los que la firmeza fluctúa.':high('e_loss')?'El momento de la penetración destaca como una transición en la que la firmeza tiende a disminuir.':'La firmeza tiende a variar durante el encuentro. Nos interesa ubicar en qué momento ocurre.',
      'Observaremos qué cambia justo antes de perder firmeza y qué te ayuda a retomar el contacto.',
      'Compararás la respuesta a un estímulo continuo con la que aparece al cambiar el ritmo, prestando atención a las sensaciones agradables.',
      '¿Qué te ayuda a recuperar la excitación después de un cambio?');
  } else if (low('e_firm')) {
    firm('Explorar la calidad de la erección', high('e_init') && high('e_maint')?'Aunque la erección suele aparecer y mantenerse, su firmeza queda por debajo de lo que esperas.':'La firmeza que consigues está por debajo de lo que esperas.',
      'Vamos a distinguir la sensación de firmeza de la satisfacción con el encuentro.',
      'Compararás cómo cambia tu respuesta según el estímulo y qué grado de firmeza resulta cómodo para la actividad que deseas.',
      '¿La firmeza te permite disfrutar de la actividad que buscas?');
  } else {
    firm('Reconocer tu respuesta', high('e_init') && high('e_maint')?'Conseguir y mantener la erección suelen ser puntos fuertes. Vale la pena identificar qué condiciones te funcionan.':'La firmeza puede variar según el momento del encuentro. La evaluación no señala una dificultad predominante para iniciar o mantener la erección.',
      'Exploraremos qué condiciones favorecen una respuesta cómoda y satisfactoria.',
      'Compararás distintos momentos y estímulos para encontrar un ritmo que puedas repetir con comodidad.',
      '¿Qué condiciones favorecen una respuesta satisfactoria para ti?');
  }
  const control = (...args) => add('ejaculation',...args);
  if (high('ej_awareness') && (low('ej_slow')||low('ej_control'))) {
    control('Elegir cuándo cambiar el ritmo',low('ej_slow')?'Reconoces que la excitación va en aumento. Lo difícil es bajar el ritmo a tiempo.':'Reconoces el aumento de la excitación, aunque todavía te cuesta elegir cuándo eyacular.',
      'Usaremos esa señal como punto de partida para practicar una pausa a tiempo.',
      'Cuando reconozcas la señal, ensayarás una pausa breve y retomarás a un ritmo que puedas regular.',
      '¿Hay más margen entre notar la señal y decidir cómo continuar?');
  } else if(low('ej_awareness') && (low('ej_control')||low('ej_slow'))) {
    control('Anticipar el aumento de la excitación','Cuando notas que la excitación está en su punto más alto, queda poco margen para regularla. El trabajo empieza antes de ese momento.',
      'Aprenderás a reconocer las primeras señales de que la excitación está subiendo.',
      'Con la escala de excitación y las pausas guiadas vas a identificar un nivel en el que aún puedes elegir entre bajar el ritmo y continuar.',
      '¿Identificas antes la señal que te permite hacer una pausa?');
  } else if (low('ej_control')||low('ej_slow')||low('ej_awareness')) {
    control('Regular la excitación',low('ej_control')?'Cuesta sentir que puedes elegir cuándo eyacular. Para orientar el trabajo conviene distinguir cuándo sube la excitación y qué margen queda para regularla.':'Conviene explorar en qué momento te resulta más fácil hacer una pausa.',
      'Empezaremos por encontrar un momento cómodo para bajar el ritmo y retomar.',
      'En las prácticas de control observarás cómo varía la excitación al alternar estímulos, pausas y cambios de ritmo.',
      '¿Puedes decidir con más calma cuándo pausar y cuándo retomar?');
  } else if (high('ej_distress')||low('ej_sat')) {
    control('Disfrutar con menos presión',high('ej_control')?'La sensación de control está presente, aunque el tiempo eyaculatorio sigue siendo motivo de insatisfacción o preocupación.':'El malestar en torno al tiempo eyaculatorio merece atención además de la capacidad de regular la excitación.',
      'Exploraremos qué hace que el encuentro sea satisfactorio para ti, más allá del tiempo.',
      'Combinarás ejercicios de regulación del ritmo con momentos de atención a las sensaciones y al disfrute.',
      '¿Puedes disfrutar del encuentro sin estar pendiente del tiempo?');
  } else control('Afianzar el control',high('ej_control')?'Sentir que puedes elegir cuándo eyacular es un recurso para disfrutar con mayor libertad.':'El control eyaculatorio no muestra una dificultad dominante. Hay espacio para explorar tu propio ritmo.',
      'Exploraremos qué ritmo te resulta más cómodo y satisfactorio.',
      'Practicarás cambios de ritmo y pausas para reconocer cómo responde tu cuerpo en cada momento.',
      '¿Qué ritmo prefieres y en qué momento te sirve cambiarlo?');

  const desire=(...args)=>add('desire',...args);
  if(low('d_init')&&high('d_responsive')){
    desire('Cuando el deseo aparece durante el encuentro',low('d_arousal')?
      'Pocas veces sientes ganas de iniciar un encuentro sexual. Cuando el contacto te resulta placentero, el deseo suele aumentar, aunque todavía te cuesta excitarte.':
      'Pocas veces sientes ganas de iniciar un encuentro sexual. Una vez que el contacto te resulta placentero, tu deseo suele aumentar.',
      'Identificaremos en qué momento el contacto empieza a despertar tu deseo.',
      'En las prácticas de deseo y focalización sensorial explorarás qué tipo de contacto empieza a resultarte excitante. Podrás variar el ritmo y la intensidad, y decidir si quieres continuar.',
      '¿Te resulta más fácil reconocer cuándo aparece el deseo y qué te ayuda a mantener la excitación?');
  }else if(high('d_init')&&low('d_arousal')){
    desire('Del deseo a la excitación','Sueles sentir ganas de tener relaciones sexuales. La dificultad aparece después, cuando esperas excitarte y la respuesta tarda en llegar.',
      'Exploraremos en qué momento la estimulación empieza a resultarte placentera.',
      'Compararás qué ocurre con tu excitación al cambiar el tipo de caricia, la presión o el ritmo. Así podrás identificar qué te ayuda a pasar del interés sexual al placer físico.',
      '¿Reconoces con más facilidad qué estímulos despiertan tu excitación y cuáles la interrumpen?');
  }else if(low('d_init')||low('d_arousal')||low('d_desire')){
    desire('Qué despierta tu deseo sexual',low('d_init')&&low('d_responsive')?
      'Sientes poco deseo sexual al inicio y suele mantenerse bajo incluso cuando el contacto te resulta agradable.':
      low('d_init')&&high('d_arousal')?'Pocas veces sientes el impulso de iniciar un encuentro sexual. En cambio, una vez que empieza, sueles excitarte con facilidad.':
      low('d_init')&&low('d_arousal')?'Sientes poco interés en iniciar un encuentro sexual y también te cuesta excitarte durante el contacto.':
      low('d_arousal')?'Te cuesta sentir excitación sexual durante el encuentro. Conviene distinguir ese momento de las ganas que puedes tener antes de empezar.':
      low('d_init')?'Pocas veces sientes ganas de iniciar un encuentro sexual. Para entender este cambio, importa saber cómo te sientes una vez que empieza el contacto.':
      'El nivel de deseo sexual que sientes te resulta poco satisfactorio.',
      'Identificaremos en qué circunstancias aparece el interés sexual y qué lo sostiene.',
      'En las prácticas de deseo registrarás cuándo surge el interés sexual y qué lo favorece. Con la exploración sensorial reconocerás qué estímulos te resultan placenteros y cuándo prefieres detenerte.',
      '¿En qué momentos vuelves a sentir curiosidad, deseo o placer sexual?');
  }else{
    desire('Cuidar el deseo sexual',high('d_desire')&&high('d_arousal')?'Te sientes satisfecho con tu deseo sexual y sueles excitarte con facilidad.':'Tus respuestas permiten explorar en qué circunstancias disfrutas más de tu sexualidad.',
      'Reconoceremos qué te hace desear un encuentro y qué disfrutas durante el contacto.',
      'En las prácticas de deseo explorarás cómo cambia tu interés sexual con el momento, el tipo de estímulo y el ritmo del encuentro.',
      '¿Reconoces qué despierta tu deseo sexual y te ayuda a sostenerlo?');
  }
  const confidence=(...args)=>add('confidence',...args);
  if (high('c_monitor')||high('c_fail')||high('c_avoid')||low('c_presence')||low('c_conf')) {
    const vigilance=high('c_monitor')||high('c_fail');
    confidence(vigilance?'Volver a las sensaciones':high('c_avoid')?'Retomar la intimidad a tu ritmo':'Construir confianza',
      high('c_conf') && high('c_monitor') ? 'Sueles sentirte seguro al empezar. La presión aparece más adelante, cuando empiezas a preguntarte cómo lo estás haciendo.' :
      high('c_monitor') && low('c_presence') ? 'Durante el encuentro, estás tan pendiente de cómo respondes que te cuesta concentrarte en lo que disfrutas.' :
      high('c_avoid') ? 'La preocupación por el desempeño ya influye en la decisión de acercarte o posponer la intimidad.' :
      high('c_fail') ? 'La preocupación por fallar interrumpe el disfrute durante la intimidad. Conviene reconocer cuándo empieza a ocupar tu atención.' :
      high('c_monitor')?'Durante el encuentro, parte de tu atención se va a comprobar cómo estás respondiendo.':low('c_conf')?'La inseguridad aparece antes de comenzar. Ese momento también forma parte de la experiencia íntima.':'Concentrarte en lo agradable durante el encuentro requiere un esfuerzo especial.',
      high('c_monitor')?'Empezaremos por reconocer cuándo pasas de sentir a evaluarte y cómo volver al contacto.':high('c_fail')?'Practicaremos cómo volver al contacto cuando aparezca la preocupación por fallar.':'Empezaremos con momentos breves de atención a lo que te resulta agradable, a tu ritmo.',
      'Usarás la respiración y la focalización sensorial para volver a una sensación concreta, como la temperatura o la presión del contacto.',
      high('c_avoid')?'¿Te resulta más fácil acercarte sin anticipar lo que podría salir mal?':'¿Te resulta más fácil volver al disfrute cuando aparece una preocupación?');
  } else confidence('Conservar la confianza',high('c_conf')&&high('c_presence')?'La seguridad al comenzar y la atención al placer pueden acompañarte durante las prácticas.':'La confianza no muestra una dificultad dominante. El trabajo puede centrarse en lo que ya te da tranquilidad.',
    'Identificaremos qué te ayuda a estar presente durante el encuentro.',
    'Practicarás cómo dirigir la atención a una sensación agradable y retomar el contacto a tu propio ritmo.',
    '¿Qué te ayuda a mantener la atención en lo que disfrutas?');
  const together=(...args)=>add('wellbeing',...args);
  if(low('w_connect')){
    together('La conexión sexual en pareja',low('w_sat')?
      'Durante el sexo te cuesta sentirte en sintonía con tu pareja. Al terminar el encuentro, sueles quedar menos satisfecho de lo que esperabas.':
      'Durante el encuentro sexual te cuesta sentirte en sintonía con tu pareja.',
      'Observaremos cómo cambia tu excitación cuando sientes que el deseo es mutuo.',
      'Con tu mapa personal de placer y las prácticas de focalización sensorial identificarás qué caricias, ritmos y respuestas de tu pareja aumentan tu excitación. Si baja la excitación y quieres continuar, podrás probar qué cambios te ayudan a recuperar el placer.',
      '¿Te resulta más fácil mantener el interés sexual y disfrutar de las sensaciones que compartes con tu pareja?');
  }else if(low('w_comm')){
    together('El ritmo que disfrutas',high('w_connect')?
      'Sueles sentirte conectado con tu pareja durante el sexo. Lo que te cuesta es hacerle saber qué tipo de estimulación disfrutas o cuándo prefieres cambiar el ritmo.':
      'Durante el encuentro sexual te cuesta indicar qué tipo de estimulación disfrutas o cuándo necesitas un cambio de ritmo.',
      'Reconoceremos qué estímulos aumentan tu excitación.',
      'En las prácticas de conexión sexual vas a identificar qué ritmo te resulta placentero. En pareja, podrás guiar una caricia o proponer una variación de intensidad y observar cómo cambia tu excitación.',
      '¿Te resulta más fácil encontrar un ritmo que disfrutes y sostener la excitación?');
  }else together('Placer y satisfacción sexual',high('w_test')?'A menudo sientes que durante el sexo tienes que demostrar cómo respondes. Esa presión puede restarle espacio al placer.':low('w_sat')?
      'Al terminar el encuentro sexual, te queda la sensación de haber disfrutado menos de lo que te gustaría.':
      'La satisfacción sexual también depende de lo que disfrutas desde el inicio del encuentro hasta el momento en que decides terminar.',
    'Exploraremos en qué momentos sientes más placer sexual.',
    'Con la focalización sensorial practicarás cómo dirigir tu atención a una sensación placentera y reconocer qué tipo de estimulación te ayuda a mantener la excitación.',
    '¿Te sientes más satisfecho con el placer que experimentas durante el encuentro sexual?');
  const life=(...args)=>add('lifestyle',...args);
  if(low('l_sleep')||low('l_energy')||high('l_stress')) life('Cuidar la energía',low('l_sleep')&&low('l_energy')?'Te cuesta descansar bien y a lo largo del día tienes menos energía de la que quisieras.':high('l_stress')&&low('l_energy')?'La tensión del día a día y una energía menor de la que quisieras coinciden en tu experiencia.':high('l_stress')?'El estrés se hace sentir en tu bienestar cotidiano. Conviene tenerlo en cuenta al elegir cuándo practicar.':low('l_sleep')?'Hay pocos momentos de descanso reparador. Vale la pena observar cómo te sientes al día siguiente.':'Tu energía durante el día está por debajo de lo que quisieras.',
    'Buscaremos un momento del día en que puedas practicar con más calma.',
    'Usarás los recursos de sueño y respiración para elegir una rutina breve. Observa cómo cambia tu disposición en días de mayor y menor descanso.',
    '¿Qué momento del día te deja más energía para disfrutar?');
  else life('Crear una rutina sostenible',low('l_activity')?'El movimiento tiene poco espacio en tu semana. Puede ser un punto concreto para organizar tu rutina.':'Tus hábitos ofrecen un punto de partida para elegir cuándo practicar y cómo mantener la constancia.',
    'Buscaremos un horario de práctica compatible con tu descanso y tus actividades.',
    'Con los recursos de bienestar elegirás un hábito de movimiento o descanso que puedas repetir durante la semana.',
    '¿Qué hábito te resultó más fácil incorporar?');
  if(high('pf_tension')||a.pf_awareness==='hard_to_relax') add('pelvic_floor','Reconocer la relajación',a.pf_awareness==='hard_to_relax'?'Soltar la musculatura después de activarla requiere especial atención.':'Conviene aclarar si al terminar la actividad hay tensión, dificultad para relajarte o dolor.',
    'Antes de trabajar la fuerza, conviene revisar cómo se relaja la zona.',
    'Da prioridad al reconocimiento y la relajación en Pelvic Floor Lab. Si hay dolor, consulta antes de continuar.',
    '¿Logras distinguir el momento en que se relaja la musculatura?');
  else if(['unsure','no_control'].includes(a.pf_awareness)) add('pelvic_floor','Conocer el piso pélvico','Antes de entrenar la fuerza, vale la pena distinguir una contracción suave del momento de soltarla.',
    'El primer paso es aprender a reconocer los músculos del piso pélvico.',
    'En Pelvic Floor Lab practicarás cómo reconocer la activación y la relajación de la zona sin contener la respiración.',
    '¿Notas la diferencia entre activar y relajar la musculatura?');
  return rows;
}
const signalLabels={
  s_cardiac:'Síntomas de alarma durante la actividad sexual o el esfuerzo',
  s_priapism:'Erección de cuatro horas o más, actual o reciente',
  s_neuro:'Cambio sexual súbito acompañado de síntomas neurológicos',
  s_testis:'Dolor testicular intenso de inicio súbito o aumento rápido del volumen escrotal',
  h_cv_event:'Antecedente de un evento cardiovascular importante',
  s_penile:'Cambio reciente, dolor o lesión en el pene',
  s_blood:'Sangre en la orina o el semen, o dolor genital persistente',
  s_sudden:'Cambio abrupto y persistente en la respuesta sexual'
};
function safetyProjection(context) {
  const a=Object.fromEntries(context.observations.map(o=>[o.question.id,o.value]));
  const flags=context.observations.filter(o=>o.value===true&&['review','urgent'].includes(o.question.safety));
  const urgent=flags.some(o=>o.question.safety==='urgent');
  const uncontrolled=a.h_has_condition===true&&a.h_control_status==='uncontrolled';
  const level=urgent?'urgent':flags.length?'review':'none';
  const notes=[];
  if(uncontrolled)notes.push('Revisa con tu médico cómo está tu condición de salud antes de iniciar las prácticas.');
  if(a.h_medchange==='yes')notes.push('El cambio coincidió con el inicio o ajuste de un medicamento. Coméntalo con quien lo formuló antes de modificar el tratamiento.');
  if(highly(a.pf_tension))notes.push('Si hay dolor pélvico o dificultad para relajar la zona, consulta antes de hacer ejercicios de fuerza.');
  return {level,notes,title:urgent?'Busca atención médica urgente':'Antes de subir la intensidad',
    text:urgent?'Acude a urgencias ahora. Deja el entrenamiento en pausa y no esperes a recibir otro informe.':
      flags.length?'Consulta con un profesional de salud sobre lo siguiente antes de avanzar a prácticas de mayor intensidad.':'',
    items:flags.sort((a,b)=>Number(b.question.safety==='urgent')-Number(a.question.safety==='urgent'))
      .map(o=>({key:o.question.id,title:signalLabels[o.question.id]||'Señal que requiere valoración',text:urgent&&o.question.safety==='review'?'Coméntalo también en la consulta.':''}))};
}
const highly = value => value===4 || value===5;
const lower = value => value===1 || value===2;

// Only name conditions the person reports explicitly and corroborates in
// the corresponding category. Never reproduce free text or infer a diagnosis.
function namedConditions(a){
  if(a.h_has_condition!==true||typeof a.h_condition_names!=='string')return {};
  let input=a.h_condition_names.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  if(/[?¿!¡<>]/.test(input)||/\b(?:familiar\w*|mama|papa|tio|tia|tios|primo|prima|madre|padre|herman\w*|abu[ea]l\w*|antecedente\w*|pareja|hij\w*|posible\w*|sospech\w*|riesgo|tal vez|probable\w*|quizas|descartad\w*|duda\w*|podria|cree\w*)\b/.test(input))return {};
  // Keep only affirmative, unambiguous list items. Negated or qualified
  // continuations such as "HTA, sin diabetes" cannot add a second condition.
  input=input.replace(/\b(?:diabetes(?: tipo [12])?|hipertension(?: arterial)?|hta|dm[12]?|dislipidemia|colesterol alto)\s+no\b(?!\s+(?:controlad|tratad))[^,;\n]*/g,'');
  input=input.split(/(?:[,;.\n]|\bpero\b)\s*(?=(?:si\s+)?(?:tengo|padezco|soy|presento|me diagnosticaron|sufro de)\s)/)
    .map(part=>part.replace(/^si\s+/,'').replace(/(?:\b(?:pero|y|e)\s+)?\b(?:no|sin|ni|niego|excepto|menos)\b[\s\S]*$/,'')).join(',');
  const words=input.split(/(?:[,;/+&\n]|\s+[ye]\s+)/).map(v=>v.trim().replace(/\s+/g,' ')
    .replace(/^(?:tengo|presento|soy|padezco(?: de)?|me diagnosticaron|diagnosticad[oa] con|sufro de)\s+/,'')
    .replace(/[.]+$/,'').replace(/\s+(?:bien )?(?:controlad[oa]s?|en tratamiento)$/,'')).filter(Boolean);
  const diabetes=words.find(s=>/^(?:diabetes(?: mellitus)?|diabetic[oa]|dm)(?:\s*(?:tipo\s*)?(?:1|2|i|ii))?$/.test(s));
  const ht=words.some(s=>/^(?:hipertension(?: arterial)?(?: sistemica)?|hipertens[oa]|hta|presion (?:arterial )?(?:alta|elevada)|tension (?:arterial )?(?:alta|elevada))$/.test(s));
  const cholesterol=words.some(s=>/^(?:hipercolesterolemia(?: familiar)?|colesterol(?: total| ldl)? (?:alto|elevado)|ldl (?:alto|elevado))$/.test(s));
  const dyslipid=words.some(s=>/^(?:dislipidemia|dislipidemic[oa]|dislipemia|hiperlipidemia|hiperlipemia|hiperlipoproteinemia)(?: mixta)?$/.test(s));
  const triglycerides=words.some(s=>/^(?:hipertrigliceridemia|trigliceridos (?:altos|elevados))$/.test(s));
  const metabolic=a.h_metabolic===true;
  const dm=diabetes&&metabolic?'diabetes'+(/(?:2|ii)$/.test(diabetes)?' tipo 2':/(?:1|i)$/.test(diabetes)?' tipo 1':''):'';
  const lipid=!metabolic?'':cholesterol&&triglycerides?'mixed':cholesterol?'cholesterol':dyslipid?'dyslipid':triglycerides?'triglycerides':'';
  return {dm,ht:ht&&a.h_cv===true,lipid};
}
const join=parts=>parts.length<2?parts.join(''):parts.slice(0,-1).join(', ')+' y '+parts.at(-1);

// Routine follow-up belongs only in the complete report. Keep safety separate.
// Do not presume medication use, name a drug or recommend changing treatment.
function ongoingCare(a){
  if(a.h_has_condition!==true||!(a.h_cv===true||a.h_metabolic===true))return '';
  const {dm,ht,lipid}=namedConditions(a);
  const markers=[dm&&'la glucosa',ht&&'la presión arterial',
    ({cholesterol:'el colesterol',dyslipid:'los lípidos en sangre',mixed:'los lípidos en sangre',triglycerides:'los triglicéridos'})[lipid]].filter(Boolean);
  const goal=markers.length
    ?'Controlar '+join(markers)+' también favorece tu salud sexual.'
    :'Mantener bajo control tu condición de base también favorece tu salud sexual.';
  const advice=a.h_meds===true
    ?'Continúa tomando tus medicamentos como te indicó tu médico y asiste a tus controles.'
    :'Asiste a tus controles médicos y, si te recetan medicamentos, tómalos según las indicaciones.';
  return goal+' '+advice;
}
function healthContext(a,{erectile,desire,full}){
  if(a.h_has_condition!==true)return '';
  const {dm,ht,lipid}=namedConditions(a);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const lipidName={cholesterol:'el colesterol alto',dyslipid:'la dislipidemia',mixed:'los niveles altos de colesterol y triglicéridos',triglycerides:'los triglicéridos altos'}[lipid];
  const names=[dm&&'la '+dm,ht&&'la hipertensión arterial',lipidName].filter(Boolean);
  const plural=names.length>1||lipid==='mixed'||lipid==='triglycerides';
  if(erectile&&names.length){
    const factors=cap(join(names));
    let text=factors+(plural?' pueden':' puede')+' influir en la circulación y, con ello, en la firmeza de la erección.';
    if(full){
      text='La erección depende en parte de que llegue suficiente sangre al pene. '+factors+(plural?' pueden':' puede')+' afectar los vasos sanguíneos que participan en esa respuesta.';
      if(dm)text+=' La '+dm+' también puede afectar los nervios que intervienen en la erección.';
      if(dm&&names.length===1)text='La '+dm+' puede afectar tanto la circulación como los nervios que intervienen en la erección. Esto podría influir en la firmeza que logras durante el encuentro.';
      if(lipid==='dyslipid'&&names.length===1)text='La dislipidemia es una alteración de los niveles de grasas en la sangre. Puede afectar la salud de los vasos sanguíneos y dificultar que llegue suficiente sangre al pene durante la excitación.';
      if(lipid==='cholesterol'&&names.length===1)text='Con el tiempo, el colesterol alto puede favorecer el estrechamiento de las arterias. Si llega menos sangre al pene durante la excitación, puede ser más difícil lograr o mantener una erección firme.';
    }
    return text;
  }
  if(erectile&&(a.h_cv||a.h_metabolic)){
    const label=a.h_cv&&a.h_metabolic?'cardiovasculares y metabólicos':a.h_cv?'cardiovasculares':'metabólicos';
    return 'Los antecedentes '+label+' que mencionas pueden influir en la circulación y en la calidad de la erección.';
  }
  if((erectile||desire)&&a.h_hormonal)return 'El antecedente hormonal que mencionas también puede influir en '+(desire?'el deseo sexual.':'la respuesta sexual.');
  if(full&&erectile&&a.h_urologic)return 'Conviene revisar en consulta si hay alguna relación entre tu antecedente urológico y los cambios en la firmeza.';
  return full&&!a.h_cv&&!a.h_metabolic&&['partial','unsure'].includes(a.h_control_status)?'Conviene que revises con tu médico cómo está la condición de salud que mencionas y si guarda relación con lo que has notado.':'';
}
// Every paragraph is built from complete phrases. No raw answer is displayed.
const sentences = (...parts) => parts.filter(p=>typeof p==='string'&&p.trim()).map(p=>p.trim()).join(' ');
const direct = {
  erection:['e_init','e_maint','e_firm','e_position','e_loss'],
  ejaculation:['ej_control','ej_awareness','ej_slow','ej_distress','ej_sat'],
  desire:['d_desire','d_arousal','d_init'],
  confidence:['c_conf','c_monitor','c_fail','c_presence','c_avoid'],
  wellbeing:['w_sat','w_comm','w_connect','w_test'],
  lifestyle:['l_sleep','l_energy','l_activity','l_stress']
};
const inverse = new Set(['e_loss','e_position','ej_distress','c_monitor','c_fail','c_avoid','w_test','l_stress']);
function priorities(ctx,answers,profile){
  const selected = new Set(ctx.motives.map(k=>k==='optimization'?'lifestyle':k));
  const evidence = k => direct[k].some(id=>inverse.has(id)?highly(answers[id]):lower(answers[id]));
  // Only the additional domain actually used by the optimization route can be
  // promoted. Unchosen domains and missing data do not become findings.
  const named=profile?.primary, scores=profile?.scores??{};
  const extra=ctx.motives.includes('optimization')&&['confidence','wellbeing','desire'].includes(named)&&!selected.has(named)&&evidence(named)?named:null;
  const available=Object.keys(direct).filter(k=>(selected.has(k)||k===extra)&&direct[k].some(id=>Object.hasOwn(answers,id)));
  available.sort((x,y)=>Number(y===named)-Number(x===named)||(scores[x]??100)-(scores[y]??100));
  const supported=available.filter(evidence);
  return {available, supported, focus:supported.length?supported:available.slice(0,1)};
}
// Only discuss partner comparisons as observations when e_solo_partner
// actually supports them. The assessment does not compare different partners.
function sexualContext(a,rank){
  const low=k=>lower(a[k]),high=k=>highly(a[k]);
  const connected=rank.supported.includes('wellbeing')&&low('w_connect');
  const emerging=low('d_init')&&high('d_responsive');
  const limited=low('d_init')&&low('d_responsive');
  const active=high('d_init')&&high('d_arousal');
  const connection={
    why:connected?
      'Puedes empezar con ganas y, a medida que avanza el encuentro, sentir que el contacto ya no te excita igual. En ese momento pueden disminuir tanto el placer como las ganas de continuar.':
      low('w_comm')?'Una caricia que te excita al principio puede dejar de hacerlo si cambia la intensidad. Reconocer ese momento te permite ajustar el ritmo antes de que disminuya el placer.':
      high('w_test')?'Cuando estás pendiente de cómo respondes, puedes pasar por alto los estímulos que te excitan. Recuperar la atención en esas sensaciones será parte del trabajo.':
      'La satisfacción sexual depende, entre otras cosas, de cuánto disfrutas la estimulación y de si puedes seguir el ritmo que te resulta placentero.',
    insight:connected?
      'La respuesta sexual puede variar de un encuentro a otro e incluso según la pareja. En algunos hombres, cuando disminuye la excitación, también se pierde firmeza o cuesta llegar al orgasmo. Lo importante es identificar en qué momento cambia lo que tú sientes.':
      'El momento de mayor placer puede ocurrir antes, durante o después de la penetración, o en encuentros sin ella. Identificarlo nos ayuda a orientar tus prácticas.'
  };
  const desire={
    why:emerging?'En tu caso, el deseo sexual parece responder al estímulo. Puedes disfrutar de un encuentro aunque las ganas surjan durante el juego previo y no antes.':
      limited?'Conviene identificar si el interés sexual cambia según la situación, si aparece a solas o en pareja y qué estímulos todavía te resultan excitantes.':
      active&&low('d_desire')?'Sueles querer iniciar el encuentro y te resulta fácil excitarte. Conviene precisar si lo que te gustaría cambiar es la frecuencia, la intensidad o la duración del deseo.':
      low('d_arousal')?'Desear un encuentro y sentir excitación sexual son respuestas distintas. Importa saber si el interés se mantiene mientras recibes estimulación o si empieza a disminuir.':
      low('d_init')?'La diferencia entre querer iniciar el encuentro y disfrutarlo una vez que ha empezado puede orientar el trabajo hacia lo que despierta tu interés sexual.':
      'La anticipación de un encuentro, las fantasías y el tipo de estimulación pueden influir en la intensidad del deseo y en cuánto dura.',
    insight:emerging?'Para entender cómo se activa tu deseo, vale la pena reconocer qué ocurre justo antes de que aparezca. Puede ser una caricia, un cambio de ritmo durante el juego previo o la forma en que tu pareja te busca.':
      limited?'Si el interés aparece en determinadas situaciones, nos orienta saber qué las hace diferentes. Si es escaso en todas y el cambio persiste, conviene explorarlo también en consulta.':
      'Una pregunta útil es si sientes el mismo interés sexual a solas y en pareja. Esa diferencia, cuando existe, ayuda a elegir qué explorar primero.'
  };
  return {connection,desire,connected};
}
// The landing gives one recognizable moment, at most one related finding,
// and a single concrete benefit. Never trim or excerpt the complete report.
function previewFor(a,rank,rows,safety){
  const [first,second]=rank.focus;
  const low=k=>lower(a[k]),high=k=>highly(a[k]);
  const pair=(x,y)=>first===x&&second===y||first===y&&second===x;
  const early=low('e_init'),position=high('e_position');
  const loss=low('e_maint')||position||high('e_loss');
  const control=low('ej_control'),slow=low('ej_slow'),aware=high('ej_awareness');
  const emerging=low('d_init')&&high('d_responsive');
  const connected=low('w_connect');
  const worry=high('c_monitor')||high('c_fail');
  const lead=rows[first].observation;
  const finding={
    erection:early&&low('e_maint')?'Te cuesta tanto lograr la erección como mantenerla durante el encuentro.':
      early&&!high('e_maint')?'Al empezar el encuentro, te cuesta lograr la erección.':
      position&&!(high('e_init')&&low('e_maint'))?'La erección suele perder firmeza cuando cambias de posición o de estímulo.':
      loss&&!high('e_loss')&&!position?'La erección pierde firmeza durante el encuentro.':lead,
    ejaculation:control&&a.ej_pattern==='acquired'?
      (aware&&slow?'Antes sentías más control al eyacular. Hoy notas que la excitación aumenta, pero te cuesta bajar el ritmo a tiempo.':'Ahora te cuesta más que antes decidir cuándo eyacular.'):
      low('ej_awareness')&&(control||slow)?'Cuando notas que la excitación ha subido, ya te queda poco margen para bajar el ritmo.':
      !aware&&control?'Te cuesta elegir en qué momento eyacular.':
      !aware&&slow?'Cuando la excitación sube rápido, te cuesta hacer una pausa o cambiar el ritmo.':
      low('ej_awareness')?'Te cuesta reconocer las primeras señales de que estás cerca de eyacular.':lead,
    desire:emerging?(low('d_arousal')?'El deseo crece con las caricias, aunque todavía te cuesta excitarte.':
      'Pocas veces tienes ganas de iniciar un encuentro sexual. El deseo suele aparecer cuando ya estás disfrutando del contacto.'):
      low('d_init')&&!low('d_responsive')&&!high('d_arousal')&&!low('d_arousal')?'Pocas veces sientes ganas de iniciar un encuentro sexual.':
      low('d_arousal')&&!low('d_init')&&!high('d_init')?'Durante el encuentro te cuesta sentir excitación sexual.':lead,
    confidence:high('c_fail')&&!high('c_monitor')&&!high('c_avoid')?'La pregunta «¿y si fallo?» te distrae justo cuando quieres disfrutar del encuentro.':lead,
    wellbeing:connected&&low('w_sat')?'Te cuesta sentirte en sintonía con tu pareja durante el sexo. Al terminar, sientes que disfrutaste menos de lo que esperabas.':lead,
    lifestyle:low('l_sleep')&&low('l_energy')?'Te cuesta descansar bien y durante el día tienes menos energía de la que quisieras.':
      high('l_stress')?'El estrés ocupa buena parte de tu día y puede dejar poco espacio para la intimidad.':
      low('l_sleep')?'Te cuesta descansar bien y eso puede influir en tus ganas de tener un encuentro sexual.':
      low('l_activity')?'En tu rutina queda poco tiempo para la actividad física.':lead
  };
  const benefit={
    erection:early&&loss?'Con prácticas guiadas explorarás qué estímulos te ayudan a lograr la erección y cómo ajustar el ritmo para mantenerla.':
      early?'Explorarás qué tipo de contacto favorece tu erección y cuánto tiempo necesitas para excitarte sin sentirte bajo presión.':
      position?'Practicarás cómo ajustar el ritmo y el contacto para mantener o recuperar la firmeza al cambiar de posición.':
      high('e_loss')?'Explorarás cómo mantener la excitación al pasar de las caricias a la penetración y cómo retomar el contacto si baja la firmeza.':
      loss?'Aprenderás a reconocer cuándo empieza a bajar la excitación y qué cambios de ritmo pueden ayudarte a recuperar la firmeza.':
      'Con prácticas guiadas explorarás qué estímulos y qué ritmo favorecen una erección satisfactoria para ti.',
    ejaculation:aware&&(slow||control)?'Usaremos la señal que ya reconoces para practicar cuándo hacer una pausa y cómo retomar el ritmo con más control.':
      control||slow||low('ej_awareness')?'Aprenderás a reconocer antes las señales de excitación y a hacer una pausa cuando aún puedes elegir cómo continuar.':
      'Practicarás cambios de ritmo para disfrutar del encuentro sin estar tan pendiente del tiempo que tardas en eyacular.',
    desire:emerging?'Con prácticas guiadas identificarás qué caricias despiertan tu deseo y qué ritmo te invita a seguir disfrutando.':
      high('d_init')&&low('d_arousal')?'Explorarás qué tipo de caricia, intensidad y ritmo te ayudan a pasar de las ganas a la excitación.':
      'Te guiaremos para que descubras en qué momentos aparece tu interés sexual y qué estímulos lo despiertan.',
    confidence:worry?'Con ejercicios de respiración y atención al contacto practicarás cómo volver al placer cuando te preocupa tu desempeño.':
      'Con ejercicios de atención a las sensaciones aprenderás a disfrutar de la intimidad a tu ritmo y con menos presión.',
    wellbeing:connected?'Explorarás qué caricias y ritmos te ayudan a sentir conexión con tu pareja y a mantener la excitación durante el encuentro.':
      low('w_comm')?'Practicarás cómo guiar las caricias de tu pareja para encontrar un ritmo y una intensidad que disfrutes.':
      'Crearás tu mapa de placer para reconocer qué estímulos disfrutas más y cómo mantener la excitación durante el sexo.',
    lifestyle:low('l_activity')&&!low('l_sleep')&&!high('l_stress')?'Te ayudaremos a integrar el movimiento y el descanso en tu rutina para cuidar tu bienestar sexual.':
      'Combinarás prácticas de respiración y descanso para llegar a la intimidad con más calma y reconocer cuándo tienes más energía.'
  };
  let primary=finding[first],related='',help=benefit[first];
  // Only use an additional observation from a supported area. Give a
  // reported vascular factor the last line when firmness is a priority.
  const health=healthContext(a,{
    erectile:rank.supported.includes('erection')&&[first,second].includes('erection'),
    desire:rank.supported.includes('desire')&&[first,second].includes('desire'),full:false
  });
  if(second){
    related={
      erection:early&&loss?'También te cuesta lograr y mantener la erección.':
        loss?'La erección también pierde firmeza durante el encuentro.':early?'También te cuesta lograr la erección al empezar.':'La firmeza tampoco es la que esperas.',
      ejaculation:control?'También te cuesta elegir cuándo eyacular.':slow?'Cuando sube la excitación, te cuesta bajar el ritmo.':
        low('ej_awareness')?'Te cuesta notar a tiempo que se acerca la eyaculación.':'El tiempo que tardas en eyacular también te preocupa.',
      desire:emerging?'Las ganas de tener sexo suelen aumentar una vez que empieza el contacto.':
        low('d_init')?'Pocas veces tienes ganas de iniciar un encuentro sexual.':low('d_arousal')?'También te cuesta excitarte durante el encuentro.':'Tu deseo sexual tampoco te resulta del todo satisfactorio.',
      confidence:worry?'Además, estar pendiente de cómo respondes puede distraerte de lo que disfrutas.':
        high('c_avoid')?'La preocupación por tu desempeño a veces te lleva a posponer la intimidad.':low('c_conf')?'La inseguridad aparece incluso antes del encuentro.':'También te cuesta concentrarte en lo que te da placer.',
      wellbeing:connected?'En la intimidad también te cuesta sentirte en sintonía con tu pareja.':low('w_comm')?'Te cuesta comunicar qué tipo de contacto disfrutas.':
        high('w_test')?'A menudo sientes que tienes que demostrar cómo respondes durante el sexo.':'El encuentro te deja menos satisfecho de lo que esperabas.',
      lifestyle:''
    }[second];
    if(pair('erection','ejaculation')&&(control||slow)){
      primary=early&&loss?'Te cuesta lograr y mantener la erección.':early?'Te cuesta lograr la erección al empezar.':
        position?'Al cambiar de posición o de estímulo, la erección suele perder firmeza.':loss?'La erección pierde firmeza durante el encuentro.':'La firmeza que logras es menor de la que esperas.';
      const timing=control&&a.ej_pattern==='acquired'?'También sientes menos control al eyacular que antes.':
        slow?'Cuando sube la excitación, te cuesta bajar el ritmo a tiempo.':'También te cuesta elegir cuándo eyacular.';
      primary=first==='erection'?sentences(primary,timing):sentences(timing.replace('También sientes','Sientes').replace('También te cuesta','Te cuesta'),primary);
      related='';
      help=loss?'Practicarás cuándo bajar el ritmo para tener más control al eyacular y cómo retomar el contacto para recuperar la firmeza.':
        'Explorarás qué favorece la erección al inicio y cuándo bajar el ritmo para tener más control al eyacular.';
    }else if(pair('wellbeing','erection')&&connected){
      primary=a.e_solo_partner==='better_solo'?'A solas, la erección suele ser más firme. En pareja te cuesta sentirte en sintonía durante el sexo.':
        sentences('Durante el sexo te cuesta sentirte en sintonía con tu pareja.',early?'También te cuesta lograr la erección.':loss?'La firmeza suele disminuir durante el encuentro.':'La firmeza es menor de lo que esperas.');
      related='';
      help='Compararás qué te excita a solas y en pareja para descubrir qué caricias y ritmos favorecen la firmeza durante el encuentro.';
    }else if(pair('wellbeing','desire')&&connected){
      help='Explorarás en pareja qué caricias despiertan tu deseo y qué ritmo te ayuda a sentir conexión y disfrutar del encuentro.';
    }else if(pair('erection','desire')){
      help='Explorarás qué despierta tu deseo y cómo adaptar la estimulación para favorecer la erección cuando empiezas a excitarte.';
    }else if(pair('ejaculation','desire')&&(control||slow)){
      help='Explorarás qué despierta tu deseo y practicarás cómo bajar el ritmo a tiempo cuando la excitación aumenta.';
    }else if(pair('erection','confidence')&&worry){
      help='Practicarás cómo volver a las sensaciones que favorecen la erección cuando te descubres pendiente de la firmeza.';
    }else if(pair('ejaculation','confidence')&&worry){
      help='Aprenderás a guiarte por las sensaciones para decidir cuándo bajar el ritmo sin estar pendiente del tiempo.';
    }else if(pair('desire','confidence')&&worry){
      help='Con ejercicios de atención al contacto explorarás qué despierta tu deseo sin exigirte una respuesta inmediata.';
    }
  }else if(first==='erection'&&rank.supported.length){
    if(a.e_solo_partner==='better_solo')related='A solas, la erección suele ser más firme que en pareja.';
    if(a.e_solo_partner==='better_partner')related='En pareja, la erección suele ser más firme que a solas.';
  }
  // Give a vascular note a clear link to the reported change in firmness,
  // even when another concern leads the reading.
  if(health&&second==='erection'&&related){
    primary=sentences(primary,related);
    related='';
  }
  if(pair('lifestyle','erection')){
    help='Identificarás en qué momentos tienes más energía para la intimidad y qué estímulos favorecen la firmeza de tu erección.';
  }
  const caution=safety.level==='review'||(a.h_has_condition===true&&a.h_control_status==='uncontrolled');
  if(caution)help='Tu informe completo te ayudará a preparar la consulta y a identificar qué prácticas conviene revisar con tu médico antes de empezar.';
  return {paragraphs:[primary,health||related].filter(Boolean),title:caution?'Tu siguiente paso':'Tu ruta de 28 días en Elite',benefit:help};
}

function fullReading(a,rank,rows){
  const {supported,focus}=rank;
  const [first,second]=focus;
  const low=k=>lower(a[k]),high=k=>highly(a[k]);
  const present=k=>supported.includes(k);
  const pair=(x,y)=>(first===x&&second===y)||(first===y&&second===x);
  const e=present('erection'),ej=present('ejaculation'),d=present('desire'),c=present('confidence');
  const early=low('e_init'),loss=low('e_maint')||high('e_position')||high('e_loss');
  const aware=high('ej_awareness'), regulation=low('ej_slow'), control=low('ej_control');
  const worry=c&&(high('c_fail')||high('c_monitor'));
  const emerging=d&&low('d_init')&&high('d_responsive');
  const activeDesire=d&&high('d_arousal')&&high('d_init');
  const stress=high('l_stress'), fatigue=low('l_energy'), tired=low('l_sleep');
  const needsRelax=a.pf_awareness==='hard_to_relax'||high('pf_tension');
  const health=healthContext(a,{erectile:e,desire:d,full:true});
  const {connection,desire,connected}=sexualContext(a,rank);
  const main=rows[first];
  let lead=main.observation;
  let why={
    erection:a.e_solo_partner==='better_solo'?'Cuando estás solo, la erección suele ser más firme. Eso nos da una pista para explorar qué cambia en pareja y qué tipo de contacto te ayuda a mantener la excitación.':
      a.e_solo_partner==='better_partner'?'La erección suele ser más firme en pareja. La cercanía y el tipo de contacto pueden darte pistas sobre lo que favorece tu excitación.':
      early&&!loss?'Puedes tener ganas de iniciar el encuentro y aun así necesitar un poco más de tiempo para excitarte. Esa diferencia puede generar presión justo al empezar.':
      loss?'Un cambio de ritmo puede interrumpir un estímulo que te estaba ayudando. Reconocer ese momento es el primer paso para entender qué necesitas al retomar el contacto.':
      low('e_firm')?'Hay una diferencia entre la firmeza que esperas y la que necesitas para disfrutar de la actividad que deseas. Vale la pena explorar esa diferencia.':'Reconocer qué te funciona en distintos momentos te dará una referencia para seguir disfrutando.',
    ejaculation:aware&&regulation?'Hay un momento entre notar esa primera señal y sentir que ya no puedes detenerte. Ese margen, por breve que sea, es nuestro punto de partida.':
      low('ej_awareness')?'Saber cuándo empieza a subir la excitación puede darte más margen para decidir cómo continuar.':
      high('ej_distress')||low('ej_sat')?'La duración es solo una parte de la experiencia. También importa si te sientes libre de elegir el ritmo que disfrutas.':'Cada persona tiene un ritmo diferente. Reconocer el tuyo permite ajustar el estímulo a lo que buscas en cada encuentro.',
    desire:desire.why,
    confidence:high('c_fail')?'Cuando surge la duda «¿y si fallo?», tu atención puede alejarse del contacto. Incluso un encuentro que empezó bien puede sentirse de pronto como una prueba.':
      high('c_monitor')?'Al comprobar una y otra vez cómo respondes, puede quedar menos espacio para disfrutar de lo que estás sintiendo.':
      low('c_conf')?'La expectativa que tienes antes de empezar puede influir en la tranquilidad con la que vives los primeros momentos de cercanía.':
      'La confianza también se construye al reconocer lo que disfrutas y poder decidir con calma cómo continuar.',
    wellbeing:connection.why,
    lifestyle:stress||fatigue||tired?'Cuando tienes menos energía, también puede cambiar tu disposición para la intimidad. Elegir bien el momento de practicar es parte de tu recorrido.':
      'Conviene elegir una práctica breve que puedas repetir tanto en los días tranquilos como en los más ocupados.'
  }[first];
  let plan=main.method,progress=main.track;
  let detail='';
  // Identify interactions only between the two leading supported domains.
  // A third or fourth area can add context but never replaces the main finding.
  if(connected&&pair('wellbeing','erection')){
    const comparison=a.e_solo_partner;
    if(first==='wellbeing')lead=rows.wellbeing.observation;
    const link=first==='wellbeing'?rows.erection.observation:'También te cuesta sentirte en sintonía con tu pareja durante el sexo.';
    const specific=comparison==='better_solo'?'A solas, la erección suele ser más firme. En pareja, si el contacto pierde intensidad para ti, puede disminuir la excitación y con ella la firmeza.':
      comparison==='better_partner'?'La erección suele ser más firme en pareja. Nos interesa saber qué aspectos del contacto favorecen esa respuesta, incluso cuando te cuesta sentir conexión.':
      comparison==='same'?'La firmeza es parecida a solas y en pareja. Por eso conviene explorar tanto la respuesta física como lo que sientes durante el contacto.':
      'La conexión sexual puede influir en la excitación y, a su vez, en la firmeza de la erección.';
    why=sentences(link,specific);
    plan='Con la focalización sensorial compararás qué estímulos te excitan a solas y en pareja. En las prácticas de erección observarás qué te ayuda a mantener o recuperar la firmeza cuando cambia el ritmo.';
    progress='¿Te resulta más fácil reconocer qué favorece tu erección y disfrutar del contacto en pareja?';
  }else if(connected&&pair('wellbeing','desire')){
    const bridge=emerging?'Cuando el contacto te resulta placentero, el deseo sexual suele aumentar. Vale la pena identificar qué cambia en los encuentros en los que sí sientes esa conexión.':
      low('d_init')&&low('d_responsive')?'El interés sexual es escaso tanto antes como durante el contacto. Nos interesa explorar si aparece en otros momentos o con otro tipo de estimulación.':
      low('d_arousal')?'También te cuesta excitarte. Importa distinguir si esa dificultad aparece desde el juego previo o cuando el contacto pierde intensidad para ti.':
      activeDesire?'Sueles tener ganas de iniciar y te excitas con facilidad. La satisfacción con tu deseo también depende de cómo vives ese encuentro.':'La intensidad del deseo sexual puede cambiar según el tipo de contacto y la respuesta que percibes en tu pareja.';
    why=first==='wellbeing'?bridge:sentences('Durante el sexo también te cuesta sentirte en sintonía con tu pareja.',
      emerging?'El ritmo y el tipo de caricia pueden marcar la diferencia entre disfrutar del contacto y empezar a desear que continúe.':'Comparar los momentos de mayor y menor conexión puede ayudarte a entender cuándo cambia tu interés sexual.');
    plan='Empezarás por reconocer en qué situaciones aparece el interés sexual. Durante el juego previo observarás qué caricias y qué ritmo despiertan tu excitación y cómo cambia cuando sientes que el deseo es mutuo.';
    progress='¿Identificas con mayor facilidad qué te invita a iniciar un encuentro sexual y qué te hace desear que continúe?';
  }else if(pair('erection','ejaculation')&&control){
    const firm=early&&low('e_maint')?'Te cuesta tanto lograr la erección como mantenerla durante el encuentro.':
      early&&high('e_maint')?'Cuesta conseguir la erección al inicio, aunque una vez que aparece suele mantenerse.':rows.erection.observation;
    const controlLine=a.ej_pattern==='acquired'?'Sientes menos control al eyacular que antes.':
      aware&&regulation?'También notas cómo aumenta la excitación, aunque te cuesta bajar el ritmo a tiempo.':'Te cuesta elegir en qué momento eyacular.';
    lead=first==='erection'?sentences(firm,controlLine):sentences(controlLine.replace('También notas','Notas'),firm);
    why=loss&&worry?'Las dos dificultades pueden estar relacionadas. Si te preocupa perder la firmeza, quizá aceleres el ritmo justo cuando más te ayudaría bajarlo.':
      loss?'Bajar el ritmo puede darte más control. La dificultad aparece si, al hacer esa pausa, también disminuye la firmeza.':
      'Aquí importa reconocer dos momentos distintos. El estímulo que te ayuda a conseguir la erección puede resultar demasiado intenso cuando la excitación ya es alta.';
    plan=sentences(aware?'Aprovecharemos la señal que ya reconoces para practicar pausas breves y cambios de ritmo.':'Aprenderás a identificar las primeras señales de que aumenta la excitación y a elegir cuándo bajar el ritmo.',
      loss?'Al retomar el contacto, explorarás qué estímulos te ayudan a mantener o recuperar la firmeza.':'También explorarás qué estímulo favorece la erección al principio y en qué momento te conviene cambiarlo.');
    progress='Una señal de avance será que puedas elegir cuándo hacer una pausa y retomar el encuentro con más tranquilidad.';
  }else if(pair('erection','desire')){
    why=first==='erection'?(emerging?'Aunque las ganas de iniciar sean escasas, tu deseo sexual suele aumentar durante el contacto. Importa distinguir cuándo empiezas a excitarte y en qué momento aparece la erección.':
      activeDesire?'Sueles tener ganas de iniciar el encuentro y te resulta fácil excitarte. Tu satisfacción con el deseo y la calidad de la erección merecen valorarse por separado.':
      low('d_arousal')?'También cuesta sentir excitación. Vale la pena explorar qué ocurre entre el momento en que nace el interés y el inicio de la erección.':
      'La satisfacción con tu deseo también importa. El interés por la intimidad y la erección pueden aparecer en momentos distintos.'):
      sentences(rows.erection.observation,'Tener ganas y sentir que el cuerpo responde como esperas no siempre sucede al mismo tiempo.');
    plan='Empezaremos por explorar qué tipo de contacto despierta tu interés. Después compararás qué pasa con la firmeza cuando mantienes el estímulo y cuando lo cambias.';
    progress='Observa si te resulta más fácil reconocer qué te excita y qué necesitas para mantener esa sensación.';
  }else if(pair('ejaculation','desire')&&control){
    why=first==='ejaculation'?(emerging?'También puedes necesitar tiempo para sentir deseo y, una vez que disfrutas del contacto, notar que la excitación sube muy rápido.':
      low('d_arousal')?'Aunque al principio pueda costarte excitarte, después puedes sentir que todo sucede demasiado rápido. Son dos momentos distintos de la misma experiencia.':
      'También hay una diferencia entre el deseo que sientes y el que te gustaría tener. Importa entender qué te invita a iniciar, además de lo que ocurre antes de eyacular.'):
      'Cuando aumenta la excitación, sientes que te queda poco margen para decidir cuándo eyacular. La rapidez con la que aumenta puede ser distinta del tiempo que necesitas para sentir deseo.';
    plan=sentences('Explorarás qué despierta tu interés sin exigirte una respuesta inmediata.',aware?'Cuando notes que la excitación sube, practicarás cómo ajustar el ritmo y retomar el contacto.':'Aprenderás a reconocer las primeras señales de excitación para elegir cuándo bajar el ritmo y cuándo continuar.');
    progress='Fíjate si puedes disfrutar de la cercanía y reconocer el momento de hacer una pausa antes de sentir que ya es tarde.';
  }else if(second){
    // Use an observation in its own right when a causal connection is unknown.
    const companion={
      erection:loss?'La firmeza también cambia durante el encuentro. Conviene observar qué ocurre justo antes de que disminuya.':
        early?'Al empezar, también cuesta conseguir la erección. Darle tiempo a la respuesta física será parte del trabajo.':'La firmeza tampoco resulta tan satisfactoria como quisieras. Conviene explorar qué sensaciones te ayudan a disfrutar.',
      ejaculation:control?'La sensación de tener poco control al eyacular añade otra dificultad. Es importante reconocer cuándo aún puedes elegir cómo continuar.':
        low('ej_awareness')||regulation?'También conviene identificar el momento en que la excitación empieza a subir y qué margen tienes para cambiar el ritmo.':'El tiempo que tardas en eyacular también influye en cómo valoras el encuentro.',
      desire:emerging?'El deseo sexual suele aumentar durante el juego previo, aunque pocas veces sientas ganas de iniciar el encuentro.':
        low('d_arousal')?'La excitación también puede tardar en aparecer. Conviene observar qué condiciones te permiten disfrutar sin apresurar la respuesta.':
        low('d_init')?'Pocas veces sientes ganas de iniciar un encuentro sexual. Conviene observar si el interés cambia durante el juego previo.':'También importa qué te gustaría cambiar en tu experiencia del deseo, incluso cuando la excitación aparece con facilidad.',
      confidence:worry?'Cuando pasas de sentir el contacto a preguntarte cómo lo estás haciendo, la preocupación puede interrumpir la excitación y el disfrute.':
        high('c_avoid')?'A veces la preocupación por el resultado te lleva a posponer la intimidad. Recuperar la libertad de elegir cuándo acercarte también cuenta.':
        low('c_conf')?'La inseguridad antes del encuentro puede hacer que empieces a evaluar tu respuesta incluso antes de que haya contacto.':'También cuesta mantener la atención en el placer. Volver a una sensación concreta puede ser un buen punto de partida.',
      wellbeing:connected?'Durante el sexo también te cuesta sentirte en sintonía con tu pareja. El tipo de estimulación y el ritmo que comparten pueden influir en tu excitación.':
        low('w_comm')?'También te cuesta indicar qué ritmo o intensidad prefieres. A veces la excitación disminuye si el estímulo deja de resultarte placentero.':
        high('w_test')?'Cuando el encuentro se vive como una prueba, es fácil perder de vista lo que resulta agradable.':'También importa la satisfacción que te deja el encuentro en su conjunto.',
      lifestyle:stress||fatigue||tired?'El descanso y la energía que tienes al llegar al encuentro pueden influir en tu disposición para disfrutarlo.':
        'Encontrar un momento para moverte y descansar dentro de tu semana también forma parte de tu objetivo.'
    };
    why=companion[second];
    if(first==='confidence'&&second==='erection'&&worry&&loss)why='Cuando estás pendiente de si la erección se mantendrá, puede costar más disfrutar del estímulo que la sostiene. Esa preocupación y los cambios en la firmeza pueden reforzarse entre sí.';
    if(first==='confidence'&&second==='ejaculation'&&control&&worry)why='La preocupación por cómo vas a responder puede competir con las sensaciones que te indican cuándo cambiar el ritmo antes de eyacular.';
    const link={
      erection:loss?'Al cambiar de estímulo, observarás qué te ayuda a conservar la firmeza.':early?'También explorarás qué contacto favorece el inicio de la erección.':'Explorarás qué ritmo favorece una firmeza satisfactoria para ti.',
      ejaculation:aware?'Usarás la señal que ya reconoces para elegir cuándo cambiar el ritmo.':'Practicarás cómo reconocer el aumento de la excitación antes de hacer una pausa.',
      desire:'Explorarás también qué estímulos despiertan tu deseo sexual y cómo evoluciona durante el contacto.',
      confidence:'Si te distraes evaluando el resultado, practicarás cómo volver a la sensación del contacto.',
      wellbeing:connected?'Con la focalización sensorial reconocerás qué caricias favorecen la excitación y el placer en pareja.':low('w_comm')?'Practicarás cómo guiar el ritmo de las caricias para sostener la excitación.':'Al terminar, identificarás qué momentos de la actividad sexual te resultaron más placenteros.',
      lifestyle:'Elegirás un momento del día en que tengas la energía para practicar con calma.'
    };
    plan=sentences(plan,link[second]);
  }
  // A compact connection to one of the remaining issues avoids a list of diagnoses.
  const other=focus.slice(2);
  const outside=key=>other.includes(key);
  if(outside('desire')&&outside('confidence')&&worry){
    detail=emerging?'Tu deseo sexual suele crecer durante el juego previo. Estar pendiente del resultado desde el principio puede hacer que te apresures antes de sentirte a gusto.':
      low('d_arousal')?'La presión por responder también puede dificultar que te excites, incluso si sientes deseo.':'La preocupación por el resultado también puede influir en las ganas de buscar intimidad.';
  }else if(outside('erection')&&outside('ejaculation')&&control){
    detail=loss?'Al bajar el ritmo para retrasar la eyaculación, tal vez te preocupe perder la firmeza. Por eso conviene trabajar ambas dificultades juntas.':'Además del inicio del encuentro, nos interesa qué te ayuda a conseguir una erección satisfactoria y a regular el momento de eyacular.';
  }else if(outside('confidence')&&outside('erection')){
    detail=worry&&loss?'La preocupación por perder la firmeza puede hacer que te apresures. Observaremos qué ocurre al bajar el ritmo y retomar el contacto.':'También exploraremos qué te da confianza y qué tipo de contacto favorece la erección.';
  }else if(outside('confidence')&&outside('ejaculation')){
    detail='Trabajaremos la confianza junto con el control eyaculatorio para que puedas ajustar el ritmo sin estar pendiente del resultado.';
  }else if(outside('desire')&&outside('ejaculation')){
    detail='El deseo y el control eyaculatorio también orientan tu ruta. Importa tanto lo que te invita a iniciar como el momento en que te conviene cambiar el ritmo.';
  }else if(outside('desire')&&outside('erection')){
    detail='Para trabajar juntos el deseo y la firmeza, distinguiremos lo que te invita a iniciar de lo que facilita la respuesta física.';
  }else if(outside('desire')){
    detail=emerging?'Tu deseo sexual suele aumentar con el contacto, aunque tengas pocas ganas al principio.':'También exploraremos qué despierta tu deseo y en qué momentos cambia.';
  }else if(outside('confidence'))detail=worry?'Cuando empiezas a preguntarte cómo vas a responder, puede ser más difícil percibir lo que te resulta agradable.':'La confianza al empezar también formará parte de tu recorrido.';
  else if(outside('erection'))detail='También exploraremos cómo cambia la firmeza según el tipo de estímulo.';
  else if(outside('ejaculation'))detail='Las prácticas de ritmo te ayudarán a explorar cuánto control sientes al eyacular.';
  else if(outside('wellbeing'))detail=connected?'La conexión sexual en pareja también merece atención. Observaremos si la excitación cambia cuando el ritmo o las caricias dejan de resultarte placenteros.':low('w_comm')?'También explorarás cómo guiar el ritmo de la estimulación para sostener el placer sexual.':'La satisfacción sexual será otra referencia para valorar tu progreso.';
  if(!second&&first==='desire'&&(stress||fatigue||tired)){
    const condition=stress&&fatigue?'El estrés y el cansancio pueden':stress?'El estrés puede':tired?'Dormir poco puede':'El cansancio puede';
    why=emerging?condition+' influir en la iniciativa sexual. En tu caso, prestar atención a lo que te excita durante el juego previo puede decirnos más sobre tu deseo que contar las veces que buscas tener relaciones.':
      sentences(why,condition+' influir también en tu interés sexual.');
  }
  if(!second&&first==='ejaculation'&&a.ej_pattern==='acquired'&&control)lead=sentences('Antes sentías más control al eyacular.',lead);
  if(!second&&first==='erection'&&early&&high('e_maint')&&!loss){
    plan='Explorarás cuánto tiempo necesitas para excitarte y qué tipo de contacto favorece la erección al inicio.';
    progress='Una señal de avance será que puedas disfrutar de los primeros momentos sin estar pendiente de si la erección ya apareció.';
  }
  // The full report deepens the interpretation. Keep optional context short
  // and never expose a diagnostic score, raw free text or the remaining agenda.
  const context=[];
  if(detail)context.push(detail);
  if(needsRelax)context.push(a.pf_awareness==='hard_to_relax'?
    'También conviene reconocer cuándo el piso pélvico se relaja por completo antes de trabajar la fuerza.':
    'Primero conviene aclarar si hay tensión, dolor o dificultad para relajar el piso pélvico.');
  if(!focus.includes('lifestyle')&&first!=='desire'&&(tired||stress||fatigue))context.push(
    stress?'El estrés cotidiano también merece atención. Para practicar, busca un momento en que puedas concentrarte sin prisa.':
    'El descanso y la energía que tienes durante el día también cuentan al elegir cuándo practicar.');
  if(e&&a.e_solo_partner==='better_solo'&&!/(cuando estás solo|a solas)/i.test(why))context.push('A solas, la erección suele ser más firme. Esa diferencia nos invita a explorar qué cambia en pareja, desde el ritmo del contacto hasta las expectativas que puedas tener.');
  if(e&&a.e_solo_partner==='better_partner'&&!/más firme en pareja/i.test(why))context.push('La erección suele ser más firme en pareja. Lo que disfrutas al compartir el contacto puede ayudarte a identificar qué estímulos funcionan mejor para ti.');
  if(c&&high('c_avoid')&&!lead.includes('posponer')&&!why.includes('posponer'))context.push('Si anticipas un encuentro difícil, es comprensible que a veces prefieras posponerlo. Poder elegir cuándo acercarte con tranquilidad será parte del trabajo.');
  if(ej&&a.ej_pattern==='acquired'&&control&&second&&!lead.includes('antes'))context.push('Como antes sentías mayor control, vale la pena revisar qué cambió desde entonces.');
  const insight={
    erection:loss?'La clave será distinguir entre una variación breve de la firmeza y una pérdida que te impide continuar como quisieras.':
      early?'Una pista útil es lo que sucede justo antes de que aparezca la erección. Puede influir tanto el tipo de estímulo como el tiempo que le das a tu cuerpo para responder.':
      'La referencia será la firmeza que te permite disfrutar de la actividad que deseas y cómo te sientes durante el encuentro.',
    ejaculation:control?'El progreso se puede notar al elegir el momento de una pausa, incluso antes de percibir un cambio en la duración del encuentro.':
      'Una forma de entender tu control es observar qué pasa cuando decides cambiar de ritmo y volver al contacto.',
    desire:desire.insight,
    confidence:worry?'Una preocupación puede aparecer incluso en un buen encuentro. Lo que importa es cuánto tarda tu atención en volver a una sensación agradable.':
      'Vale la pena reconocer qué te da seguridad al empezar y qué te ayuda a estar presente una vez que hay contacto.',
    wellbeing:connection.insight,
    lifestyle:'La constancia se aprecia en lo que consigues mantener durante una semana habitual, incluso cuando cambia tu horario.'
  };
  if(first==='erection'&&early&&!high('e_maint')&&!loss)insight.erection='Nos interesa reconocer qué sientes al iniciar el contacto y qué cambia cuando aumenta la excitación.';
  // Only mention a difficulty when it is supported by the responses.
  // A combined plan must still address the other areas in the same encounter.
  const joint=e&&ej&&control&&d&&c;
  if(joint&&['erection','ejaculation','desire','confidence'].includes(first)){
    const firmControl=loss?'Practicarás cómo bajar el ritmo antes de eyacular y retomar el contacto con un estímulo que te ayude a mantener la firmeza.':
      'Explorarás qué contacto favorece la erección y cuándo bajar el ritmo para tener más control antes de eyacular.';
    const interest=worry?'Al comenzar, explorarás qué despierta tu deseo y cómo volver a las sensaciones agradables si te descubres evaluando tu desempeño.':
      'También explorarás qué te da confianza y qué tipo de contacto despierta tu deseo.';
    const pressure='Si te descubres evaluando cómo lo estás haciendo, volverás a centrarte en una sensación agradable, como la temperatura de la piel.';
    if(pair('erection','ejaculation'))plan=sentences(interest,plan);
    else if(pair('desire','confidence'))plan=sentences(plan,firmControl);
    else if(first==='confidence')plan=sentences(pressure,'Así podrás reconocer qué despierta tu deseo.',firmControl);
    else plan=sentences(interest,firmControl);
  }else if(outside('confidence')&&worry&&pair('erection','ejaculation')&&control){
    plan=sentences(plan,'También practicarás cómo volver al placer cuando te preocupe perder la erección o eyacular antes de lo que quieres.');
  }else if(outside('confidence')&&worry&&pair('ejaculation','desire')&&control){
    plan=sentences(plan,'Si aparece la preocupación por el resultado, usarás la respiración para volver a lo que sientes.');
  }
  const mainConnection=connected&&(first==='wellbeing'||second==='wellbeing');
  if(mainConnection&&pair('wellbeing','erection')){
    const u=a.e_solo_partner==='better_solo'?'También puede ocurrir al revés. Una variación en la firmeza puede llevarte a comprobar si mantienes la erección y distraerte de las sensaciones que te excitan. Identificar qué ocurre primero nos ayuda a elegir por dónde empezar.':
      'El deseo y la excitación pueden variar según la situación o la pareja. En tu caso, vale la pena observar si la excitación cambia antes de que se modifique la firmeza o si ocurre al revés.';
    insight[first]=a.e_solo_partner==='same'?'Nos interesa distinguir si la excitación cambia antes de que se modifique la firmeza o si la preocupación por la erección hace que te desconectes del placer.':u;
  }else if(mainConnection&&pair('wellbeing','desire')){
    insight[first]='El interés sexual puede variar entre encuentros e incluso según la pareja. Saber si hay deseo a solas y cómo cambia al compartir el contacto nos ayuda a elegir por dónde empezar.';
  }
  if(connected&&outside('wellbeing')){
    if(!/conexión sexual/.test(detail))detail=sentences(detail,'También te cuesta sentir conexión sexual en pareja. Vale la pena observar qué cambia en tu excitación cuando el ritmo de ambos coincide.');
    plan=sentences(plan,'En pareja, explorarás qué ritmo les permite disfrutar juntos.');
  }
  if(connected&&pair('wellbeing','desire')&&outside('erection')){
    detail=loss?'También notas cambios en la firmeza. Conviene observar si la excitación empieza a disminuir antes de perder la erección o si la preocupación por mantenerla interrumpe el placer.':
      'También exploraremos qué favorece la erección en los momentos en que sientes deseo y excitación.';
    plan=sentences(plan,'En las prácticas de erección compararás la firmeza que logras con distintos estímulos.');
  }
  if(connected&&pair('wellbeing','erection')&&outside('desire')){
    detail=emerging?'Tu deseo sexual suele crecer durante el juego previo. Darle tiempo a esa respuesta puede ayudarte a descubrir qué estimulación favorece la erección.':'También conviene explorar cómo cambia tu deseo antes y durante el contacto sexual en pareja.';
    plan=sentences('Empezaremos por reconocer qué despierta tu deseo sexual.',plan);
  }
  const paragraphs=[lead,why];
  const sharedDetail=detail&&!health&&((outside('confidence')&&outside('desire')&&worry)||(outside('erection')&&outside('ejaculation')&&control));
  if(sharedDetail){
    paragraphs.push(detail,context[1]||insight[first]);
  }else{
    let extra=context[0]||insight[first];
    if(detail&&needsRelax)extra=sentences(detail,context[1]);
    if(!connected&&health&&outside('confidence')&&worry&&pair('erection','ejaculation')&&loss&&!needsRelax)
      extra='A su vez, estar pendiente de cuánto vas a durar puede alejar tu atención de las sensaciones que ayudan a sostener la erección.';
    paragraphs.push(extra);
  }
  if(health)paragraphs.push(health);
  const unique=[...new Set(paragraphs.map(x=>sentences(x)).filter(Boolean))];
  return {paragraphs:unique,plan,progress};
}
function project(input,kind){
  const ctx=readAssessment(input);
  const a=Object.fromEntries(ctx.observations.map(o=>[o.question.id,o.value]));
  const safety=safetyProjection(ctx);
  const initial=kind==='initial', rows=interpret(a);
  const rank=priorities(ctx,a,input.profile);
  const summary=[];
  const nextStep={enabled:false,buttonLabel:'',title:'',text:''};
  const result={version:REPORT_VERSION,kind,placement:initial?'landing':'after-welcome',
    title:initial?'Tu informe inicial SPM':'Tu informe completo SPM',badge:initial?'Evaluación gratuita':'Tu punto de partida',
    status:ctx.ready?'ready':'incomplete',summary,safety,nextStep};
  if(safety.level==='urgent')return result;
  const care=initial?'':ongoingCare(a);
  if(!ctx.ready){
    const partial=rank.focus.find(k=>rank.supported.includes(k)||direct[k].every(id=>Object.hasOwn(a,id)));
    if(partial)summary.push({text:rows[partial].observation});
    if(care)summary.push({text:care});
    nextStep.title='Lectura parcial';
    nextStep.text=(partial?'Esta primera orientación se basa en las respuestas que compartiste.':'Aún falta información para interpretar tus respuestas.')+' Puedes revisarlas o conocer Elite sin compartir más información.';
    return result;
  }
  if(!rank.focus.length)return result;
  const reading=initial?previewFor(a,rank,rows,safety):fullReading(a,rank,rows);
  for(const text of reading.paragraphs)summary.push({text});
  if(care)summary.push({text:care});
  if(initial){
    nextStep.title=reading.title;
    nextStep.text=reading.benefit;
    nextStep.buttonLabel='Quiero mi programa';
  }else{
    result.plan=reading.plan;
    result.progress=reading.progress;
    result.checkpoints=[14,28];
    nextStep.buttonLabel='Comenzar mi recorrido';
    if(a.h_has_condition===true&&a.h_control_status==='uncontrolled'){
      result.plan='El primer paso es acordar con tu médico cuándo puedes empezar y qué prácticas son adecuadas para ti.';
      result.progress='Puedes revisar tu calendario como orientación y preparar las preguntas que quieras llevar a la consulta.';
      nextStep.buttonLabel='Revisar mi ruta';
    }else if(safety.level==='review'){
      nextStep.buttonLabel='Ver recursos de orientación';
      result.plan='Mientras revisas estos hallazgos con un profesional de salud, tu calendario se limita a los recursos de orientación disponibles para ti.';
      result.progress='En la consulta podrás aclarar qué actividades conviene retomar y en qué momento hacerlo.';
    }
  }
  nextStep.enabled=true;
  return result;
}
export function buildInitialReport(input) { return project(input,'initial'); }
// Private production callers must verify entitlement before computing the full projection.
export function buildCompleteReport(input) { return project(input,'complete'); }
