import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import { FREE_DAILY_LIMIT, dailyLimitError, freeDay, freeDayEnd } from '../free/access.js';
import { memberStatus } from './server.js';
import {billingSubscriptionPath} from '../billing/webhook.js';
import {stripeConfig,stripeManagementConfig,stripeLive} from '../billing/stripe.js';
import {membershipFromRecord} from './model.js';
import {storedConversationPolicy,validConversationContractId,type ConversationRateDecision} from './conversation-policy.js';
import {paidExpansionReady} from './paid-expansion.js';
/**
 * The Free plan's 30 AI replies a day (owner decision 2026-11-16) also applies after login.
 * Existing Plus grants keep their access. Only a new contract's approved snapshot sets a new allowance.
 * Counted per account and JST day, so switching style or thread does not reset it.
 */
export async function takeMemberFreeDaily(db: Firestore, uid: string, now = Date.now()):Promise<ConversationRateDecision> {
  const plan=await memberStatus(db,uid,now);
  if (plan.plan === 'plus'&&!plan.conversationPolicyRequired) return true;
  const owner = createHash('sha256').update(uid).digest('hex'),
    day = freeDay(now),
    ref = db.doc(`${SERVER_ROOT}/member_free_chat_days/${owner}-${day}`);
  try {
    return await db.runTransaction(async (tx) => {
      let policy:ReturnType<typeof storedConversationPolicy>,paidActive=false,expansion=true;
      if(plan.conversationPolicyRequired){
        const config=stripeConfig(process.env,true)??stripeManagementConfig(),mode=config?stripeLive(config):process.env.VERCEL_ENV==='production'?true:undefined;
        const record=(await tx.get(db.doc(billingSubscriptionPath(uid,mode)))).data();
        paidActive=membershipFromRecord(record,now).paid&&typeof record?.periodStart==='string'&&Date.parse(record.periodStart)<=now;
        policy=paidActive&&record?.conversationPolicyRequired===true&&validConversationContractId(record.conversationContractId)?storedConversationPolicy(record.conversationPolicy,now):undefined;
        if(policy&&policy.dailyLimit>FREE_DAILY_LIMIT)expansion=paidExpansionReady((await tx.get(db.doc(`${SERVER_ROOT}/config/ai_observation`))).data(),now);
      }
      const snapshot = await tx.get(ref),
        count = Number(snapshot.data()?.count ?? 0);
      if (!Number.isSafeInteger(count) || count < 0) return false;
      const limit=policy&&expansion?policy.dailyLimit:FREE_DAILY_LIMIT;
      if (count >= limit){
        if(plan.conversationPolicyRequired&&paidActive&&(!policy||!expansion)){
          console.warn('camellia_plus_policy_unavailable',{stage:policy?'expansion_pricing':'contract_snapshot'});
          throw Object.assign(new Error('PLUS_POLICY_UNAVAILABLE'),{code:'PLUS_POLICY_UNAVAILABLE'});
        }
        if(policy)throw Object.assign(new Error('PLUS_DAILY_LIMIT'),{code:'PLUS_DAILY_LIMIT'});
        throw dailyLimitError();
      }
      tx.set(ref, { count: count + 1, createdAt: snapshot.data()?.createdAt ?? new Date(now), expiresAt: new Date(freeDayEnd(now)) });
      return policy?{allowed:true,historyLimits:{historyMessages:policy.historyMessages,historyChars:policy.historyChars}}:true;
    });
  } catch (error) {
    // A contended reservation is not available capacity (same as the guest counter).
    if (error && typeof error === 'object' && 'code' in error && (error.code === 10 || error.code === 'ABORTED')) return false;
    throw error;
  }
}
