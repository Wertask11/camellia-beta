import {readBillingConfiguration} from './configuration.js';
import { contractPath, validConversationContract } from './conversation-contract.js';
import {validConversationContractId} from '../membership/conversation-policy.js';
import {analyticsEventDeployment} from '../analytics/deployment.js';
import { billingAnalyticsPreferencePath } from './analytics.js';
import { billingCollection, billingAdminPath } from './scope.js';
import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';
import { PLUS_PRICE_YEN } from '../membership/model.js';
export type BillingEvent = {
  id: string;
  kind: 'paid' | 'cancel' | 'resume' | 'expired' | 'refund' | 'payment_failed';
  customerId: string;
  priceId: string;
  paymentReceipt: string;
  amount: number;
  currency: 'JPY';
  periodStart: string;
  periodEnd: string;
  occurredAt: string;
  refundedYen?: number;
  /** Stripe's livemode: records from sandbox tests are never used with live keys. */
  livemode?: boolean;
  conversationContract?:{id:string;subscriptionId:string};
};
/** Selected processor must verify the raw signed payload and normalize canonical invoice/subscription state. */
export type BillingAdapter = {
  id: string;
  verifyConversationContract?:(contract:Record<string,unknown>,event:BillingEvent)=>Promise<boolean>;
  verify: (raw: Uint8Array, signature: string) => Promise<unknown>;
};
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
export const billingCustomerPath = (provider: string, id: string, live?: boolean) =>
  `${billingCollection('customers',live)}/${hash(`${provider}:${id}`)}`;
