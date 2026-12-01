import {readBillingConfiguration} from './configuration.js';
import { approvedConversationOffer, contractPath, validConversationContract, validOfferDigest } from './conversation-contract.js';
import { randomUUID } from 'node:crypto';
import { billingAdminPath } from './scope.js';
import { SERVER_ROOT } from '../server/admin.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';
import { PLUS_PRICE_YEN } from '../membership/model.js';
import { billingCustomerPath, type BillingAdapter, type BillingEvent } from './webhook.js';

/**
 * Stripe connection for Camellia Plus (500 JPY / month).
 * Everything stays OFF unless CAMELLIA_BILLING_ENABLED=true and every key is set,
 * and the webhook additionally requires the operator-approved config/billing document.
 */
export const STRIPE_PROVIDER = 'stripe';
const API = 'https://api.stripe.com/v1';
export type StripeConfig = { secretKey: string; webhookSecret: string; priceId: string; appUrl: string; checkoutEnabled?: boolean };
type Env = Record<string, string | undefined>;

export function stripeConfig(env: Env = process.env, allowPaused = false): StripeConfig | undefined {
  const secretKey = env.STRIPE_SECRET_KEY ?? '',
    webhookSecret = env.STRIPE_WEBHOOK_SECRET ?? '',
    priceId = env.STRIPE_PLUS_PRICE_ID ?? '',
    appUrl = env.CAMELLIA_APP_URL ?? '';
  if (!allowPaused && env.CAMELLIA_BILLING_ENABLED !== 'true') return undefined;
  if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(secretKey)) return undefined;
  if (!/^whsec_[A-Za-z0-9]+$/.test(webhookSecret)) return undefined;
  if (!/^price_[A-Za-z0-9]+$/.test(priceId)) return undefined;
  try {
    const url = new URL(appUrl);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return undefined;
    return { secretKey, webhookSecret, priceId, appUrl: url.origin, checkoutEnabled:env.CAMELLIA_BILLING_ENABLED==='true' };
  } catch {
    return undefined;
  }
}

/** Existing payment management needs neither a working webhook secret nor an approved new-purchase price. */
export function stripeManagementConfig(env:Env=process.env):StripeConfig|undefined{
 const secretKey=env.STRIPE_SECRET_KEY??'';
 if(!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(secretKey)||env.VERCEL_ENV==='production'&&!/^(sk|rk)_live_/.test(secretKey))return;
 try{const url=new URL(env.CAMELLIA_APP_URL??'');if(url.protocol!=='https:'&&url.hostname!=='localhost')return;
 return {secretKey,appUrl:url.origin,webhookSecret:env.STRIPE_WEBHOOK_SECRET??'',priceId:env.STRIPE_PLUS_PRICE_ID??'',checkoutEnabled:false};}catch{return;}
}

/** Stripe-Signature: t=timestamp,v1=hex(hmac_sha256(secret, `${t}.${payload}`)). */
export function verifyStripeSignature(raw: Uint8Array, header: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000), toleranceSeconds = 300) {
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k, v]) => k === 'v1' && /^[a-f0-9]{64}$/.test(v ?? '')).map(([, v]) => Buffer.from(v!, 'hex'));
  if (!Number.isSafeInteger(t) || !signatures.length || Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = createHmac('sha256', secret).update(`${t}.`).update(raw).digest();
  return signatures.some((s) => s.length === expected.length && timingSafeEqual(s, expected));
}

