import {publicConversationPolicy,type PublicConversationPolicy} from './conversation-policy.js';
export type PublicConversationOffer={digest:string;policy:PublicConversationPolicy;termsVersion:string};
export const PLUS_PRICE_YEN=500;
/** Owner-approved release policy: no checkout, no issued links or public link reads until billing setup. */
export const COMMERCE_PREVIEW_ONLY=true;
export type Membership={plan:'free'|'plus';trial:boolean;paid:boolean;expiresAt?:string;cancelAtPeriodEnd?:boolean;sharingReady?:boolean;checkoutReady:boolean;priceYen:500;expandedAiReady?:boolean;billingMode?:'test'|'live';conversationOffer?:PublicConversationOffer;conversationPolicyRequired?:boolean;conversationPolicy?:PublicConversationPolicy};
export function membershipFromRecord(value:Record<string,unknown>|undefined,now=Date.now()):Membership{
 const base:Membership={plan:'free',trial:false,paid:false,checkoutReady:false,priceYen:500};
 if(!value||value.plan!=='plus'||typeof value.expiresAt!=='string'||!Number.isFinite(Date.parse(value.expiresAt))||Date.parse(value.expiresAt)<=now)return base;
 const paid=value.source==='verified_payment'&&value.status==='active'&&value.amount===PLUS_PRICE_YEN&&value.currency==='JPY'&&typeof value.paymentReceipt==='string'&&value.paymentReceipt.length>0;
 const trial=value.source==='operator_trial'&&value.status==='trialing';
 return paid||trial?{...base,plan:'plus',paid,trial,expiresAt:value.expiresAt,...(paid?{cancelAtPeriodEnd:value.cancelAtPeriodEnd===true}:{})}:base;
}

/** Parse only the authenticated server response; neither browser flags nor local records grant Plus. */
export function membershipFromResponse(value:unknown,now=Date.now()):Membership{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('INVALID_MEMBERSHIP');
 const v=value as Record<string,unknown>;
 const rawOffer=v.conversationOffer as Record<string,unknown>|undefined;
 const offerPolicy=publicConversationPolicy(rawOffer?.policy),currentPolicy=publicConversationPolicy(v.conversationPolicy);
 const conversationOffer=rawOffer&&typeof rawOffer.digest==='string'&&/^[a-f0-9]{64}$/.test(rawOffer.digest)&&typeof rawOffer.termsVersion==='string'&&offerPolicy?{digest:rawOffer.digest,policy:offerPolicy,termsVersion:rawOffer.termsVersion}:undefined;
 const conditions={...(['test','live'].includes(String(v.billingMode))?{billingMode:v.billingMode as 'test'|'live'}:{}),...(conversationOffer?{conversationOffer}:{}),...(v.plan==='plus'&&v.paid===true&&v.conversationPolicyRequired===true?{conversationPolicyRequired:true,...(currentPolicy?{conversationPolicy:currentPolicy}:{})}:{})};
 if(v.priceYen!==PLUS_PRICE_YEN||!['free','plus'].includes(String(v.plan))||typeof v.paid!=='boolean'||typeof v.trial!=='boolean')throw new Error('INVALID_MEMBERSHIP');
 if(v.plan==='free'){
  if(v.paid||v.trial)throw new Error('INVALID_MEMBERSHIP');
  return {...conditions,plan:'free',paid:false,trial:false,checkoutReady:v.checkoutReady===true,sharingReady:false,priceYen:500};
 }
 if(v.paid===v.trial||typeof v.expiresAt!=='string'||!Number.isFinite(Date.parse(v.expiresAt))||Date.parse(v.expiresAt)<=now)throw new Error('INVALID_MEMBERSHIP');
 return {...conditions,plan:'plus',paid:v.paid,trial:v.trial,expiresAt:v.expiresAt,cancelAtPeriodEnd:v.paid&&v.cancelAtPeriodEnd===true,checkoutReady:v.checkoutReady===true,sharingReady:v.sharingReady===true,expandedAiReady:v.trial===true&&v.trialSource==='referral'&&v.expandedAiReady===true,priceYen:500};
}
