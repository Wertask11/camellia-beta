import {analyticsEventDeployment} from '../analytics/deployment.js';
import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import { billingCollection } from './scope.js';
import { billingAccountPath, stripeLive, type StripeConfig } from './stripe.js';
import { billingCustomerPath } from './webhook.js';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const billingAnalyticsPreferencePath=(uid:string,live=true)=>`${billingCollection('analytics_preferences',live)}/${hash(uid)}`;
/** Explicit, optional billing-analytics consent. Attribution comes from the owner's private archive, never a submitted UID/profile. */
export async function recordBillingConsent(db:Firestore,uid:string,config:StripeConfig,enabled:boolean){
 const live=stripeLive(config);
 const [owner,archive,account]=await Promise.all([db.doc(`camellia_users/${uid}`).get(),db.doc(`camellia_users/${uid}/imports/profile-current`).get(),db.doc(billingAccountPath(uid,live)).get()]);
 let profile:Record<string,unknown>={};try{profile=JSON.parse(String(archive.data()?.content));}catch{/* No attribution without a verified archive. */}
 const allowed=enabled&&uuid(profile.id)&&owner.exists&&owner.data()?.personalDeleteInProgress!==true;
 const customer=account.data()?.customerId;
 if(typeof customer!=='string')throw new Error('BILLING_CONSENT_UNAVAILABLE');
 const binding=db.doc(billingCustomerPath('stripe',customer,live)),pref=db.doc(billingAnalyticsPreferencePath(uid,live));
 await db.runTransaction(async tx=>{
  const current=await tx.get(binding);
  if(current.data()?.uid!==uid)throw new Error('BILLING_CONSENT_UNAVAILABLE');
  tx.set(pref,{disabled:!allowed,updatedAt:new Date()},{merge:true});
  tx.update(binding,{analyticsEnabled:allowed,analyticsProfileId:allowed?profile.id:'',analyticsProfileEpoch:allowed?owner.createTime!.toMillis():0,analyticsConsentId:randomUUID()});
 });
}
export const BILLING_ANALYTICS_EVENTS=['plus_complete','plus_renewed','plus_cancelled','plus_refunded'] as const;
export function billingAnalyticsPayload(row:Record<string,unknown>){
 if(!BILLING_ANALYTICS_EVENTS.includes(row.event as typeof BILLING_ANALYTICS_EVENTS[number])||!uuid(row.insertId)||typeof row.distinctId!=='string'||!row.distinctId.startsWith('camellia_')||!uuid(row.distinctId.slice(9))||!Number.isFinite(Date.parse(String(row.timestamp))))return undefined;
 const p=row.properties as Record<string,unknown>|undefined;
 if(!p||p.currency!=='JPY'||!Number.isSafeInteger(p.amount)||Number(p.amount)<0||Number(p.amount)>500||(['plus_complete','plus_renewed'].includes(String(row.event))&&p.amount!==500)||row.event==='plus_cancelled'&&p.amount!==0)return undefined;
 return {event:row.event,timestamp:row.timestamp,properties:{...analyticsEventDeployment(p),distinct_id:row.distinctId,$insert_id:row.insertId,currency:'JPY',amount:p.amount,source:'server_verified_payment',environment:'production',$process_person_profile:false}};
}
export async function billingAnalyticsReady(db:Firestore,env:Record<string,string|undefined>=process.env){
 if(env.CAMELLIA_BILLING_ANALYTICS_ENABLED!=='true'||env.VERCEL_ENV==='preview'||!/^phc_[A-Za-z0-9]+$/.test(env.CAMELLIA_POSTHOG_PROJECT_TOKEN??''))return false;
 const cfg=(await db.doc(`${SERVER_ROOT}/config/billing_analytics`).get()).data();
 return cfg?.approved===true&&cfg.enabled===true&&cfg.projectId===594848&&cfg.host==='https://us.i.posthog.com'&&cfg.privacyReviewed===true&&typeof cfg.approvedBy==='string'&&Boolean(cfg.approvedBy)&&Number.isFinite(Date.parse(String(cfg.approvedAt)));
}
/** Only live, consent-bound packets. A fixed insert ID protects provider retries; HTTP acceptance is not ingestion. */
export async function dispatchBillingAnalytics(db:Firestore,options:{fetcher?:typeof fetch;env?:Record<string,string|undefined>;now?:number}={}){
 const env=options.env??process.env;
 if(!await billingAnalyticsReady(db,env))throw new Error('ANALYTICS_NOT_READY');
 const rows=await db.collection(billingCollection('analytics_outbox',true)).where('status','==','pending').limit(20).get();
 const counts={httpAccepted:0,held:0,unknown:0};
 for(const row of rows.docs){
  const packet=await db.runTransaction(async tx=>{
   const current=await tx.get(row.ref),v=current.data();
   if(!v||v.status!=='pending')return;
   if(typeof v.ownerUid!=='string'||typeof v.customerBindingId!=='string'||!/^[a-f0-9]{64}$/.test(v.customerBindingId))return;
   const [cfg,pref,binding,owner]=await Promise.all([tx.get(db.doc(`${SERVER_ROOT}/config/billing_analytics`)),tx.get(db.doc(billingAnalyticsPreferencePath(v.ownerUid))),tx.get(db.doc(`${billingCollection('customers',true)}/${v.customerBindingId}`)),tx.get(db.doc(`camellia_users/${v.ownerUid}`))]);
   if(cfg.data()?.enabled!==true||cfg.data()?.approved!==true||cfg.data()?.privacyReviewed!==true||cfg.data()?.projectId!==594848||cfg.data()?.host!=='https://us.i.posthog.com')return;
   const b=binding.data(),payload=billingAnalyticsPayload(v);
   if(!payload||pref.data()?.disabled!==false||b?.analyticsEnabled!==true||b.uid!==v.ownerUid||b.analyticsConsentId!==v.consentId||!owner.exists||owner.data()?.personalDeleteInProgress===true||owner.createTime?.toMillis()!==v.profileEpoch||`camellia_${b.analyticsProfileId}`!==v.distinctId){tx.update(row.ref,{status:'suppressed',finishedAt:new Date(options.now??Date.now())});return;}
   tx.update(row.ref,{status:'processing',attemptedAt:new Date(options.now??Date.now())});return payload;
  });
  if(!packet){counts.held++;continue;}
  let state='unknown';
  try{
   // No other endpoint can receive the key or payload, even via a redirect.
   const response=await (options.fetcher??fetch)('https://us.i.posthog.com/batch/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:env.CAMELLIA_POSTHOG_PROJECT_TOKEN,batch:[packet]}),redirect:'error',signal:AbortSignal.timeout(8000)});
   state=response.ok?'http_accepted':'http_rejected';await response.body?.cancel();
  }catch{/* Ambiguous deliveries remain held; no blind resend. */}
  await row.ref.update({status:state,finishedAt:new Date(options.now??Date.now())});
  if(state==='http_accepted')counts.httpAccepted++;else counts.unknown++;
 }
 return {...counts,notice:'HTTP acceptance only; verify actual project ingestion separately.'};
}