type Obj = Record<string, unknown>;
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown) => (typeof v === 'string' ? v : typeof obj(v).id === 'string' ? (obj(v).id as string) : '');
const iso = (seconds: unknown) => {
  if (!Number.isSafeInteger(seconds)) throw new Error('INVALID_STRIPE_EVENT');
  return new Date((seconds as number) * 1000).toISOString();
};
/** Price and period of the first line. Supports both older (line.price) and newer (line.pricing) API shapes. */
function invoiceLine(invoice: Obj) {
  const line = obj((obj(invoice.lines).data as unknown[] | undefined)?.[0]);
  const priceId = str(line.price) || str(obj(obj(line.pricing).price_details).price);
  const period = obj(line.period);
  return { priceId, periodStart: iso(period.start), periodEnd: iso(period.end) };
}
function subscriptionPeriod(sub: Obj) {
  const item = obj((obj(sub.items).data as unknown[] | undefined)?.[0]);
  return {
    priceId: str(item.price),
    periodStart: iso(item.current_period_start ?? sub.current_period_start),
    periodEnd: iso(item.current_period_end ?? sub.current_period_end),
  };
}
export type Ignored = { ignored: true; type: string };
/**
 * Map a verified Stripe event to Camellia's normalized billing event. Unrelated
 * events are acknowledged and ignored so that Stripe does not retry them.
 */
export async function normalizeStripeEvent(event: Obj, fetchInvoice: (id: string) => Promise<Obj>): Promise<BillingEvent | Ignored> {
  const type = text(event.type),
    data = obj(obj(event.data).object),
    id = text(event.id),
    occurredAt = iso(event.created),
    livemode = event.livemode === true;
  const currency = (c: unknown) => {
    if (String(c).toLowerCase() !== 'jpy') throw new Error('INVALID_STRIPE_EVENT');
    return 'JPY' as const;
  };
  if (type === 'invoice.paid' || type === 'invoice.payment_failed') {
    const line = invoiceLine(data);
    return {
      id,
      kind: type === 'invoice.paid' ? 'paid' : 'payment_failed',
      customerId: str(data.customer),
      paymentReceipt: str(data),
      amount: Number(type === 'invoice.paid' ? data.amount_paid : data.amount_due),
      currency: currency(data.currency),
      occurredAt,
      livemode,
      ...line,
    };
  }
  if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
    const previous = obj(obj(event.data).previous_attributes);
    const cancelled = data.cancel_at_period_end === true && previous.cancel_at_period_end === false,
      resumed = data.cancel_at_period_end === false && previous.cancel_at_period_end === true;
    if (type === 'customer.subscription.updated' && !cancelled && !resumed) return { ignored: true, type };
    const period = subscriptionPeriod(data);
    return {
      id,
      kind: type === 'customer.subscription.deleted' ? 'expired' : cancelled ? 'cancel' : 'resume',
      customerId: str(data.customer),
      paymentReceipt: str(data.latest_invoice),
      amount: PLUS_PRICE_YEN,
      currency: currency(data.currency ?? 'jpy'),
      occurredAt,
      livemode,
      ...period,
    };
  }
  if (type === 'charge.refunded') {
    const invoiceId = str(data.invoice);
    // Newer API versions omit charge.invoice; such refunds are handled by the operator in Stripe.
    if (!invoiceId) return { ignored: true, type };
    const invoice = await fetchInvoice(invoiceId),
      line = invoiceLine(invoice);
    return {
      id,
      kind: 'refund',
      customerId: str(data.customer),
      paymentReceipt: invoiceId,
      amount: Number(data.amount),
      currency: currency(data.currency),
      occurredAt,
      livemode,
      refundedYen: Math.min(Number(data.amount_refunded), PLUS_PRICE_YEN),
      ...line,
    };
  }
  return { ignored: true, type };
}

