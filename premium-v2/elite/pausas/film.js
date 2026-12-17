(function(){
'use strict';
const node=typeof window==='undefined', root=node?global:window;
const mediaBase=node?null:new URL('.',document.currentScript.src);
const items=[{"n": 1, "title": "Conocerte es el primer avance", "audio": "Conocerte es el primer avance. Estás pasando de la preocupación a la comprensión. No necesitas demostrar nada ni buscar respuestas perfectas. Lo que nos cuentes ayudará a reconocer qué necesita atención y por dónde empezar. Dar este paso tiene sentido.", "file": "SPM_Insight_01_Deep.mp3", "duration": 16.056, "wave": [0.77, 0.71, 0.92, 0.85, 0.82, 0.64, 0.7, 0.73, 0.64, 0.41, 0.3, 0.0, 0.45, 0.8, 0.8, 0.73, 0.7, 0.7, 0.63, 0.62, 0.66, 0.6, 0.63, 0.6, 0.52, 0.52, 0.51, 0.52, 0.48, 0.0, 0.0, 0.0, 0.68, 0.72, 0.55, 0.57, 0.78, 0.58, 0.5, 0.7, 0.6, 0.66, 0.59, 0.5, 0.7, 0.66, 0.48, 0.59, 0.54, 0.48, 0.5, 0.56, 0.14, 0.42, 0.06, 0.0, 0.0, 0.0, 0.0, 0.62, 0.7, 0.65, 0.64, 0.75, 0.69, 0.72, 0.71, 0.79, 0.78, 0.59, 0.54, 0.71, 0.5, 0.73, 0.61, 0.56, 0.69, 0.63, 0.51, 0.53, 0.52, 0.42, 0.57, 0.56, 0.56, 0.53, 0.43, 0.51, 0.4, 0.0, 0.0, 0.0, 0.77, 0.83, 0.79, 0.82, 0.8, 0.55, 0.6, 0.58, 0.49, 0.46, 0.46, 0.35, 0.0]}, {"n": 2, "title": "Tu experiencia tiene contexto", "audio": "Tu experiencia tiene contexto. El deseo y la respuesta sexual cambian entre personas y situaciones. El cansancio, el momento y la forma de vivir la intimidad pueden marcar diferencias. Comprender tu realidad permite orientar una guía que tenga sentido para ti.", "file": "SPM_Insight_02_Deep.mp3", "duration": 16.368, "wave": [0.75, 0.45, 0.81, 0.8, 0.81, 0.75, 0.68, 0.6, 0.69, 0.21, 0.34, 0.03, 0.27, 0.68, 0.73, 0.9, 0.9, 0.66, 0.57, 0.69, 0.69, 0.62, 0.48, 0.69, 0.7, 0.68, 0.63, 0.6, 0.49, 0.5, 0.38, 0.57, 0.52, 0.4, 0.43, 0.47, 0.47, 0.44, 0.0, 0.0, 0.0, 0.43, 0.66, 0.74, 0.69, 0.49, 0.41, 0.57, 0.65, 0.68, 0.64, 0.61, 0.74, 0.62, 0.58, 0.57, 0.53, 0.51, 0.5, 0.61, 0.58, 0.69, 0.66, 0.6, 0.63, 0.63, 0.48, 0.49, 0.48, 0.32, 0.0, 0.0, 0.0, 0.0, 0.11, 0.63, 0.73, 0.86, 0.67, 0.75, 0.68, 0.7, 0.67, 0.62, 0.66, 0.64, 0.55, 0.66, 0.59, 0.52, 0.62, 0.5, 0.52, 0.52, 0.48, 0.45, 0.48, 0.44, 0.4, 0.32, 0.0, 0.0, 0.0, 0.0, 0.0]}, {"n": 3, "title": "Las áreas se conectan", "audio": "Las áreas se conectan. Firmeza, control, deseo y confianza forman parte de una misma experiencia. A veces, lo que ocurre en un área repercute en otra. Tus respuestas nos ayudan a reconocer esas conexiones y a organizar las prioridades de tu recorrido.", "file": "SPM_Insight_03_Deep.mp3", "duration": 15.696, "wave": [0.63, 0.82, 0.88, 0.7, 0.6, 0.61, 0.44, 0.46, 0.14, 0.0, 0.59, 0.68, 0.69, 0.54, 0.43, 0.51, 0.72, 0.75, 0.54, 0.12, 0.5, 0.7, 0.72, 0.55, 0.53, 0.51, 0.61, 0.59, 0.56, 0.62, 0.7, 0.58, 0.7, 0.57, 0.52, 0.53, 0.5, 0.49, 0.46, 0.47, 0.45, 0.35, 0.0, 0.0, 0.0, 0.0, 0.0, 0.92, 0.9, 0.63, 0.58, 0.6, 0.57, 0.7, 0.69, 0.61, 0.67, 0.63, 0.55, 0.54, 0.51, 0.59, 0.52, 0.49, 0.41, 0.04, 0.0, 0.61, 0.75, 0.75, 0.84, 0.82, 0.63, 0.68, 0.7, 0.66, 0.58, 0.55, 0.49, 0.73, 0.56, 0.51, 0.52, 0.3, 0.58, 0.56, 0.16, 0.65, 0.58, 0.52, 0.68, 0.65, 0.49, 0.59, 0.5, 0.67, 0.64, 0.49, 0.41, 0.47, 0.45, 0.47, 0.43, 0.3, 0.0]}, {"n": 4, "title": "También hay recursos en ti", "audio": "También hay recursos en ti. Esta evaluación no se centra únicamente en las dificultades. Reconocer los momentos en que respondes mejor, disfrutas o te sientes más seguro también aporta información valiosa. Tu recorrido puede apoyarse en esas fortalezas para trabajar lo que deseas mejorar.", "file": "SPM_Insight_04_Deep.mp3", "duration": 18.336, "wave": [0.7, 0.82, 0.82, 0.75, 0.68, 0.54, 0.55, 0.54, 0.44, 0.0, 0.0, 0.0, 0.42, 0.89, 0.87, 0.82, 0.73, 0.67, 0.66, 0.72, 0.7, 0.61, 0.64, 0.58, 0.51, 0.46, 0.43, 0.55, 0.52, 0.41, 0.0, 0.0, 0.0, 0.2, 0.69, 0.68, 0.85, 0.77, 0.62, 0.6, 0.53, 0.53, 0.47, 0.53, 0.51, 0.54, 0.63, 0.36, 0.45, 0.61, 0.62, 0.57, 0.45, 0.57, 0.58, 0.58, 0.6, 0.55, 0.59, 0.57, 0.51, 0.6, 0.62, 0.69, 0.59, 0.54, 0.46, 0.48, 0.5, 0.47, 0.44, 0.3, 0.0, 0.0, 0.0, 0.0, 0.45, 0.74, 0.73, 0.74, 0.8, 0.79, 0.78, 0.73, 0.73, 0.58, 0.61, 0.49, 0.57, 0.63, 0.61, 0.53, 0.5, 0.54, 0.56, 0.61, 0.68, 0.52, 0.48, 0.59, 0.53, 0.45, 0.42, 0.36, 0.0]}, {"n": 5, "title": "Tu ruta necesita un orden", "audio": "Tu ruta necesita un orden. No todas las personas necesitan empezar por lo mismo. Tus respuestas ayudan a distinguir qué requiere más atención y qué áreas pueden servir de apoyo. Ese es el sentido de la guía de SPM Elite: organizar prácticas con un propósito dentro de tu recorrido.", "file": "SPM_Insight_05_Deep.mp3", "duration": 17.808, "wave": [0.6, 0.79, 0.85, 0.51, 0.61, 0.75, 0.6, 0.65, 0.48, 0.19, 0.0, 0.0, 0.71, 0.91, 0.85, 0.71, 0.65, 0.61, 0.55, 0.47, 0.6, 0.57, 0.52, 0.64, 0.51, 0.49, 0.51, 0.41, 0.0, 0.0, 0.0, 0.1, 0.69, 0.69, 0.86, 0.76, 0.69, 0.66, 0.61, 0.5, 0.56, 0.61, 0.34, 0.71, 0.62, 0.69, 0.63, 0.64, 0.52, 0.49, 0.5, 0.45, 0.4, 0.72, 0.75, 0.63, 0.5, 0.57, 0.48, 0.46, 0.48, 0.52, 0.46, 0.2, 0.0, 0.0, 0.0, 0.88, 0.79, 0.7, 0.69, 0.69, 0.74, 0.66, 0.72, 0.66, 0.43, 0.57, 0.52, 0.47, 0.0, 0.0, 0.6, 0.63, 0.81, 0.77, 0.76, 0.65, 0.61, 0.59, 0.58, 0.67, 0.66, 0.42, 0.52, 0.54, 0.48, 0.37, 0.45, 0.44, 0.43, 0.19, 0.0, 0.0, 0.0]}, {"n": 6, "title": "Tu salud completa la lectura", "audio": "Tu salud completa la lectura. El descanso, los antecedentes de salud y los medicamentos ayudan a comprender tu contexto. Si aparecen preguntas adicionales, es porque esa información puede aportar a la orientación. Conocer estas piezas permite situar mejor tus prioridades y el trabajo que vas a realizar.", "file": "SPM_Insight_06_Deep.mp3", "duration": 19.08, "wave": [0.64, 0.84, 0.77, 0.67, 0.79, 0.66, 0.52, 0.48, 0.48, 0.0, 0.0, 0.0, 0.0, 0.69, 0.68, 0.82, 0.56, 0.48, 0.61, 0.65, 0.67, 0.64, 0.57, 0.61, 0.59, 0.36, 0.62, 0.64, 0.64, 0.66, 0.59, 0.6, 0.65, 0.6, 0.57, 0.62, 0.6, 0.47, 0.48, 0.59, 0.36, 0.29, 0.0, 0.0, 0.0, 0.61, 0.71, 0.78, 0.67, 0.72, 0.71, 0.65, 0.54, 0.61, 0.57, 0.12, 0.58, 0.72, 0.69, 0.73, 0.7, 0.57, 0.61, 0.69, 0.69, 0.57, 0.67, 0.56, 0.53, 0.46, 0.44, 0.45, 0.19, 0.0, 0.0, 0.0, 0.66, 0.68, 0.9, 0.82, 0.45, 0.78, 0.52, 0.62, 0.65, 0.7, 0.55, 0.75, 0.6, 0.71, 0.47, 0.58, 0.54, 0.7, 0.61, 0.29, 0.57, 0.72, 0.72, 0.55, 0.59, 0.5, 0.41, 0.39, 0.0]}, {"n": 7, "title": "Estamos uniendo las piezas", "audio": "Estamos uniendo las piezas. Una respuesta aislada no cuenta toda tu historia. Al relacionar lo que ocurre, cuándo aparece y cómo influye en tu intimidad, podemos comprender mejor tu patrón. Tu informe reunirá esa lectura en prioridades claras para que el siguiente paso tenga una dirección.", "file": "SPM_Insight_07_Deep.mp3", "duration": 18.24, "wave": [0.37, 0.77, 0.64, 0.63, 0.64, 0.47, 0.55, 0.44, 0.01, 0.0, 0.0, 0.0, 0.0, 0.71, 0.82, 0.6, 0.83, 0.73, 0.67, 0.79, 0.64, 0.38, 0.63, 0.68, 0.67, 0.63, 0.61, 0.46, 0.52, 0.35, 0.0, 0.0, 0.0, 0.55, 0.68, 0.75, 0.74, 0.7, 0.66, 0.6, 0.65, 0.6, 0.68, 0.75, 0.65, 0.62, 0.53, 0.62, 0.59, 0.56, 0.55, 0.48, 0.46, 0.48, 0.64, 0.42, 0.0, 0.72, 0.62, 0.54, 0.56, 0.61, 0.54, 0.61, 0.58, 0.46, 0.46, 0.44, 0.14, 0.0, 0.0, 0.0, 0.42, 0.7, 0.91, 0.77, 0.75, 0.72, 0.79, 0.72, 0.68, 0.6, 0.59, 0.56, 0.62, 0.65, 0.28, 0.69, 0.62, 0.1, 0.49, 0.5, 0.43, 0.6, 0.66, 0.72, 0.5, 0.59, 0.58, 0.54, 0.49, 0.44, 0.39, 0.35, 0.0]}, {"n": 8, "title": "Ahora puedes avanzar con dirección", "audio": "Ahora puedes avanzar con dirección. Completaste tu evaluación y vas a conocer tu informe inicial: una lectura de lo que necesita atención y de los recursos con los que cuentas. Desde allí podrás descubrir cómo SPM Elite convierte esas prioridades en un recorrido de entrenamiento de veintiocho días.", "file": "SPM_Insight_08_Deep.mp3", "duration": 19.056, "wave": [0.79, 0.9, 0.87, 0.81, 0.71, 0.74, 0.65, 0.54, 0.47, 0.46, 0.4, 0.0, 0.0, 0.0, 0.0, 0.0, 0.6, 0.7, 0.87, 0.74, 0.75, 0.7, 0.61, 0.61, 0.7, 0.6, 0.69, 0.71, 0.55, 0.68, 0.56, 0.45, 0.51, 0.38, 0.0, 0.0, 0.0, 0.6, 0.74, 0.78, 0.77, 0.72, 0.56, 0.51, 0.58, 0.7, 0.55, 0.51, 0.5, 0.39, 0.53, 0.53, 0.5, 0.56, 0.49, 0.37, 0.44, 0.41, 0.32, 0.16, 0.0, 0.0, 0.0, 0.0, 0.0, 0.61, 0.78, 0.7, 0.76, 0.78, 0.66, 0.56, 0.64, 0.24, 0.75, 0.7, 0.71, 0.71, 0.61, 0.53, 0.57, 0.74, 0.65, 0.6, 0.6, 0.62, 0.62, 0.52, 0.1, 0.6, 0.64, 0.65, 0.62, 0.63, 0.47, 0.52, 0.55, 0.5, 0.48, 0.46, 0.54, 0.47, 0.37, 0.0, 0.0]}];
const keys=['1','2','3','4','5','6','7','8','peaks','health'],pics={};
const K='#03151a',D='#031219',M='#53efda',A='#f3cd91',W='#fafffc',Q='#b8d6d3',TAU=6.283185307;
let c,t,n,prep;
function ready(){
 if(prep) return prep;
 let fonts;
 if(node){ const {GlobalFonts}=require('@napi-rs/canvas');for (const [file,name] of [['bold','MontB'],['reg','MontR']])GlobalFonts.registerFromPath(__dirname+'/'+file+'.ttf',name); fonts=Promise.resolve() }
 else fonts=Promise.all(['MontB','MontR'].map(f=>document.fonts.load('34px '+f)));
 return prep=Promise.all([fonts,...keys.map(async key=>{
   let src=(node?'photos/'+key+'.png':new URL('photos/'+key+'.webp',mediaBase).href);
   if(node)pics[key]=await require('@napi-rs/canvas').loadImage(__dirname+'/'+src);
   else{let x=new Image();x.src=src;try{await x.decode()}catch{if(!x.naturalWidth){x=new Image();x.src=src;await x.decode()}}pics[key]=x}
 })]);
}
const clamp=u=>Math.max(0,Math.min(1,u)),ease=u=>(u=clamp(u),u*u*(3-2*u)),at=(s,d=.65)=>ease((t-s)/d);
function layer(alpha,draw,dx=0,dy=0,scale=1){if(alpha<.001)return;c.save();c.globalAlpha*=clamp(alpha);c.translate(dx,dy);c.scale(scale,scale);draw();c.restore()}
function fill(color,x=0,y=0,w=720,h=1280){c.fillStyle=color;c.fillRect(x,y,w,h)}
function grad(x,y,xx,yy,stops){let g=c.createLinearGradient(x,y,xx,yy);stops.forEach(([p,v])=>g.addColorStop(p,v));return g}
function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()}
function glow(x,y,r,col,b=.5){layer(b,()=>{let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.25,col+'77');g.addColorStop(1,col+'00');fill(g,x-r,y-r,2*r,2*r)})}
function stroke(col,w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function line(p,col,w=2){if(!p.length)return;c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);stroke(col,w)}
function arc(x,y,r,col,w=2,q=1,start=-Math.PI/2){if(q<=0)return;c.beginPath();c.arc(x,y,r,start,start+TAU*Math.min(.9998,q));stroke(col,w)}
function box(x,y,w,h,r,col,border,width=1.5){c.beginPath();c.roundRect(x,y,w,h,r);if(col){c.fillStyle=col;c.fill()}if(border)stroke(border,width)}
function text(s,x,y,size,color=W,font='MontB',tracking=-.55,align='left',max=635){
 c.save();c.fillStyle=color;c.font=size+'px '+font;c.textAlign=align;c.textBaseline='alphabetic';c.letterSpacing=tracking+'px';
 let m=c.measureText(s).width;if(m>max)c.font=(size*max/m)+'px '+font;
 c.fillText(s,x,y);c.restore()
}
function caps(s,x,y,col=A,size=20,space=3,al='left'){text(s,x,y,size,col,'MontB',space,al)}
function spark(x,y,col=M,r=5,p=t){glow(x,y,5*r,col,.45);arc(x,y,r*(1.45+.4*Math.sin(p*2.5)),col+'88',1.4);dot(x,y,r,col);dot(x,y,r*.42,W)}
function trail(fun,q,col=M,w=2.5,head=true){if(q<=0)return;let a=[];for(let i=0;i<=72;i++)a.push(fun(q*i/72));line(a,col,w);if(head)spark(...a[a.length-1],col,4)}
function icon(key,x,y,color=M,scale=1){
 layer(1,()=>{const s=(...p)=>line(p,color,2.5),o=(a,b,r)=>arc(a,b,r,color,2.5),p=d=>{c.beginPath();let P=node?require('@napi-rs/canvas').Path2D:Path2D;c.lineWidth=2.5;c.strokeStyle=color;c.stroke(new P(d))};
 switch(key){
 case 'heart':p('M0 15 C-29 -5 -11 -22 0 -10 C11 -22 29 -5 0 15 Z');break;
 case 'pulse':s([-18,1],[-11,1],[-6,-11],[0,14],[6,-6],[10,1],[18,1]);break;
 case 'clock':o(0,0,15);s([0,-9],[0,0],[7,5]);break;
 case 'moon':p('M4 -15 A15 15 0 1 0 15 4 A13 13 0 0 1 4 -15 Z');s([11,-14],[11,-7]);s([7.5,-10.5],[14.5,-10.5]);break;
 case 'sun':o(0,0,8);for(let i=0;i<8;i++){let a=i*TAU/8;s([12*Math.cos(a),12*Math.sin(a)],[17*Math.cos(a),17*Math.sin(a)])}break;
 case 'focus':o(0,0,15);o(0,0,8);dot(0,0,3,color);break;
 case 'shield':p('M0 -16 L14 -11 V-1 Q14 10 0 17 Q-14 10 -14 -1 V-11 Z');s([-6,0],[-2,4],[6,-5]);break;
 case 'pill':p('M-14 1 L1 -14 A9 9 0 0 1 14 -1 L-1 14 A9 9 0 0 1 -14 1 Z');s([-6,-6],[6,6]);break;
 case 'smile':o(0,0,15);dot(-5,-4,1.8,color);dot(5,-4,1.8,color);p('M-7 4 Q0 11 7 4');break;
 case 'link':o(-6,0,10);o(6,0,10);break;
 case 'check':s([-13,0],[-4,10],[14,-10]);break;
 case 'leaf':p('M0 15 Q-17 2 0 -16 Q17 2 0 15 M0 15 Q-18 15 -17 -6 L-9 -2 M0 15 Q18 15 17 -6 L9 -2');break;
 case 'bubble':p('M-15 1 Q-15 -13 0 -13 Q15 -13 15 0 Q15 13 -5 12 L-14 16 L-12 9 Q-15 6 -15 1Z');for(let i=-1;i<2;i++)dot(i*6,0,1.6,color);break;
 case 'plus':p('M-5 -15 H5 V-5 H15 V5 H5 V15 H-5 V5 H-15 V-5 H-5 Z');break;
 case 'bars':s([-12,12],[-12,4]);s([-4,12],[-4,-2]);s([4,12],[4,-8]);s([12,12],[12,-14]);break;
 case 'steps':s([-15,12],[-6,12],[-6,3],[3,3],[3,-6],[12,-6],[12,-14]);break;
 case 'book':p('M0 -10 Q-8 -15 -17 -12 V12 Q-9 9 0 14 Q9 9 17 12 V-12 Q8 -15 0 -10 V14');break;
 case 'report':p('M-12 -16 H5 L12 -9 V16 H-12 Z M4 -16 V-8 H12 M-6 -1 H6 M-6 5 H6 M-6 11 H1');break;
 case 'flag':p('M-11 16 V-15 C-2 -22 2 -7 13 -14 V2 C2 9 -2 -6 -11 1');break;
 case 'pause':s([-6,-12],[-6,12]);s([6,-12],[6,12]);break;
 case 'compass':o(0,0,16);p('M8 -9 L3 3 L-8 9 L-3 -3 Z');break;
 case 'route':o(-12,11,4);o(12,-11,4);p('M-8 11 H7 Q18 11 14 3 Q13 0 7 0 H-8 Q-16 0 -15 -6 Q-14 -11 -9 -11 H7');break;
 }
 },x,y,scale)
}
function badge(key,x,y,vis=1,r=33,col=M){
 layer(vis,()=>{dot(x,y,r,'#031b21e8');arc(x,y,r,col,2.2,vis);icon(key,x,y,col,r/32)})
}
function label(key,s,x,y,when,opt={}){
 let a=at(when,.55),r=opt.r||32,col=opt.col||M;
 layer(a,()=>{badge(key,x,y,a,r,col);text(s,x+r+17,y+10,opt.size||30,W,'MontB',-.9,'left',opt.max||370)},0,16*(1-a))
}
function logo(x,y){
 layer(1,()=>{
 c.beginPath();c.moveTo(36,1);c.lineTo(8,1);c.bezierCurveTo(-2,1,-2,13,8,13);c.lineTo(30,13);c.bezierCurveTo(40,13,40,25,30,25);c.lineTo(1,25);
 c.moveTo(47,25);c.lineTo(47,14);c.lineTo(76,14);c.bezierCurveTo(86,14,86,1,76,1);c.lineTo(47,1);
 c.moveTo(93,25);c.lineTo(93,1);c.lineTo(115,24);c.lineTo(137,1);c.lineTo(137,25);stroke(W,4.8);
 line([[163,-4],[163,30]],'#e0c18daa',1.5);caps('ELITE',184,23,A,23,4)
 },x,y)
}
const titles=[
 ['Punto de partida','Conocerte es el','primer avance'],
 ['Vida cotidiana','Tu experiencia','tiene contexto'],
 ['Mirada integral','Las áreas','se conectan'],
 ['Tus fortalezas','También hay','recursos en ti'],
 ['Tus prioridades','Tu ruta necesita','un orden'],
 ['Salud y bienestar','Tu salud completa','la lectura'],
 ['Hacia tu informe','Estamos uniendo','las piezas'],
 ['Evaluación completa','Ahora puedes avanzar','con dirección']
];
function mast(progress){
 logo(48,51);
 box(468,60,203,7,3.5,'#defaf52f');box(468,60,203*progress,7,3.5,grad(468,0,671,0,[[0,'#25b8b3'],[1,M]]));spark(468+203*progress,63.5,M,3.3);
}
function title(){
 let [k,a,b]=titles[n-1],size=[68,70,72,69,67,65,66,54][n-1],last=n===8?73:size;
 layer(1-((n===8)?at(11.35,.75):0),()=>{
 line([[49,151],[94,151]],A,3);caps(k.toUpperCase(),111,159,A,21,2.9);
 text(a,45,239,size,W,'MontB',-2.6,'left',630);
 const u=.97+.03*at(.02,.84);
 layer(u,()=>text(b,45,239+last*1.03,last,M,'MontB',-2.6,'left',630),0,20*(1-u))
 })
}
function thought(when,lines,until=45,opts={}){
 let z=at(when,.65),vis=z*(1-at(until,.44));if(vis<.001)return;
 const yy=opts.y||1044,sz=opts.size||39,space=sz*1.2,y=yy-(lines.length-1)*space;
 layer(vis,()=>{
  line([[51,y-sz*.85],[51,y-sz*.85+(yy-y+sz)*z]],A,4);
  lines.forEach((s,i)=>text(s,77,y+i*space,sz,opts.tone&&i===lines.length-1?M:W,opts.font||'MontB',-1.05,'left',602))
 },0,22*(1-z))
}
// The photographs are still shots. All animation is drawn from the audio clock.
function shot(k,opacity=1,extra=0){
 if(opacity<=.0001)return;
 const index={peak:'peaks',win:'peaks',anatomy:'health',rest:'health'}[k]||k;
 const im=pics[index],second=k==='win'||k==='rest';
 const defs={
  1:[0,0,720,1280],2:[-3,8,820,1458],3:[-10,-20,740,1316],4:[0,-7,824,1465],5:[0,77,772,1372],6:[0,65,805,1431],7:[0,-20,720,1280],8:[0,-9,720,1280],
  peak:[0,197,720,960],win:[0,180,720,960],anatomy:[49,310,671,894],rest:[0,233,720,960]};
 let [x,y,w,h]=defs[k];let crop=index==='peaks'||index==='health';
 layer(opacity,()=>{
 fill(K);c.drawImage(im,second?771:0,0,crop?765:576,1024,x,y,w,h);
 if(k==='anatomy'){fill(grad(49,0,155,0,[[0,K],[1,'#03151a00']]),49,0,106,1280)}let top=k==='win'?180:k==='anatomy'?311:k==='peak'?197:k==='rest'?233:0;
 if(['5','7','8'].includes(String(k)))top=k==5?318:k==7?300:311;
 let soft=k==='anatomy'?64:k==='win'?230:top>290?104:190;
 fill(grad(0,top,0,top+soft,[[0,K],[1,'#03151a00']]),0,0,720,top+soft);
 let shade=k==='win'?0.12:k==='anatomy'?0.05:.24;
 if(k==='anatomy'){fill(grad(0,0,0,1280,[[0,'#021317fc'],[.28,'#03151a33'],[.67,'#03151a0d'],[.75,'#02131775'],[.855,'#021317fe'],[1,'#021317']]))}else fill(grad(0,0,0,1280,[[0,'#021317f5'],[.14,'#04181ec9'],[.24,k==='win'?'#03151a39':k==='anatomy'?'#03151a46':'#03151a94'],[.39,'#03151a00'],[.55,'#03151a00'],[.68,'#02131762'],[.765,'#021317de'],[.855,'#021317fe'],[1,'#021317']]));
 if(extra||shade)fill(grad(0,0,720,0,[[0,'rgba(1,16,21,'+(shade+extra)+')'],[.55,'rgba(1,16,21,'+extra*.6+')'],[.85,'#01101500']]));
 })
}
function field(seed=0){
 fill(grad(0,0,0,1280,[[0,'#021218'],[.45,'#093039'],[.82,'#03181f'],[1,'#021317']]));
 glow(393,657,395,'#0d7274',.34);
 for(let j=0;j<68;j++){let x=(j*311.73+seed*7)%740,y=(j*89+Math.sin(j*4)*68+t*(.9+j%7)*1.15+seed*53)%780+305;dot(x,y,j%3*.7+.6,j%4?'#a4fbec31':'#ffd38a4b')}
}
function mesh(x=362,y=694,col=M){
 layer(.16,()=>{
 for(let j=0;j<16;j++){let p=[];for(let i=0;i<=80;i++){const u=i/80;p.push([u*740-10,y+Math.sin(u*TAU+.4*t+.055*j)*110+Math.cos(4*u+t*.4+.13*j)*48+15*(j-8)])}line(p,col,1.2)}
 })
}
function breath(x,y,when){
 layer(at(when),()=>{const beat=(1-Math.cos(Math.max(0,t-when)*1.14))*.5;
 for(let j=0;j<3;j++)arc(x,y,28+43*beat+j*17,'#b8fff661',1.7);
 glow(x,y,76+beat*52,M,.24);spark(x,y,A,5.5)
 })
}
const scenes=[null,
function first(){
 shot(1);
 const change=at(4.42,1.24);
 layer(1-change,()=>{
  let v=at(1.75,2.72);let f=u=>[46+630*u,862+Math.sin(u*13-t*.45)*10+Math.sin(u*42)*32*(1-u)**2];
  trail(f,v,M,2.6);
  thought(1.81,['¿Qué te preocupa hoy?'],4.48)
 });
 shot('peak',change);
 layer(change,()=>{
  glow(97,604,120,A,.29+.12*Math.sin(1.4*t));
  layer(1-at(8.64,.7),()=>{
   label('leaf','Sin presión',84,772,5.05);
   label('clock','A tu ritmo',84,864,6.8);
  })
  const q=at(8.94,4.58);
  if(q>0){
    let f=u=>[84+12*u+Math.sin(Math.PI*3*u)*(110-75*u)+41*Math.sin(Math.PI*u),890-284*u];
    for(let j=0;j<=9;j++)layer(q*.115,()=>line(Array.from({length:66},(_,i)=>[i*8-42,845+j*14+58*Math.sin(i/12+.9+j*.08)+24*Math.cos(i/10+t*.12)]),M,1.2));
    trail(f,q,M,3.4);[0,.34,.68,1].forEach(u=>{if(q>=u)spark(...f(u),u===1?A:M,5.5)})
  }
  thought(9.15,['Tus respuestas nos dicen','por dónde empezar.'],45,{tone:true})
 })
},
function context(){
 shot(2);
 layer(1-at(5.97,.95),()=>{
  thought(2.0,['¿Cuándo sientes','más deseo?'],5.96,{size:43});
  let u=at(2.1,3.3);
  layer(u,()=>{for(let i=0;i<3;i++){const x=79+i*67;dot(x,844,27,'#08262bdf');arc(x,844,26,i===1?A:M,2.2,at(2.05+i*.81,1.07));icon(['moon','sun','heart'][i],x,844,i===1?A:M,.92)}})
 });
 let sleep=at(6.06,1)*(1-at(11.14,1.05));
 shot('rest',sleep,.25);
 layer(sleep,()=>{
  const phase=(t-6.3)*.33;
  layer(at(6.25,.65),()=>{
   for(let j=0;j<60;j++){
    const a=TAU*j/60-.5*Math.PI,dx=Math.cos(a),dy=Math.sin(a);
    if(j/60<at(6.33,2.87))line([[151+dx*88,506+dy*88],[151+dx*(j%5?94:102),506+dy*(j%5?94:102)]],j%5?'#ccf6ec88':A,j%5?1.8:3.6)
   }
   line([[151,506],[151+Math.sin(phase)*66,506-Math.cos(phase)*66]],M,4.2);
   line([[151,506],[151-42,506+15]],W,5);dot(151,506,6,W);
  });
  label('moon','El cansancio',84,774,6.38);
  label('clock','El momento',84,870,7.65);
  label('heart','La intimidad',84,966,8.59);
 });
 layer(at(11.5,.62),()=>{
  let f=u=>[53+420*u,866-29*Math.sin(2*TAU*u)*Math.sin(Math.PI*u)];
  trail(f,at(11.56,2.62),M,2.8);
  thought(11.54,['Tu vida diaria también','orienta tu plan.'],45,{tone:true})
 })
},
function connections(){
 shot('anatomy',1,.04);
 const p=at(9.78,1.16);
 layer(1-p,()=>{
  const yy=[472,592,712,832];
  const starts=[1.46,2.22,2.88,3.47],icons=['pulse','pause','heart','shield'];
  let pulse=Math.pow(Math.max(0,Math.sin(t*4.7)),5);
  glow(538,971,180,'#ff892d',.27+.19*pulse);
  for(let i=0;i<4;i++){
    const x=84,y=yy[i],s=starts[i];
    if(i<3)layer(at(s+.26,.5),()=>line([[x,y+32],[x,y+32+56*at(s+.28,.65)]],M+'a1',2));
    label(icons[i],['Firmeza','Control','Deseo','Confianza'][i],x,y,s);
    if(t>4.3){
      
      layer(.84,()=>{
       
       trail(u=>[288+151*u**2.2,y+5+(889-y)*u],at(4.4+i*.32,2.14),M+'95',1.65,false);
       if(t>6.23+i*.32){let u=((t-6.23-i*.32)*.56)%1;spark(288+151*u**2.2,y+5+(889-y)*u,i%2?M:A,3)}
      });
    }
  }
  thought(6.82,['Un área puede','influir en otra.'],9.72,{size:35})
 })
 shot(3,p);
 layer(p,()=>{
  const orbs=[[159,508],[554,483],[125,753],[589,744]];
  orbs.forEach(([x,y],i)=>{
   const end=[360,682];const f=u=>[x+(end[0]-x)*u,y+(end[1]-y)*u+Math.sin(u*Math.PI)*(i<2?-38:38)];
   let vis=at(10.46+i*.2,.46);layer(vis,()=>{arc(x,y,71,M+'a9',1.8,at(10.6+i*.19));trail(f,at(10.65+i*.19,1.68),M,2.4);})
  })
  layer(at(12.25,.56),()=>{glow(360,682,115,M,.57);spark(360,682,A,8);arc(360,682,26+8*Math.sin(t*2.8),M+'a6',1.8)});
  thought(11.64,['Varias áreas.','Una sola ruta.'],45,{tone:true,size:50})
 })
},
function strengths(){
 shot(4);
 layer(1-at(5.8,.75),()=>{
  breath(456,934,1.4);thought(2.19,['¿Cuándo te sientes mejor?'],5.63,{size:37})
 });
 let s=at(5.71,1)*(1-at(12.68,1.1));
 layer(s,()=>{
   field(3);let u=(t-5.8);
   for(let i=0;i<16;i++){
    let angle=i/16*TAU+u*.14,open=at(5.82,2.43);
    layer(.56,()=>{
     c.translate(360,583);c.rotate(angle);
     c.beginPath();c.ellipse(0,64*open,49,69+37*open+12*Math.sin(u*1.7),0,0,TAU);stroke(i%4===0?A:M,1.85)
    })
   }
   glow(360,583,200,M,.3);
   badge('leaf',360,583,at(6.13),52,A)
   layer(at(6.41),()=>line([[116,869],[116+489*at(6.63,3.5),869]],M+'7e',2));
   [115,360,605].forEach((x,i)=>{
    let s=[6.44,8.4,9.22][i];
    layer(at(s,.63),()=>{badge(['pulse','smile','shield'][i],x,869,at(s,.5),45);text(['Respuesta','Disfrute','Seguridad'][i],x,966,31,W,'MontB',-.8,'center',211) },0,15*(1-at(s,.63)))
   })
 });
 layer(at(13.13,.75),()=>{
  breath(459,918,13.45);
  thought(13.32,['Lo que ya disfrutas','también guía tu plan.'],45,{tone:true,size:38})
 })
},
function order(){
 shot(5);
 thought(1.98,['¿Qué te gustaría','trabajar primero?'],4.95,{size:40});
 layer(at(4.97,1.07),()=>{
  field(1);mesh(358,730);caps('UN EJEMPLO',360,395,A,20,3,'center');
  let a=at(6.48,2.62),b=at(8.89,2.04),g=at(10.7,1.55);
  const road=(x,y,u)=>[x+(360-x)*ease(u),y+73*u];
  [162,558].forEach((x,i)=>{
   const col=i?A:M,start=i?8.66:5.51;
   layer(at(start,.67),()=>{
    trail(u=>road(x,674,u),i?b:a,col,i?2.9:4.5);
    arc(x,508,74,col+'65',1.6,at(start,.91),t*.5);badge(i?'link':'focus',x,508,at(start,.57),55,col);
    caps(i?'APOYO':'PRIORIDAD',x,612,col,20,2,'center');text(i?'Confianza':'Control',x,654,34,W,'MontB',-.7,'center');
   });
  })
  if(a>.95)spark(360,747,M,5.5);
  trail(u=>[360,747+92*u],g,M,3);
  layer(at(11.01,.74),()=>{
    const x=70,y=799;
    box(x,y,580,128,28,'#072a31',M+'ab',2);badge('leaf',x+64,y+64,1,35);
    caps('TU PRÁCTICA DE HOY',x+127,y+50,M,19,2);text('Respiración guiada',x+126,y+96,36,W,'MontB',-1.1,'left',427)
  },0,25*(1-at(11.01,.74)));
  thought(13.64,['Cada día sabrás qué hacer.'],45,{size:38})
 })
},
function health(){
 shot('rest',1,.11);
 const q=at(4.34,.99),z=at(8.14,.86);
 layer(1-q,()=>{
  badge('moon',93,876,at(1.73),40);label('moon','Descanso',93,876,2.31,{r:40});
 });
 shot(6,q);
 layer(q*(1-z),()=>{
  layer(.9,()=>fill(grad(0,586,0,1018,[[0,'#02131900'],[1,'#021319f5']]),0,586,720,529));
  label('moon','Descanso',85,757,2.5);
  label('plus','Antecedentes',85,865,3.22);
  label('pill','Medicamentos',85,973,4.72)
 })
 layer(z,()=>{
  layer(.98,()=>fill(grad(0,458,0,926,[[0,'#02131900'],[.46,'#02131975'],[1,'#021319']]),0,458,720,658));
  let prog=at(8.14,1.94);
  let f=u=>[86+540*u,880];
  const times=[8.25,8.84,9.47];
  trail(f,prog,M,2,false);
  for(let i=0;i<3;i++){
   let x=86+i*270;
   let g=u=>[x+(360-x)*ease(u),880-130*u];
   trail(g,at(10.05+.3*i,1.93),i==1?A:M,2);badge(['moon','plus','pill'][i],x,880,at(times[i]),36);
  }
  layer(at(11.96),()=>{glow(360,750,94,M,.44);badge('compass',360,750,1,48,A)});
  thought(8.14,['¿Por qué una','pregunta más?'],13.2,{size:41})
  thought(13.51,['Para entender mejor','tu situación.'],45,{size:41,tone:true})
 })
},
function report(){
 shot(7);
 layer(1-at(5.37,.86),()=>{
  for(let i=0;i<3;i++){
   const u=(.53*t+.34*i)%1,x=183+177*u;
   spark(x,521+(i-1)*54*(1-ease(u)),A,3.7);
   spark(360+180*u,521+(i-1)*54*ease(u),M,3.7)
  }
  glow(360,522,89,A,.22+.13*Math.cos(t*2.2));
  thought(2.21,['Una respuesta es solo','parte de tu historia.'],5.32,{size:39})
 });
 layer(at(5.26,.87),()=>{
  field(4);
  for(let i=0;i<23;i++) {
   let y=364+30*i,offset=(i-11)*9,xx=405+Math.abs(i-11)*11;
   line([[0,y],[90+offset,y],[161+offset,y+71],[257,y+71]],'#3f938c24',1.7);
   line([[720,y],[xx+78,y],[xx+22,y-56],[xx-52,y-56]],'#a5e6d626',1.7)
  }
  const starts=[5.97,7.32,8.37],name=['Qué ocurre','Cuándo aparece','Cómo lo vives'];
  starts.forEach((start,i)=>{
   let y=468+166*i;
   layer(at(start,.53),()=>{
    label(['bubble','clock','heart'][i],name[i],83,y,start,{size:29});
    let x=[310,392,353][i];
    let v=at(start+.42,1.63);
    let pts=[[x,y],[431,y],[497,634+(i-1)*29],[533,634+(i-1)*29]];
    function f(u){let l=u*2.999,k=Math.floor(l);return pts[k].map((a,j)=>a+(pts[k+1][j]-a)*(l-k))}
    trail(f,v,i===1?A:M,2.8,false);
    if(v>=.95)spark(...f(((t-start)*.6)%1),i===1?A:M,3.8);
    else spark(...f(v),M,4.5)
   })
  });
  let a=at(9.89,.9);
  layer(a,()=>{
    glow(594,634,170,M,.25);
    arc(594,634,87,M+'80',1.8,.73,t*.57);
    arc(594,634,97,A+'95',1.6,.45,-t*.75);
    badge('report',594,634,a,64,A)
  });
  layer(at(11.36,.75),()=>{
   let f=u=>[594-510*ease(u**2.7),733+176*u];
   trail(f,at(11.42,2.26),A+'c2',2,false)
  });
  thought(12.57,['Tu informe te mostrará','qué priorizar.'],45,{tone:true,size:39})
 })
},
function final(){
 shot(8);
 const a=at(2.74,.87)*(1-at(11.16,1.13)),win=at(11.18,1.19);
 layer(a,()=>{
  field(2);
  let u=at(2.9,.9);
  layer(u,()=>{
   box(51,404,618,575,34,'#0c323a','#79e7d955',2);
   box(51,404,618,575,34,grad(51,404,565,940,[[0,'#315152a6'],[1,'#02171bbc']]));
   caps('GRATUITO',93,482,A,21,3);text('Tu informe inicial',91,548,46,W,'MontB',-1.6);
   line([[94,592],[625,592]],'#c0ffed44',1.45);
   let info=['Lo que nos cuentas','Tus prioridades','Áreas de apoyo'];
   [5.24,6.99,8.96].forEach((s,i)=>{
    let r=at(s,.56),y=671+111*i;
    layer(r,()=>{
     badge(['bubble','focus','link'][i],128,y,r,32);text(info[i],182,y+11,33,W,'MontB',-.8);
    },0,19*(1-r))
   })
  },0,95*(1-u))
 });
 shot('win',win);
 layer(win,()=>{
  glow(267,670,125,A,.22+.08*Math.sin(t*2));
  line([[49,151],[94,151]],A,3);caps('AL ACTIVAR SPM ELITE',111,159,A,21,3);
  let p=at(11.92,1.12);
  layer(p,()=>{
   text('Una ruta para ti',45,242,67,W,'MontB',-2.85);
  },0,18*(1-p));
  const f=u=>[61+595*u,875-44*Math.sin(Math.PI*u)-22*u];
  const v=at(12,5.24);
  trail(f,v,M,2.5,false);
  for(let i=0;i<28;i++){
   let u=i/27,q=at(12.15+i*.159,.33);
   let [x,y]=f(u);
   if(q>0){dot(x,y,(i%7===6?6.4:3.8)*q,i%7===6?A:M);if(i%7===6)arc(x,y,11*q,A,1.2)}
  }
  layer(at(14.1,.71),()=>{
   text('28 días',47,992,89,M,'MontB',-3.6);
   text('de entrenamiento a tu medida',50,1050,33,W,'MontB',-1.1);
  },0,33*(1-at(14.1,.71)))
 })
}];
function waveform(){
 const {duration,wave}=items[n-1];
 let p=t/duration;
 for(let i=0;i<wave.length;i++){
 let u=i/(wave.length-1),x=54+u*502,h=3+wave[i]*31*(.35+.65*Math.pow(Math.sin(7*i+2),2));
 if(Math.abs(u-p)<.038)h*=1.38;
 line([[x,1162-h*.5],[x,1162+h*.5]],u<p?M:'#93ccca69',2.75)
 }
 text('0:'+String(Math.round(Math.max(0,duration-t))).padStart(2,'0'),666,1171,27,Q,'MontR',-.3,'right');
}
function draw(ctx,id,seconds,video=false,progress=undefined){
 c=ctx;n=id;t=seconds;c.save();c.setTransform(c.canvas.width/720,0,0,c.canvas.height/1280,0,0);c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=true;
 fill(K);
 if(typeof scenes!=='undefined'&&scenes[n]) scenes[n]();else shot(n);
 mast(progress??n/8);title();if(video)waveform();c.restore();
}
root.film={items,ready,draw};
if(node)module.exports=root.film;
})();
