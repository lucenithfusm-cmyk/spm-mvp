// The sender only claims SPM activation messages. It never accesses the inbox.
const SPM_ENDPOINT = 'https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-control-pospago';
function conectarSPM() {
  const token = ScriptApp.getIdentityToken();
  const claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString());
  if (claims.email !== 'spm.sexology@gmail.com' || !claims.email_verified) throw Error('Selecciona el remitente institucional de SPM.');
  console.log('Identificadores de vinculación: ' + JSON.stringify({aud:claims.aud, sub:claims.sub}));
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'enviarCodigosSPM')) {
    ScriptApp.newTrigger('enviarCodigosSPM').timeBased().everyMinutes(1).create();
  }
}
function enviarCodigosSPM() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const token = ScriptApp.getIdentityToken();
    function call(data) {
      const res = UrlFetchApp.fetch(SPM_ENDPOINT,{method:'post',headers:{'X-SPM-Google':token},contentType:'application/json',payload:JSON.stringify(data),muteHttpExceptions:true,followRedirects:false});
      if (res.getResponseCode() !== 200) throw Error('SPM: conexión de envío pendiente (' + res.getResponseCode() + ').');
      return JSON.parse(res.getContentText());
    }
    for (let i=0; i<5; i++) {
      const job = call({op:'mail_claim', capacity:MailApp.getRemainingDailyQuota()}).job;
      if (!job) return;
      if (!/^\d{8}$/.test(job.code) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(job.to) || (job.test && job.to !== 'spm.sexology@gmail.com')) throw Error('Entrega inválida.');
      MailApp.sendEmail({to:job.to,name:'SPM Digital Wellness',subject:'Tu código de acceso SPM',body:'Tu código de verificación SPM es '+job.code+'. Tiene una vigencia de 10 minutos. Escríbelo en la página de activación de SPM. Si no solicitaste este código, puedes ignorar este mensaje.'});
      call({op:'mail_ack',id:job.id,ticket:job.ticket});
    }
  } finally { lock.releaseLock(); }
}