export const billingSubscriptionPath = (uid: string, live?: boolean) => billingAdminPath(uid,'subscription',live);
class BillingError extends Error {
  constructor(readonly status: number) {
    super('BILLING_UNAVAILABLE');
  }
}
function normalize(value: unknown): BillingEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new BillingError(400);
  const v = value as Record<string, unknown>;
  const allowed = [
    'id',
    'kind',
    'customerId',
    'priceId',
    'paymentReceipt',
    'amount',
    'currency',
    'periodStart',
    'periodEnd',
    'occurredAt',
    'refundedYen',
    'livemode',
    'conversationContract',
  ];
  if (
    Object.keys(v).some((k) => !allowed.includes(k)) ||
    !['id', 'customerId', 'priceId', 'paymentReceipt'].every(
      (k) =>
        typeof v[k] === 'string' &&
        /^[-a-zA-Z0-9_]{1,200}$/.test(v[k] as string),
    ) ||
    !['paid', 'cancel', 'resume', 'expired', 'refund', 'payment_failed'].includes(
      String(v.kind),
    ) ||
    v.currency !== 'JPY' ||
    !Number.isSafeInteger(v.amount) ||
    Number(v.amount) < 0 ||
    Number(v.amount) > 1000000 ||
    !['periodStart', 'periodEnd', 'occurredAt'].every(
      (k) =>
        typeof v[k] === 'string' && Number.isFinite(Date.parse(v[k] as string)),
    ) ||
    Date.parse(String(v.periodEnd)) <= Date.parse(String(v.periodStart))
  )
    throw new BillingError(400);
  if (
    v.kind === 'refund' &&
    (!Number.isSafeInteger(v.refundedYen) ||
      Number(v.refundedYen) < 0 ||
      Number(v.refundedYen) > PLUS_PRICE_YEN)
  )
    throw new BillingError(400);
  if (v.kind !== 'refund' && v.refundedYen !== undefined)
    throw new BillingError(400);
  if (v.livemode !== undefined && typeof v.livemode !== 'boolean')
    throw new BillingError(400);
  if(v.conversationContract!==undefined){
    const c=v.conversationContract as Record<string,unknown>;
    if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).some(k=>!['id','subscriptionId'].includes(k))||!validConversationContractId(c.id)||typeof c.subscriptionId!=='string'||!/^sub_[A-Za-z0-9]+$/.test(c.subscriptionId)||v.kind!=='paid'||typeof v.livemode!=='boolean')throw new BillingError(400);
  }
  return {
    ...(v.conversationContract?{conversationContract:v.conversationContract as BillingEvent['conversationContract']}:{}),
    id: String(v.id),
    kind: v.kind as BillingEvent['kind'],
    customerId: String(v.customerId),
    priceId: String(v.priceId),
    paymentReceipt: String(v.paymentReceipt),
    amount: Number(v.amount),
    currency: 'JPY',
    periodStart: new Date(String(v.periodStart)).toISOString(),
    periodEnd: new Date(String(v.periodEnd)).toISOString(),
    occurredAt: new Date(String(v.occurredAt)).toISOString(),
    ...(v.kind === 'refund' ? { refundedYen: Number(v.refundedYen) } : {}),
    ...(typeof v.livemode === 'boolean' ? { livemode: v.livemode } : {}),
  };
}
export function createBillingWebhook(options: {
  adapter?: BillingAdapter;
  dependencies: () => { db: Firestore; auth: Pick<Auth, 'getUser'> };
  now?: () => number;
}) {
  return async (raw: Uint8Array, signature: string) => {
    if (!options.adapter)
      return { status: 503, body: { error: 'BILLING_NOT_READY' } };
    try {
      if (raw.byteLength > 64000 || !signature || signature.length > 2000)
        throw new BillingError(400);
      let event: BillingEvent;
      try {
        const verified = await options.adapter.verify(raw, signature);
        // A verified event the service does not use (e.g. a Stripe event type outside Plus) is acknowledged, never stored.
        if (verified && typeof verified === 'object' && (verified as Record<string, unknown>).ignored === true)
          return { status: 200, body: { accepted: true, ignored: true } };
        event = normalize(verified);
      } catch(error) {
        const status=error&&typeof error==='object'&&'status' in error?Number(error.status):0;
        throw new BillingError(status>=500||error instanceof TypeError||error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)?503:400);
      }
      const provider = options.adapter.id;
      if (!/^[a-z0-9-]{1,60}$/.test(provider)) throw new BillingError(503);
      const { db, auth } = options.dependencies();
      const receiptPath=`${billingCollection('receipts',event.livemode)}/${hash(`${provider}:${event.paymentReceipt}`)}`;
      const finalized=(v:Record<string,unknown>|undefined)=>v?.kind==='financial_record'&&v.state==='finalized'&&v.targetHash===hash(receiptPath)&&v.livemode===event.livemode;
      const erased=(await db.doc(`camellia_admin/release_phase1/retention_tombstones/${hash(receiptPath)}`).get()).data();
      const historical=(v:Record<string,unknown>|undefined)=>{if(!finalized(v))return false;if(typeof v?.closedAt!=='string'||!Number.isFinite(Date.parse(v.closedAt))||Date.parse(event.occurredAt)>Date.parse(v.closedAt))throw new BillingError(409);return true;};
      if(historical(erased))return{status:200,body:{accepted:true,ignored:true,reason:'retention_finalized'}};
      const customer = await db
          .doc(billingCustomerPath(provider, event.customerId, event.livemode))
          .get(),
        binding = customer.data() ?? (await db.doc(billingCustomerPath(provider,event.customerId)).get()).data();
      if (
        !binding ||
        binding.provider !== provider ||
        typeof binding.uid !== 'string' ||
        !/^[^/\\]{1,128}$/.test(binding.uid) ||
        typeof binding.identityCreatedAt !== 'string'
      )
        throw new BillingError(409);
      const account = await auth.getUser(binding.uid);
      if (
        account.metadata.creationTime !== binding.identityCreatedAt &&
        Date.parse(account.metadata.creationTime) !==
          Date.parse(binding.identityCreatedAt)
      )
        throw new BillingError(409);
      const pointer=event.conversationContract;
      const contractRef=pointer&&typeof event.livemode==='boolean'?db.doc(contractPath(pointer.id,event.livemode)):undefined;
      const initialContract=(await contractRef?.get())?.data();
      if(pointer&&(!initialContract||!await options.adapter.verifyConversationContract?.(initialContract,event)))throw new BillingError(503);
      const owner = hash(binding.uid),
        eventRef = db.doc(
          `${billingCollection('events',event.livemode)}/${hash(`${provider}:${event.id}`)}`,
        ),
        invoiceRef = db.doc(
          `${billingCollection('receipts',event.livemode)}/${hash(`${provider}:${event.paymentReceipt}`)}`,
        ),
        subRef = db.doc(billingSubscriptionPath(binding.uid,event.livemode)),
        legacyRef = db.doc(`camellia_users/${binding.uid}/admin/subscription`),
        digest = hash(JSON.stringify(event)),
        now = options.now?.() ?? Date.now();
      const result = await db.runTransaction(async (tx) => {
        const [cfg, oldEvent, invoice, subscription, legacy, currentBinding, analyticsPreference, profile, contractSnapshot, retentionMarker] =
            await Promise.all([
              readBillingConfiguration(db,event.livemode,tx),
              tx.get(eventRef),
              tx.get(invoiceRef),
              tx.get(subRef),
              tx.get(legacyRef),
              tx.get(db.doc(billingCustomerPath(provider,event.customerId,event.livemode))),
              tx.get(db.doc(billingAnalyticsPreferencePath(binding.uid,event.livemode))),
              tx.get(db.doc(`camellia_users/${binding.uid}`)),
              contractRef?tx.get(contractRef):undefined,
              tx.get(db.doc(`camellia_admin/release_phase1/retention_tombstones/${hash(receiptPath)}`)),
            ]),
          config = cfg,
          receipt = invoice.data(),
          sub = subscription.data();
        if(historical(retentionMarker.data()))return{accepted:true,ignored:true,reason:'retention_finalized'};
        if (
          config?.approved !== true ||
          config.provider !== provider ||
          config.priceYen !== PLUS_PRICE_YEN ||
          config.currency !== 'JPY' ||
          config.interval !== 'month' ||
          typeof config.approvedBy !== 'string' ||
          !config.approvedBy ||
          typeof config.approvedAt!=='string' || !Number.isFinite(Date.parse(config.approvedAt)) ||
          typeof config.monthlyPriceId !== 'string' ||
          config.monthlyPriceId !== event.priceId
        )
          throw new BillingError(503);
        if (oldEvent.exists) {
          if (oldEvent.data()?.digest !== digest) throw new BillingError(409);
          return { accepted: true, duplicate: true };
        }
        if (receipt && receipt.owner !== owner) throw new BillingError(409);
        const attribution=currentBinding.data();
        const analyticsAllowed=event.livemode===true&&analyticsPreference.data()?.disabled===false&&attribution?.analyticsEnabled===true&&profile.exists&&profile.data()?.personalDeleteInProgress!==true&&profile.createTime?.toMillis()===attribution.analyticsProfileEpoch;
        const deploymentTags=analyticsEventDeployment({build_sha:process.env.VERCEL_GIT_COMMIT_SHA,deployment:process.env.VERCEL_ENV,release_version:process.env.VITE_RELEASE_VERSION??'beta'});
        let contractPolicy;
        const contract=contractSnapshot?.data();
        if(pointer){
          if(currentBinding.data()?.uid!==binding.uid||currentBinding.data()?.identityCreatedAt!==binding.identityCreatedAt)throw new BillingError(409);
          contractPolicy=validConversationContract(contract,{id:pointer.id,uid:binding.uid,identityCreatedAt:binding.identityCreatedAt,customerId:event.customerId,priceId:event.priceId,live:event.livemode!},now);
          if(!contractPolicy||contract?.sessionId!==initialContract?.sessionId||contract?.subscriptionId&&contract.subscriptionId!==pointer.subscriptionId)throw new BillingError(409);
          if(sub?.conversationPolicyRequired===true&&sub.conversationContractId!==pointer.id&&Date.parse(sub.expiresAt)>Date.parse(event.periodStart))throw new BillingError(409);
        }
        if(event.kind==='paid'&&!pointer){
          // After issuing a new policy-bound Checkout, a missing Stripe pointer cannot grant unlimited legacy Plus.
          const guard=currentBinding.data()?.conversationPolicyRequiredFrom??binding.conversationPolicyRequiredFrom;
          if(sub?.conversationPolicyRequired===true||typeof guard==='string'&&(Date.parse(event.periodStart)>=Date.parse(guard)||Date.parse(event.occurredAt)>=Date.parse(guard)))throw new BillingError(409);
        }
        let effect = 'recorded';
        if (event.kind === 'paid') {
          if (
            event.amount !== PLUS_PRICE_YEN ||
            Date.parse(event.periodEnd) <= Date.parse(event.occurredAt)
          )
            throw new BillingError(400);
          if (Number(receipt?.refundedYen ?? 0) >= PLUS_PRICE_YEN)
            effect = 'already_refunded';
          else if (
            sub &&
            // A period recorded in the other Stripe mode (a sandbox test) never hides a real payment.
            (event.livemode === undefined || sub.livemode === event.livemode) &&
            Date.parse(sub.expiresAt) > Date.parse(event.periodEnd)
          )
            effect = 'older_period';
          else {
            tx.set(
              invoiceRef,
              {
                owner,
                provider,
                amount: PLUS_PRICE_YEN,
                currency: 'JPY',
                periodStart: event.periodStart,
                periodEnd: event.periodEnd,
                refundedYen: receipt?.refundedYen ?? 0,
                verifiedAt: new Date(now).toISOString(),
                analyticsEnqueued: true,
              },
              { merge: true },
            );
            if (receipt?.analyticsEnqueued !== true)
              tx.create(
                db.doc(
                  `${billingCollection('analytics_outbox',event.livemode)}/${hash(`${provider}:${event.paymentReceipt}`)}`,
                ),
                {
                  event: sub?.source==='verified_payment'?'plus_renewed':'plus_complete',
                  ...(analyticsAllowed?{ownerUid:binding.uid,customerBindingId:currentBinding.id,profileEpoch:attribution!.analyticsProfileEpoch,consentId:attribution!.analyticsConsentId}:{}),
                  distinctId: analyticsAllowed?`camellia_${attribution!.analyticsProfileId}`:'',
                  insertId: randomUUID(),
                  properties: { ...deploymentTags,currency: 'JPY', amount: PLUS_PRICE_YEN, billing_kind: sub?.source==='verified_payment'?'renewal':'initial', environment: event.livemode===true?'production':event.livemode===false?'test':'unknown' },
                  timestamp: event.occurredAt,
                  status: event.livemode===undefined?'pending':analyticsAllowed?'pending':'suppressed',
                  createdAt: new Date(now),
                },
              );
            if(contractRef&&pointer)tx.update(contractRef,{subscriptionId:pointer.subscriptionId});
            tx.set(subRef, {
              ...(pointer&&contractPolicy?{conversationPolicyRequired:true,conversationContractId:pointer.id,conversationPolicy:contractPolicy}:{}),
              plan: 'plus',
              source: 'verified_payment',
              status: 'active',
              amount: PLUS_PRICE_YEN,
              currency: 'JPY',
              paymentReceipt: event.paymentReceipt,
              expiresAt: event.periodEnd,
              periodStart: event.periodStart,
              cancelAtPeriodEnd:
                sub?.paymentReceipt === event.paymentReceipt &&
                sub.cancelAtPeriodEnd === true,
              ...(event.livemode === undefined ? {} : { livemode: event.livemode }),
              verifiedAt: new Date(now).toISOString(),
            });
            effect = 'paid_period_recorded';
          }
        } else if (event.kind === 'refund') {
          const refundedYen = Math.max(
            Number(receipt?.refundedYen ?? 0),
            event.refundedYen!,
          );
          tx.set(
            invoiceRef,
            {
              owner,
              provider,
              refundedYen,
              refundReviewRequired:
                refundedYen > 0 && refundedYen < PLUS_PRICE_YEN,
            },
            { merge: true },
          );
          if (
            legacy.data()?.source === 'verified_payment' &&
            legacy.data()?.paymentReceipt === event.paymentReceipt &&
            refundedYen >= PLUS_PRICE_YEN
          )
            tx.update(legacyRef, { status: 'refunded' });
          if (
            sub?.paymentReceipt === event.paymentReceipt &&
            refundedYen >= PLUS_PRICE_YEN
          ) {
            tx.update(subRef, { status: 'refunded' });
            effect = 'current_payment_refunded';
          } else
            effect =
              refundedYen < PLUS_PRICE_YEN
                ? 'partial_refund_review'
                : 'other_payment_refunded';
        } else if (
          event.kind === 'cancel' &&
          sub?.paymentReceipt === event.paymentReceipt &&
          (!sub.lifecycleAt || Date.parse(sub.lifecycleAt) <= Date.parse(event.occurredAt))
        ) {
          tx.update(subRef, { cancelAtPeriodEnd: true, lifecycleAt:event.occurredAt });
          effect = 'paid_rights_preserved';
        } else if (
          event.kind === 'resume' &&
          sub?.paymentReceipt === event.paymentReceipt &&
          (!sub.lifecycleAt || Date.parse(sub.lifecycleAt) <= Date.parse(event.occurredAt))
        ) {
          // The member undid the cancellation in the portal: renewal continues.
          tx.update(subRef, { cancelAtPeriodEnd: false, lifecycleAt:event.occurredAt });
          effect = 'renewal_resumed';
        } else if (
          event.kind === 'expired' &&
          sub?.paymentReceipt === event.paymentReceipt &&
          Date.parse(sub.expiresAt) <= now
        ) {
          tx.update(subRef, { status: 'expired' });
          effect = 'expired';
        }
        if(analyticsAllowed && (event.kind==='cancel'||event.kind==='refund'&&Number(event.refundedYen)>Number(receipt?.refundedYen??0)))tx.create(db.doc(`${billingCollection('analytics_outbox',true)}/${hash(`${provider}:${event.id}`)}`),{event:event.kind==='cancel'?'plus_cancelled':'plus_refunded',ownerUid:binding.uid,customerBindingId:currentBinding.id,profileEpoch:attribution!.analyticsProfileEpoch,consentId:attribution!.analyticsConsentId,distinctId:`camellia_${attribution!.analyticsProfileId}`,insertId:randomUUID(),properties:{...deploymentTags,currency:'JPY',amount:event.kind==='cancel'?0:Math.max(0,Number(event.refundedYen)-Number(receipt?.refundedYen??0))},timestamp:event.occurredAt,status:'pending',createdAt:new Date(now)});
        // Failed renewal never grants Plus and never removes a still-paid period.
        tx.create(eventRef, {
          owner,
          provider,
          kind: event.kind,
          digest,
          effect,
          createdAt: new Date(now),
          occurredAt: event.occurredAt,
        });
        return { accepted: true, duplicate: false, effect };
      });
      return { status: 200, body: result };
    } catch (error) {
      console.warn('camellia_billing_webhook_unavailable', {
        status: error instanceof BillingError ? error.status : 503,
        stage: 'verification_or_storage',
      });
      return {
        status: error instanceof BillingError ? error.status : 503,
        body: { error: 'BILLING_UNAVAILABLE' },
      };
    }
  };
}
