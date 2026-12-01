import { createHash } from 'node:crypto';
import {
  approvedConversationPolicy,
  publicConversationPolicy,
  storedConversationPolicy,
  validConversationContractId,
  type ConversationPolicy,
  type PublicConversationPolicy,
} from '../membership/conversation-policy.js';
import { paidExpansionReady } from '../membership/paid-expansion.js';
import { BILLING_TERMS_VERSION } from './terms-version.js';
import { billingCollection } from './scope.js';
export type ConversationOffer = {
  digest: string;
  policy: PublicConversationPolicy;
  termsVersion: string;
};
export const contractPath = (id: string, live: boolean) => {
  if (!validConversationContractId(id)) throw new Error('INVALID_CONTRACT_ID');
  return `${billingCollection('conversation_contracts', live)}/${id}`;
};
export function conversationOfferDigest(
  policy: PublicConversationPolicy,
  priceId: string,
  live: boolean,
  termsVersion = BILLING_TERMS_VERSION,
) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        termsVersion,
        priceYen: 500,
        currency: 'JPY',
        interval: 'month',
        priceId,
        livemode: live,
        policy: publicConversationPolicy(policy),
      }),
    )
    .digest('hex');
}
/** New purchases only: never used to revoke an existing payment or legacy access. */
export function approvedConversationOffer(
  billing: Record<string, unknown> | undefined,
  priceId: string,
  live: boolean,
  observation: unknown,
  now = Date.now(),
): { offer: ConversationOffer; policy: ConversationPolicy } | undefined {
  const policy = approvedConversationPolicy(billing?.conversationPolicy, now);
  if (!policy || !paidExpansionReady(observation, now)) return;
  return {
    offer: {
      digest: conversationOfferDigest(policy, priceId, live),
      policy: publicConversationPolicy(policy)!,
      termsVersion: BILLING_TERMS_VERSION,
    },
    policy,
  };
}
export const validOfferDigest = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
/** Server-private evidence; the policy cannot be replaced when the operator changes the current offer. */
export function validConversationContract(
  value: Record<string, unknown> | undefined,
  expected: {
    id: string;
    uid: string;
    identityCreatedAt: string;
    customerId: string;
    priceId: string;
    live: boolean;
  },
  now = Date.now(),
) {
  if (
    !value ||
    value.id !== expected.id ||
    value.uid !== expected.uid ||
    value.identityCreatedAt !== expected.identityCreatedAt ||
    value.customerId !== expected.customerId ||
    value.priceId !== expected.priceId ||
    value.livemode !== expected.live ||
    !['2026-12-01'].includes(String(value.termsVersion)) ||
    !validOfferDigest(value.offerDigest)
  )
    return;
  const policy = storedConversationPolicy(value.policy, now);
  if (
    !policy ||
    conversationOfferDigest(
      policy,
      expected.priceId,
      expected.live,
      String(value.termsVersion),
    ) !== value.offerDigest
  )
    return;
  return policy;
}
