import { billingSubscriptionPath } from '../billing/webhook.js';
import { billingApproved, paidRecordInMode, stripeConfig, stripeLive, stripeManagementConfig } from '../billing/stripe.js';
import { SERVER_ROOT } from '../server/admin.js';
import { referralMembership } from '../referral/membership.js';
import type { Firestore } from 'firebase-admin/firestore';
import { membershipFromRecord } from './model.js';
export const subscriptionPath = (uid: string) =>
  `camellia_users/${uid}/admin/subscription`;
export const shareQuotaPath = (uid: string) =>
  `camellia_users/${uid}/admin/partner_share_quota`;
export async function memberStatus(
  db: Firestore,
  uid: string,
  now = Date.now(),
  fetcher: typeof fetch = fetch,
) {
  const stripe = stripeConfig(process.env,true)??stripeManagementConfig();
  const production=process.env.VERCEL_ENV==='production';
  const [sub, billingData, billingConfig, sharingConfig] = await Promise.all([
    db.doc(subscriptionPath(uid)).get(),
    // With Stripe configured, a paid period from the other mode (a sandbox test) is not Plus.
    stripe ? production&&!stripeLive(stripe)?undefined:paidRecordInMode(db,uid,stripe,fetcher) : production?db.doc(billingSubscriptionPath(uid,true)).get().then(s=>s.data()):db.doc(billingSubscriptionPath(uid)).get().then(s=>s.data()),
    stripe ? db.doc(`${SERVER_ROOT}/config/billing`).get() : undefined,
    db.doc(`${SERVER_ROOT}/config/partner_sharing`).get(),
  ]);
  // Checkout opens only when Stripe keys are set AND the operator approved the same price for the webhook.
  const cfg = billingConfig?.data();
  const checkoutReady = billingApproved(cfg, stripe);
  // Owner decision: previews only until real billing is configured. Never infer readiness from a URL or client state.
  const legacy = membershipFromRecord(production&&sub.data()?.source==='verified_payment'&&sub.data()?.livemode!==true?undefined:sub.data(), now),
    paid = membershipFromRecord(
      billingData?.source === 'verified_payment' &&
        typeof billingData.periodStart === 'string' &&
        Date.parse(billingData.periodStart) <= now
        ? billingData
        : undefined,
      now,
    );
  // Personal record reset and future billing events do not erase an existing operator/legacy grant.
  const base =
    paid.plan === 'plus' &&
    (legacy.plan === 'free' ||
      Date.parse(paid.expiresAt!) >= Date.parse(legacy.expiresAt!))
      ? paid
      : legacy;
  const referral =
    base.plan === 'free' ? await referralMembership(db, uid, now) : undefined;
  // Existing sharing survives a paused purchase intake. A separate, explicitly approved switch
  // can stop new links; absence preserves the original approved billing launch condition.
  const sharing=sharingConfig.data();
  const sharingOpen=sharingConfig.exists
    ? sharing?.enabled===true&&sharing.approved===true&&typeof sharing.approvedBy==='string'&&sharing.approvedBy.length>0&&Number.isFinite(Date.parse(String(sharing.approvedAt)))
    : billingApproved(cfg,stripe?{...stripe,checkoutEnabled:true}:undefined);
  const plusNow = (referral?.plan ?? base.plan) === 'plus';
  return { ...base, ...referral, checkoutReady, sharingReady: sharingOpen && plusNow };
}