async function stripeCall(config: Pick<StripeConfig, 'secretKey'>, path: string, params?: Record<string, string>, fetcher: typeof fetch = fetch, idempotencyKey?: string) {
  const response = await fetcher(`${API}${path}`, {
    method: params ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      'Stripe-Version': '2024-06-20',
      ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: params ? new URLSearchParams(params).toString() : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const body = obj(await response.json().catch(() => ({})));
  if (!response.ok) throw new StripeError(response.status, text(obj(body.error).code));
  return body;
}
class StripeError extends Error {
  constructor(readonly status: number, readonly stripeCode: string) {
    super(`STRIPE_${status}${stripeCode ? `_${stripeCode}` : ''}`.slice(0, 60));
  }
}
/** True for live keys (sk_live_/rk_live_). Test (sandbox) and live objects never mix. */
export const stripeLive = (config: Pick<StripeConfig, 'secretKey'>) => /^(sk|rk)_live_/.test(config.secretKey);
/**
 * Whether a stored Stripe record (customer binding or paid period) belongs to the current key's mode.
 * Records written before modes were stored (sandbox tests on 2026-11-26) are looked up once in Stripe:
 * an object the current key cannot see belongs to the other mode. The answer is saved on the record.
 * Returns undefined only when Stripe could not be asked; callers keep the record in that case.
 */
async function recordInMode(db: Firestore, uid:string, kind:'account'|'subscription', config:StripeConfig, fetcher:typeof fetch):Promise<Record<string,unknown>|undefined> {
  const live=stripeLive(config), scoped=db.doc(billingAdminPath(uid,kind,live));
  const existing=(await scoped.get()).data();
  if(existing){
    if(existing.livemode!==live)throw new CheckoutError(503,'BILLING_MODE_UNVERIFIED');
    return existing;
  }
  const legacyRef=db.doc(billingAdminPath(uid,kind)), old=(await legacyRef.get()).data();
  const field=kind==='account'?'customerId':'paymentReceipt', id=text(old?.[field]);
  if(!old || !id)return undefined;
  if(typeof old.livemode==='boolean' && old.livemode!==live)return undefined;
  if(typeof old.livemode!=='boolean'){
    let actual:Obj;
    try{actual=await stripeCall(config,`/${kind==='account'?'customers':'invoices'}/${encodeURIComponent(id)}`,undefined,fetcher);}
    catch(error){if(error instanceof StripeError && error.status===404)return undefined;throw error;}
    if(typeof actual.livemode!=='boolean')throw new CheckoutError(503,'BILLING_MODE_UNVERIFIED');
    if(actual.livemode!==live)return undefined;
  }
  // Additive copy only after verification; preserve the original and a concurrently-created scoped record.
  return db.runTransaction(async tx=>{
    const [current,target]=await Promise.all([tx.get(legacyRef),tx.get(scoped)]);
    if(target.exists)return target.data();
    if(current.data()?.[field]!==id)throw new CheckoutError(503,'BILLING_MODE_UNVERIFIED');
    const data:Record<string,unknown>={...current.data(),livemode:live}; tx.create(scoped,data);return data;
  });
}
export async function paidRecordInMode(db:Firestore,uid:string,config:StripeConfig,fetcher:typeof fetch=fetch){
  return recordInMode(db,uid,'subscription',config,fetcher);
}
async function customerInMode(db:Firestore,uid:string,config:StripeConfig,fetcher:typeof fetch){
  return text((await recordInMode(db,uid,'account',config,fetcher))?.customerId);
}

export function createStripeAdapter(config: StripeConfig, fetcher: typeof fetch = fetch, now = () => Date.now()): BillingAdapter {
  return {
    id: STRIPE_PROVIDER,
    async verifyConversationContract(contract,event){
      const pointer=event.conversationContract;
      if(!pointer||typeof contract.sessionId!=='string'||!/^cs_[A-Za-z0-9_]+$/.test(contract.sessionId))return false;
      const session=await stripeCall(config,`/checkout/sessions/${encodeURIComponent(contract.sessionId)}`,undefined,fetcher);
      return session.livemode===stripeLive(config)&&session.status==='complete'&&session.mode==='subscription'&&str(session.customer)===event.customerId&&str(session.subscription)===pointer.subscriptionId&&text(obj(session.metadata).camellia_contract)===pointer.id;
    },
    async verify(raw, signature) {
      if (!verifyStripeSignature(raw, signature, config.webhookSecret, Math.floor(now() / 1000))) throw new Error('INVALID_SIGNATURE');
      const event = obj(JSON.parse(Buffer.from(raw).toString('utf8')));
      if(typeof event.livemode!=='boolean')throw new Error('INVALID_STRIPE_EVENT');
      if (event.livemode !== stripeLive(config)) return {ignored:true,type:text(event.type)};
      let data=obj(obj(event.data).object);
      if(event.type==='charge.refunded' && !str(data.invoice) && str(data.payment_intent)){
        const intent=await stripeCall(config,`/payment_intents/${encodeURIComponent(str(data.payment_intent))}`,undefined,fetcher);
        if(intent.livemode!==stripeLive(config) || str(intent.customer)!==str(data.customer))throw new Error('INVALID_STRIPE_EVENT');
        if(str(intent.invoice)){data={...data,invoice:str(intent.invoice)};event.data={...obj(event.data),object:data};}
      }
      if (['invoice.paid','invoice.payment_failed'].includes(text(event.type))) {
        const ids=((obj(data.lines).data as unknown[]|undefined)??[]).map(value=>str(obj(value).price)||str(obj(obj(obj(value).pricing).price_details).price));
        if(!ids.includes(config.priceId))return {ignored:true,type:text(event.type)};
      }
      const canonicalInvoice=async(id:string)=>{const value=await stripeCall(config,`/invoices/${encodeURIComponent(id)}`,undefined,fetcher);if(value.livemode!==stripeLive(config))throw new Error('INVALID_STRIPE_EVENT');return value;};
      if(event.type==='invoice.paid'){
        const canonical=await canonicalInvoice(str(data));
        if(canonical.status!=='paid'||str(canonical.customer)!==str(data.customer))throw new Error('INVALID_STRIPE_EVENT');
        event.data={...obj(event.data),object:canonical};
      }
      const normalized = await normalizeStripeEvent(event,canonicalInvoice);
      if(!('ignored' in normalized)&&normalized.kind==='paid'){
        const invoice=obj(obj(event.data).object),details=obj(invoice.subscription_details),parent=obj(obj(invoice.parent).subscription_details);
        const subscriptionId=str(invoice.subscription)||str(parent.subscription);
        const invoiceContract=text(obj(details.metadata).camellia_contract)||text(obj(parent.metadata).camellia_contract);
        if(subscriptionId){
          const sub=await stripeCall(config,`/subscriptions/${encodeURIComponent(subscriptionId)}`,undefined,fetcher);
          if(sub.livemode!==stripeLive(config)||str(sub.customer)!==normalized.customerId||str(sub)!==subscriptionId)throw new Error('INVALID_STRIPE_EVENT');
          const contractId=text(obj(sub.metadata).camellia_contract)||invoiceContract;
          if(invoiceContract&&contractId!==invoiceContract)throw new Error('INVALID_STRIPE_EVENT');
          if(contractId)normalized.conversationContract={id:contractId,subscriptionId};
        }else if(invoiceContract)throw new Error('INVALID_STRIPE_EVENT');
      }
      // The Stripe account may also sell other products. Acknowledge their events without touching Camellia,
      // so Stripe never sees errors and never disables the endpoint.
      if (!('ignored' in normalized) && normalized.priceId !== config.priceId) return { ignored: true, type: text(event.type) };
      return normalized;
    },
  };
}

export const billingAccountPath = (uid: string, live?:boolean) => billingAdminPath(uid,'account',live);
export class CheckoutError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
/** Hosted Preview must never create a live purchase; management and signed existing events are separate. */
export function purchaseModeAllowed(config:unknown,env:Env=process.env){
  if(env.VERCEL_ENV!=='preview'&&env.VERCEL_ENV!=='production')return true;
  const key=config&&typeof config==='object'&&'secretKey' in config?config.secretKey:undefined;
  if(typeof key!=='string'||!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(key))return false;
  return env.VERCEL_ENV==='preview'?/^(sk|rk)_test_/.test(key):/^(sk|rk)_live_/.test(key);
}
/** The operator approval in config/billing (scripts/billing-config.mjs) for exactly this price. */
export function billingApproved(cfg: Record<string, unknown> | undefined, config: Pick<StripeConfig, 'priceId'|'checkoutEnabled'> | undefined) {
  return Boolean(
    config && purchaseModeAllowed(config) && config.checkoutEnabled!==false && cfg?.approved === true && cfg.enabled === true && cfg.provider === STRIPE_PROVIDER &&
      typeof cfg.approvedBy==='string' && cfg.approvedBy.length>0 && Number.isFinite(Date.parse(String(cfg.approvedAt))) && cfg.priceYen === PLUS_PRICE_YEN && cfg.currency === 'JPY' && cfg.interval === 'month' && cfg.monthlyPriceId === config.priceId,
  );
}
/** A paid period for this price that has not ended yet, from Stripe's own invoices (the webhook may still be on its way). */
function hasPaidPeriod(invoices: Obj, priceId: string, now: number) {
  return ((invoices.data as unknown[] | undefined) ?? []).some((value) => {
    try {
      const line = invoiceLine(obj(value));
      return line.priceId === priceId && Date.parse(line.periodEnd) > now;
    } catch {
      return false;
    }
  });
}
/**
 * Bind (or reuse) one Stripe customer for the verified Firebase user and open a
 * Checkout session for the approved monthly price. The browser never sends a UID or price.
 * Never opens a second subscription: someone who already pays (even before the webhook arrives)
 * gets ALREADY_PLUS, and an unfinished Checkout page is reused instead of creating another.
 */
export async function startCheckout(deps: { db: Firestore; auth: Pick<Auth, 'getUser'>; offerDigest?:string }, uid: string, config: StripeConfig, fetcher: typeof fetch = fetch, now = Date.now()) {
  const [billingCfg,observation]=await Promise.all([readBillingConfiguration(deps.db,stripeLive(config)),deps.db.doc(`${SERVER_ROOT}/config/ai_observation`).get()]);
  if(!billingApproved(billingCfg,config))throw new CheckoutError(503,'BILLING_NOT_READY');
  const approved=approvedConversationOffer(billingCfg,config.priceId,stripeLive(config),observation.data(),now);
  if(!approved)throw new CheckoutError(503,'PLUS_POLICY_NOT_READY');
  if(!validOfferDigest(deps.offerDigest)||deps.offerDigest!==approved.offer.digest)throw new CheckoutError(409,'CONFIRMATION_REQUIRED');
  const price=await stripeCall(config,`/prices/${encodeURIComponent(config.priceId)}`,undefined,fetcher);
  if(price.id!==config.priceId || price.active!==true || price.livemode!==stripeLive(config) || price.currency!=='jpy' || price.unit_amount!==PLUS_PRICE_YEN || obj(price.recurring).interval!=='month' || obj(price.recurring).interval_count!==1 || obj(price.recurring).usage_type==='metered' || price.billing_scheme!=='per_unit')throw new CheckoutError(503,'BILLING_PRICE_INVALID');
  const account = await deps.auth.getUser(uid),
    accountRef = deps.db.doc(billingAccountPath(uid,stripeLive(config)));
  const live = stripeLive(config);
  const [current, existingCustomer] = await Promise.all([paidRecordInMode(deps.db, uid, config, fetcher), customerInMode(deps.db, uid, config, fetcher)]);
  if (current?.source === 'verified_payment' && current.status === 'active' && Date.parse(String(current.expiresAt)) > now)
    throw new CheckoutError(409, 'ALREADY_PLUS');
  let customerId = existingCustomer;
  if (customerId) {
    const query = (path: string) => stripeCall(config, `${path}${path.includes('?') ? '&' : '?'}customer=${encodeURIComponent(customerId)}`, undefined, fetcher);
    const [open, paid, subscriptions] = await Promise.all([query('/checkout/sessions?status=open&limit=100'), query('/invoices?status=paid&limit=100'),query('/subscriptions?status=all&limit=100')]);
    if(open.has_more===true || paid.has_more===true || subscriptions.has_more===true)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    if(((subscriptions.data as unknown[]|undefined)??[]).some(value=>{const sub=obj(value);return !['canceled','incomplete_expired'].includes(text(sub.status)) && ((obj(sub.items).data as unknown[]|undefined)??[]).some(item=>str(obj(item).price)===config.priceId);}))throw new CheckoutError(409,'ALREADY_PLUS');
    if (hasPaidPeriod(paid, config.priceId, now)) throw new CheckoutError(409, 'ALREADY_PLUS');
    const reusable = ((open.data as unknown[] | undefined) ?? []).map(obj).find((s) => s.mode === 'subscription' && obj(s.metadata).camellia === 'plus' && text(s.url).startsWith('https://checkout.stripe.com/'));
    if (reusable) {
      const id=text(obj(reusable.metadata).camellia_contract);
      if(!id)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
      let contract:Record<string,unknown>|undefined;
      try{contract=(await deps.db.doc(contractPath(id,live)).get()).data();}catch{throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');}
      if(!validConversationContract(contract,{id,uid,identityCreatedAt:account.metadata.creationTime,customerId,priceId:config.priceId,live},now)||contract?.sessionId!==str(reusable)||contract.offerDigest!==deps.offerDigest||reusable.livemode!==live||str(reusable.customer)!==customerId)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
      return text(reusable.url);
    }
  }
  if (!customerId) {
    const customer = await stripeCall(config, '/customers', { 'metadata[camellia]': 'plus' }, fetcher, `camellia-customer-${live ? 'live' : 'test'}-${uid}`);
    customerId = str(customer);
    if (customer.livemode!==live || !/^cus_[A-Za-z0-9]+$/.test(customerId)) throw new CheckoutError(503, 'BILLING_UNAVAILABLE');
    const createdAt = new Date(now).toISOString();
    await deps.db.runTransaction(async (tx) => {
      const existing = (await tx.get(accountRef)).data();
      // Reuse a customer bound meanwhile in this mode; a customer from the other mode is replaced.
      if (existing?.customerId && existing.livemode === live) {
        customerId = text(existing.customerId);
        return;
      }
      tx.set(accountRef, { provider: STRIPE_PROVIDER, customerId, livemode: live, createdAt });
      tx.set(deps.db.doc(billingCustomerPath(STRIPE_PROVIDER, customerId,live)), {
        provider: STRIPE_PROVIDER,
        uid,
        identityCreatedAt: account.metadata.creationTime,
        createdAt,
      });
    });
  }
  const intentRef=deps.db.doc(billingAdminPath(uid,'checkout_intent',live));
  const previousIntent=(await intentRef.get()).data();
  let expiredIntent:string|undefined;
  if(previousIntent?.priceId===config.priceId && previousIntent.customerId===customerId && /^cs_[A-Za-z0-9_]+$/.test(text(previousIntent.sessionId))){
    const previousSession=await stripeCall(config,`/checkout/sessions/${encodeURIComponent(text(previousIntent.sessionId))}`,undefined,fetcher);
    if(previousSession.livemode!==live || str(previousSession.customer)!==customerId)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    if(previousSession.status==='complete')throw new CheckoutError(409,'ALREADY_PLUS');
    if(previousSession.status==='open' && text(previousSession.url).startsWith('https://checkout.stripe.com/')){
      const id=text(previousIntent.id);
      let contract:Record<string,unknown>|undefined;
      try{contract=(await deps.db.doc(contractPath(id,live)).get()).data();}catch{throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');}
      if(!validConversationContract(contract,{id,uid,identityCreatedAt:account.metadata.creationTime,customerId,priceId:config.priceId,live},now)||contract?.sessionId!==str(previousSession)||contract.offerDigest!==deps.offerDigest||text(obj(previousSession.metadata).camellia_contract)!==id)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
      return text(previousSession.url);
    }
    if(previousSession.status!=='expired')throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    expiredIntent=text(previousIntent.id);
  }
  const intent=await deps.db.runTransaction(async tx=>{
    const old=(await tx.get(intentRef)).data();
    const bindingRef=deps.db.doc(billingCustomerPath(STRIPE_PROVIDER,customerId,live));
    const binding=(await tx.get(bindingRef)).data();
    if(!binding||binding.uid!==uid||binding.identityCreatedAt!==account.metadata.creationTime)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    if(old && old.id!==expiredIntent && old.priceId===config.priceId && old.customerId===customerId && Number(old.expiresAt)>now){
      if(!validOfferDigest(old.offerDigest)||old.offerDigest!==deps.offerDigest)throw new CheckoutError(409,'CONFIRMATION_REQUIRED');
      const saved=(await tx.get(deps.db.doc(contractPath(text(old.id),live)))).data();
      if(!validConversationContract(saved,{id:text(old.id),uid,identityCreatedAt:account.metadata.creationTime,customerId,priceId:config.priceId,live},now))throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
      return old;
    }
    // A failed response is ambiguous. Never rotate a not-yet-confirmed session after a local timeout.
    if(old && old.id!==expiredIntent)throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    const id=randomUUID(),value={id,priceId:config.priceId,customerId,offerDigest:approved.offer.digest,expiresAt:now+24*3600000};
    tx.create(deps.db.doc(contractPath(id,live)),{id,uid,identityCreatedAt:account.metadata.creationTime,customerId,priceId:config.priceId,livemode:live,termsVersion:approved.offer.termsVersion,offerDigest:approved.offer.digest,policy:approved.policy,createdAt:new Date(now).toISOString()});
    tx.set(bindingRef,{conversationPolicyRequiredFrom:binding.conversationPolicyRequiredFrom??new Date(Math.floor(now/1000)*1000).toISOString()},{merge:true});
    tx.set(intentRef,value);return value;
  });
  const session = await stripeCall(config, '/checkout/sessions', {
    mode: 'subscription',
    customer: customerId,
    'line_items[0][price]': config.priceId,
    'line_items[0][quantity]': '1',
    'payment_method_types[0]':'card',
    'consent_collection[terms_of_service]':'required',
    'metadata[camellia]': 'plus',
    'metadata[camellia_contract]': text(intent.id),
    'subscription_data[metadata][camellia]': 'plus',
    'subscription_data[metadata][camellia_contract]': text(intent.id),
    locale: 'ja',
    success_url: `${config.appUrl}/?plus=success`,
    cancel_url: `${config.appUrl}/?plus=cancel`,
  }, fetcher, `camellia-checkout-${live?'live':'test'}-${uid}-${intent.id}`);
  const url = text(session.url);
  if (!url.startsWith('https://checkout.stripe.com/')||session.livemode!==live||session.mode!=='subscription'||str(session.customer)!==customerId||text(obj(session.metadata).camellia_contract)!==intent.id) throw new CheckoutError(503, 'BILLING_UNAVAILABLE');
  if(!/^cs_[A-Za-z0-9_]+$/.test(text(session.id)))throw new CheckoutError(503,'BILLING_UNAVAILABLE');
  await deps.db.runTransaction(async tx=>{
    const contractRef=deps.db.doc(contractPath(text(intent.id),live));
    const [latest,contract]=await Promise.all([tx.get(intentRef),tx.get(contractRef)]);
    if(latest.data()?.id!==intent.id||!contract.exists||contract.data()?.sessionId&&contract.data()?.sessionId!==text(session.id))throw new CheckoutError(503,'BILLING_REVIEW_REQUIRED');
    tx.update(contractRef,{sessionId:text(session.id)});tx.update(intentRef,{sessionId:text(session.id)});
  });
  return url;
}
/** Stripe's hosted page for cancelling the subscription or changing the card. */
export async function openBillingPortal(db: Firestore, uid: string, config: StripeConfig, fetcher: typeof fetch = fetch) {
  const customerId = await customerInMode(db, uid, config, fetcher);
  if (!customerId) throw new CheckoutError(404, 'NO_SUBSCRIPTION');
  const session = await stripeCall(config, '/billing_portal/sessions', { customer: customerId, return_url: `${config.appUrl}/` }, fetcher);
  const url = text(session.url);
  if (!url.startsWith('https://billing.stripe.com/')) throw new CheckoutError(503, 'BILLING_UNAVAILABLE');
  return url;
}

/** Read-only prerequisite for reviewed financial-record retention. Unknown/paginated results hold. */
export async function inspectBillingRetention(
  config: StripeConfig,
  customerId: string,
  fetcher: typeof fetch = fetch,
) {
  if (!/^cus_[A-Za-z0-9]+$/.test(customerId))
    throw new Error('INVALID_CUSTOMER');
  const live = stripeLive(config),
    customer = await stripeCall(
      config,
      `/customers/${encodeURIComponent(customerId)}`,
      undefined,
      fetcher,
    );
  if (
    customer.livemode !== live ||
    str(customer) !== customerId ||
    customer.deleted === true
  )
    return { verified: false, hasActive: true, reason: 'customer_unverified' };
  const lists = await Promise.all(
    [
      '/subscriptions?status=all',
      '/checkout/sessions?status=open',
      '/invoices?',
      '/charges?',
    ].map((path) =>
      stripeCall(
        config,
        `${path}${path.endsWith('?') ? '' : '&'}customer=${encodeURIComponent(customerId)}&limit=100`,
        undefined,
        fetcher,
      ),
    ),
  );
  if (lists.some((x) => x.has_more !== false || !Array.isArray(x.data)))
    return {
      verified: false,
      hasActive: true,
      reason: 'provider_history_incomplete',
    };
  const [subs, sessions, invoices, charges] = lists.map((x) =>
    (x.data as unknown[]).map(obj),
  );
  if (
    [...subs, ...sessions, ...invoices, ...charges].some(
      (x) => x.livemode !== live || str(x.customer) !== customerId,
    )
  )
    return {
      verified: false,
      hasActive: true,
      reason: 'provider_mode_unverified',
    };
  if (
    Number(customer.balance??0)!==0 || invoices.some(i=>!['paid','void'].includes(text(i.status))) ||
    sessions.length ||
    charges.some(
      (c) =>
        c.disputed === true ||
        !['succeeded', 'failed'].includes(text(c.status)),
    )
  )
    return {
      verified: false,
      hasActive: true,
      reason: 'open_or_unresolved_payment',
    };
  const hasActive = subs.some(
    (s) => !['canceled', 'incomplete_expired'].includes(text(s.status)),
  );
  const activity = [
    customer.created,
    ...subs.flatMap((s) => [s.created, s.ended_at, s.canceled_at]),
    ...charges.map((c) => c.created),
    ...invoices.flatMap(i=>[i.created,...Object.values(obj(i.status_transitions))]),
  ]
    .filter((v) => Number.isSafeInteger(v))
    .map(Number);
  if (!activity.length)
    return {
      verified: false,
      hasActive: true,
      reason: 'provider_dates_unknown',
    };
  const normalized = {customer,lists};
  return {
    verified: true,
    hasActive,
    latestActivity: Math.max(...activity) * 1000,
    fingerprint: createHmac('sha256', 'camellia-retention-state-v1')
      .update(JSON.stringify(normalized))
      .digest('hex'),
  };
}
