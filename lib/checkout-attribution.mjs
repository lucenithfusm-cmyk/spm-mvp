// No persistent visitor identity, raw UTM, referrer, click ID or user agent in storage.
// Origin is a marketing signal, not an independently verified fact.
export const channels=Object.freeze(['TikTok','Instagram','Facebook','Meta','Google','YouTube','WhatsApp','SPM','otro','sin_identificar']);
export const evidences=Object.freeze(['utm','click_marker','referrer','app_hint','conflict','unknown']);
export function normalizeAttribution(input,appHint=null){
 const valid=input&&Object.keys(input).length===2&&channels.includes(input.channel)&&evidences.includes(input.evidence);
 const unknown={channel:'sin_identificar',evidence:'unknown'};
 if(valid&&input.evidence==='conflict')return {...unknown,evidence:'conflict'};
 if(valid&&['utm','click_marker','referrer'].includes(input.evidence)&&!['sin_identificar','otro'].includes(input.channel)){
   if(appHint&&appHint!==input.channel&&!(input.channel==='Meta'&&['Instagram','Facebook'].includes(appHint)))return {...unknown,evidence:'conflict'};
   return {channel:input.channel,evidence:input.evidence};
 }
 return channels.includes(appHint)&&!['sin_identificar','otro'].includes(appHint)?{channel:appHint,evidence:'app_hint'}:unknown;
}
