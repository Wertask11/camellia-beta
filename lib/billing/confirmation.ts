import {validOfferDigest} from './conversation-contract.js';
import {createHash} from 'node:crypto';
import type {Firestore} from 'firebase-admin/firestore';
import {billingCollection} from './scope.js';
import {stripeLive,type StripeConfig} from './stripe.js';
import {BILLING_TERMS_VERSION} from './terms-version.js';
export {BILLING_TERMS_VERSION} from './terms-version.js';
export function validPurchaseConfirmation(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;return Object.keys(v).every(k=>['agreed','termsVersion','offerDigest'].includes(k))&&v.agreed===true&&v.termsVersion===BILLING_TERMS_VERSION&&validOfferDigest(v.offerDigest);
}
/** Confirmation is bound to the server-returned session, not a client-submitted amount or URL. */
export async function recordPurchaseConfirmation(db:Firestore,uid:string,config:StripeConfig,sessionUrl:string,offerDigest:string){
 const id=createHash('sha256').update(uid+':'+sessionUrl).digest('hex'),ref=db.doc(`${billingCollection('confirmations',stripeLive(config))}/${id}`);
 await db.runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists)tx.create(ref,{ownerHash:createHash('sha256').update(uid).digest('hex'),termsVersion:BILLING_TERMS_VERSION,offerDigest,priceYen:500,currency:'JPY',interval:'month',priceId:config.priceId,livemode:stripeLive(config),acceptedAt:new Date()});});
}
