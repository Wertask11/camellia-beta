import type {Firestore} from 'firebase-admin/firestore';
import {SERVER_ROOT} from '../server/admin.js';
import {referralHash} from './identity.js';
/** Operator-selected expiry; no invented freshness interval and no effect on basic Free conversations. */
export function currentTrialPricing(value:unknown,now=Date.now()){
 const v=value&&typeof value==='object'?value as Record<string,unknown>:{};
 return v.approved===true&&typeof v.checkedAt==='string'&&Date.parse(v.checkedAt)<=now&&typeof v.validUntil==='string'&&Date.parse(v.validUntil)>now;
}
export async function trialAiReadiness(db:Firestore,uid:string,now=Date.now()){
 const [config,grant]=await Promise.all([db.doc(`${SERVER_ROOT}/config/ai_observation`).get(),db.doc(`${SERVER_ROOT}/referral_grants/${referralHash(uid)}`).get()]);
 const c=config.data(),g=grant.data();
 const models=[...new Set([process.env.GEMINI_MODEL||'gemini-3.8-flash',process.env.GEMINI_FALLBACK_MODEL??'gemini-3.1-flash-lite'].filter(Boolean))];
 const ready=Boolean(c?.approved===true&&c.trialGenerationApproved===true&&Number.isSafeInteger(c.maxTrialInputTokens)&&c.maxTrialInputTokens>0&&models.every(model=>currentTrialPricing(c.pricing?.[model],now))&&g&&g.revoked!==true&&g.costReviewRequired!==true&&Date.parse(g.expiresAt)>now&&Number.isSafeInteger(g.aiUsed)&&g.aiUsed<g.aiLimit&&Number(g.reservedYen)>Number(g.aiReservedYen));
 return {ready,config:c,grant:g};
}
