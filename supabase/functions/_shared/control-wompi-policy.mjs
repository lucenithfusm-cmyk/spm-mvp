/* Independent Control payment contract; candidate, not deployed. */
import {sha256,verifyEvent,ENVIRONMENTS,TERMINAL} from './wompi-policy.mjs';
export {verifyEvent};
export const PRODUCT_KEY='control';
export const AMOUNT=12900000;
export const CURRENCY='COP';
export const referenceFor=id=>'SPM-CONTROL-'+id;
export function validOrder(o){return !!o&&o.product_key===PRODUCT_KEY&&typeof o.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(o.id)&&o.reference===referenceFor(o.id)&&ENVIRONMENTS.has(o.environment)&&o.amount_in_cents===AMOUNT&&o.currency===CURRENCY;}
export function validTransaction(o,t,e){return validOrder(o)&&e===o.environment&&t?.reference===o.reference&&t.amount_in_cents===AMOUNT&&t.currency===CURRENCY&&typeof t.id==='string'&&/^[a-zA-Z0-9-]{5,100}$/.test(t.id)&&(!o.transaction_id||o.transaction_id===t.id)&&(TERMINAL.has(t.status)||t.status==='PENDING');}
export async function checkoutURL(o,pub,integrity,returnURL,allowedOrigins){const redirect=new URL(returnURL);if(!validOrder(o)||o.status!=='PENDING'||o.transaction_id||!pub?.startsWith('pub_'+o.environment+'_')||!integrity||redirect.protocol!=='https:'||!allowedOrigins.includes(redirect.origin)||!Number.isFinite(Date.parse(o.expires_at))||Date.parse(o.expires_at)<=Date.now())throw Error('Invalid Control order');redirect.searchParams.set('order',o.id);const url=new URL('https://checkout.wompi.co/p/');const signature=await sha256(o.reference+AMOUNT+CURRENCY+o.expires_at+integrity);for(const [k,v] of Object.entries({'public-key':pub,currency:CURRENCY,'amount-in-cents':String(AMOUNT),reference:o.reference,'signature:integrity':signature,'expiration-time':o.expires_at,'redirect-url':redirect.toString()}))url.searchParams.set(k,v);return url.toString();}
