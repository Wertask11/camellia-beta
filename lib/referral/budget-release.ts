import {createHash} from 'node:crypto';
import type {Firestore} from 'firebase-admin/firestore';
import {SERVER_ROOT} from '../server/admin.js';
/** Virtual generation reservations only: never an invoice reconciliation or a payment refund. */
export async function releaseExpiredReferralReserve(db:Firestore,grantId:string,options:{apply?:boolean;approvedDigest?:string;approvedBy?:string;now?:number}={}){
 if(!/^[a-f0-9]{64}$/.test(grantId))throw new Error('INVALID_GRANT_ID');
 if(options.apply&&(!options.approvedBy?.trim()||options.approvedBy.length>120))throw new Error('OPERATOR_REQUIRED');
 const now=options.now??Date.now();
 return db.runTransaction(async tx=>{
  const grantRef=db.doc(`${SERVER_ROOT}/referral_grants/${grantId}`),policyRef=db.doc(`${SERVER_ROOT}/config/referral_budget_release`),auditRef=db.doc(`${SERVER_ROOT}/referral_audit/budget-release-${grantId}`);
  const [grant,policy,audit]=await Promise.all([tx.get(grantRef),tx.get(policyRef),tx.get(auditRef)]),g=grant.data(),p=policy.data();
  const held=(reason:string)=>({state:'held' as const,reason});
  if(!g||g.uidHash!==grantId)return held('grant_unavailable');
  if(!Number.isSafeInteger(Number(g.budgetReleasedYen??0))||Number(g.budgetReleasedYen??0)<0||Number(g.budgetReleasedYen??0)>Number(g.reservedYen))return held('invalid_release_marker');
  if(Number(g.budgetReleasedYen)>0){if(audit.data()?.grantId!==grantId||audit.data()?.amountYen!==Number(g.budgetReleasedYen))return held('release_marker_without_audit');return {state:'already_released' as const,reused:true,amountYen:Number(g.budgetReleasedYen)};}
  if(p?.approved!==true||p.enabled!==true||p.paused===true||p.scope!=='referral_extension_only'||typeof p.approvedBy!=='string'||!p.approvedBy||!Number.isFinite(Date.parse(p.approvedAt)))return held('release_policy_not_approved');
  if(!Number.isFinite(Date.parse(g.expiresAt))||Date.parse(g.expiresAt)>now)return held('trial_active');
  if(g.costReviewRequired===true||g.legalHold===true||g.retentionHold===true)return held('cost_or_legal_hold');
  if(typeof g.createdAt!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(g.createdAt)||!Number.isFinite(Date.parse(g.createdAt))||Date.parse(g.expiresAt)-Date.parse(g.createdAt)!==7*86400000||!['reservedYen','aiReservedYen','aiUsed'].every(k=>Number.isSafeInteger(g[k])&&g[k]>=0)||g.aiReservedYen>g.reservedYen)return held('invalid_reservation');
  const period=new Date(Date.parse(g.createdAt)+9*3600000).toISOString().slice(0,7),budgetRef=db.doc(`${SERVER_ROOT}/referral_budgets/${period}`);
  const [budget,reservations]=await Promise.all([tx.get(budgetRef),tx.get(db.collection(`${SERVER_ROOT}/referral_ai_reservations`).where('grantId','==',grantId).limit(201))]);
  if(reservations.size>200)return held('manual_review_required');
  let retainedUpperBound=0,dispatched=0;
  for(const row of reservations.docs){
   const r=row.data();
   if(!Number.isSafeInteger(r.maxCostYen)||r.maxCostYen<0)return held('invalid_receipt');
   if(r.released===true&&r.dispatched!==true&&r.settled!==true)continue;
   if(r.dispatched!==true||r.settled!==true||r.usageIncomplete===true||r.costOverrun===true||!Number.isFinite(r.estimatedCostYen)||r.estimatedCostYen<0||r.estimatedCostYen>r.maxCostYen)return held('unresolved_provider_work');
   retainedUpperBound+=r.maxCostYen;dispatched++;
  }
  const observed=Number(g.observedCostYen??0);
  if(!Number.isSafeInteger(retainedUpperBound)||retainedUpperBound!==g.aiReservedYen||dispatched!==g.aiUsed||!Number.isFinite(observed)||observed<0||observed>retainedUpperBound)return held('receipt_totals_mismatch');
  const amountYen=g.reservedYen-retainedUpperBound,b=budget.data();
  if(amountYen<=0)return held('no_unused_reservation');
  if(b?.legalHold===true||b?.budgetHold===true)return held('budget_hold');
  if(!b||!Number.isSafeInteger(b.reservedYen)||b.reservedYen<amountYen||!Number.isSafeInteger(Number(b.releasedYen??0))||Number(b.releasedYen??0)<0)return held('budget_inconsistent');
  const versions=[grant,policy,budget,...reservations.docs].map(row=>[row.ref.path,row.updateTime?.seconds,row.updateTime?.nanoseconds]);
  const digest=createHash('sha256').update(JSON.stringify({versions,amountYen,retainedUpperBound,period})).digest('hex');
  if(!options.apply)return {state:'planned' as const,digest,amountYen,retainedUpperBoundYen:retainedUpperBound,period,invoiceVerified:false};
  if(options.approvedDigest!==digest)throw new Error('RESERVATION_PLAN_CHANGED');
  tx.update(budgetRef,{reservedYen:b.reservedYen-amountYen,releasedYen:Number(b.releasedYen??0)+amountYen});
  tx.update(grantRef,{budgetReleasedYen:amountYen,budgetReleasedAt:new Date(now).toISOString()});
  tx.create(auditRef,{grantId,period,amountYen,retainedUpperBoundYen:retainedUpperBound,costBasis:'conservative_generation_reservation',invoiceVerified:false,approvedBy:options.approvedBy!.trim(),at:new Date(now).toISOString()});
  return {state:'released' as const,reused:false,amountYen,retainedUpperBoundYen:retainedUpperBound,invoiceVerified:false};
 });
}
