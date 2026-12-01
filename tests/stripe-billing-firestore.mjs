import {fixtureConversationPolicy,fixtureAiObservation,fixtureOffer} from './fixtures/approved-plus-policy.mjs';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'vite';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185', 'Local demo emulator only');
Object.assign(process.env, { CAMELLIA_BILLING_ENABLED: 'true', STRIPE_SECRET_KEY: 'sk_test_LOCAL', STRIPE_WEBHOOK_SECRET: 'whsec_LOCAL', STRIPE_PLUS_PRICE_ID: 'price_LOCAL', CAMELLIA_APP_URL: 'https://camellia.example' });
const app = initializeApp({ projectId: 'demo-camellia' }, 'stripe-billing'), db = getFirestore(app);
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, hmr: false } });
try {
  const { stripeConfig, startCheckout, openBillingPortal, createStripeAdapter, billingAccountPath } = await server.ssrLoadModule('/lib/billing/stripe.ts');
  const { createBillingWebhook } = await server.ssrLoadModule('/lib/billing/webhook.ts');
  const { memberStatus } = await server.ssrLoadModule('/lib/membership/server.ts');
  const config = stripeConfig(), uid = 'stripe-local-owner', auth = { getUser: async (id) => ({ uid: id, metadata: { creationTime: '2026-11-01T00:00:00Z' } }) };
  const calls = [], stripeLists = { open: [], paid: [] };
  const fakeStripe = async (url, init) => {
    calls.push({ url, body: init.body ?? '', key: init.headers['Idempotency-Key'] });
    const json = url.includes('/prices/') ? {id:'price_LOCAL',active:true,livemode:false,currency:'jpy',unit_amount:500,billing_scheme:'per_unit',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}} : url.endsWith('/customers') ? { id: 'cus_LOCAL1',livemode:false } : url.endsWith('/checkout/sessions') ? {id:'cs_LOCAL',livemode:false,mode:'subscription',customer:'cus_LOCAL1',metadata:{camellia_contract:new URLSearchParams(init.body).get('metadata[camellia_contract]')}, url: 'https://checkout.stripe.com/c/pay/LOCAL' } : url.endsWith('/billing_portal/sessions') ? { url: 'https://billing.stripe.com/p/session/LOCAL' }
      : url.endsWith('/checkout/sessions/cs_LOCAL')?{id:'cs_LOCAL',customer:'cus_LOCAL1',livemode:false,status:'open',mode:'subscription',metadata:{camellia_contract:contractId},url:'https://checkout.stripe.com/c/pay/LOCAL'} : url.includes('/checkout/sessions?') ? { data: stripeLists.open } : url.includes('/invoices?') ? { data: stripeLists.paid } : url.includes('/subscriptions?') ? {data:[]} : url.endsWith('/invoices/in_LOCAL1') ? invoice : {};
    return { ok: true, status: 200, json: async () => json };
  };
  assert.equal((await memberStatus(db, uid)).checkoutReady, false, 'keys alone do not open checkout without operator approval');
  await db.doc('camellia_admin/release_phase1/config/billing').set({ approved: true, enabled: true, provider: 'stripe', priceYen: 500, currency: 'JPY', interval: 'month', conversationPolicy:fixtureConversationPolicy,monthlyPriceId: 'price_LOCAL', approvedBy: 'LOCAL OPERATOR', approvedAt: '2026-11-25T00:00:00Z' });
  await db.doc('camellia_admin/release_phase1/config/ai_observation').set(fixtureAiObservation());
  const offerDigest=await fixtureOffer(server,db,config.priceId,false),liveOfferDigest=await fixtureOffer(server,db,config.priceId,true);
  assert.equal((await memberStatus(db, uid)).checkoutReady, true);
  await assert.rejects(openBillingPortal(db, uid, config, fakeStripe), { code: 'NO_SUBSCRIPTION' });

  assert.equal(await startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe), 'https://checkout.stripe.com/c/pay/LOCAL');
  const session = new URLSearchParams(calls.find((c) => c.url.endsWith('/checkout/sessions')).body);
  assert.equal(session.get('customer'), 'cus_LOCAL1'); assert.equal(session.get('line_items[0][price]'), 'price_LOCAL'); assert.equal(session.get('mode'), 'subscription');
  assert.equal(session.get('metadata[camellia]'), 'plus');
  assert.match(calls.find((c) => c.url.endsWith('/checkout/sessions')).key, /^camellia-checkout-test-stripe-local-owner-[a-f0-9-]+$/, 'a double tap within a minute reuses the same Checkout session');
  const contractId=session.get('metadata[camellia_contract]');
  assert.ok(contractId,'new checkout carries its immutable contract pointer');
  await startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe);
  assert.equal(calls.filter((c) => c.url.endsWith('/customers')).length, 1, 'customer is reused');
  assert.ok(calls.some((c) => c.url.includes('/invoices?status=paid') && c.url.includes('customer=cus_LOCAL1')), 'paid invoices are checked before a new Checkout');
  stripeLists.open = [{ mode: 'subscription', metadata: { camellia: 'plus' }, url: 'https://checkout.stripe.com/c/pay/OPEN' }, { mode: 'payment', metadata: {}, url: 'https://checkout.stripe.com/c/pay/OTHER' }];
  await assert.rejects(startCheckout({db,auth,offerDigest},uid,config,fakeStripe),{code:'BILLING_REVIEW_REQUIRED'},'legacy open session without confirmed policy cannot silently become a new contract');
  stripeLists.open[0]={...stripeLists.open[0],id:'cs_LOCAL',customer:'cus_LOCAL1',livemode:false,metadata:{camellia:'plus',camellia_contract:contractId}};
  assert.equal(await startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe), 'https://checkout.stripe.com/c/pay/OPEN', 'an unfinished Camellia Checkout is reused, not duplicated');
  stripeLists.open = [];
  const nowSec = Math.floor(Date.now() / 1000);
  stripeLists.paid = [{ id: 'in_OTHER', lines: { data: [{ price: { id: 'price_OTHER_PRODUCT' }, period: { start: nowSec, end: nowSec + 86400 } }] } }];
  assert.ok((await startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe)).startsWith('https://checkout.stripe.com/'), 'other products on the account do not block Plus');
  stripeLists.paid = [{ id: 'in_EARLY', lines: { data: [{ price: { id: 'price_LOCAL' }, period: { start: nowSec, end: nowSec + 86400 } }] } }];
  await assert.rejects(startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe), { code: 'ALREADY_PLUS' }, 'paid in Stripe but webhook not yet arrived: no second subscription');
  stripeLists.paid = [];
  assert.equal((await db.doc(billingAccountPath(uid,false)).get()).data().customerId, 'cus_LOCAL1');

  const now = Date.parse('2026-11-25T00:00:00Z'), t = Math.floor(now / 1000);
  const handler = createBillingWebhook({ adapter: createStripeAdapter(config, fakeStripe, () => now), dependencies: () => ({ db, auth }), now: () => now });
  const send = (event) => { const raw = new TextEncoder().encode(JSON.stringify({livemode:false,...event})); return handler(raw, `t=${t},v1=${createHmac('sha256', 'whsec_LOCAL').update(`${t}.`).update(raw).digest('hex')}`); };
  const invoice = { status:'paid',livemode:false, id: 'in_LOCAL1', customer: 'cus_LOCAL1', amount_paid: 500, currency: 'jpy', lines: { data: [{ price: { id: 'price_LOCAL' }, period: { start: t, end: t + 30 * 86400 } }] } };
  assert.deepEqual((await send({ id: 'evt_ignored', type: 'customer.created', created: t, data: { object: {} } })).body, { accepted: true, ignored: true });
  assert.deepEqual((await send({ id: 'evt_other_price', type: 'invoice.paid', created: t, data: { object: { ...invoice, lines: { data: [{ price: { id: 'price_OTHER' }, period: { start: t, end: t + 100 } }] } } } })).body, { accepted: true, ignored: true }, 'other prices are ignored, never grant Plus');
  assert.equal((await memberStatus(db, uid, now + 1000)).plan, 'free');
  assert.equal((await send({ id: 'evt_paid', type: 'invoice.paid', created: t, data: { object: invoice } })).status, 200);
  let status = await memberStatus(db, uid, now + 1000);
  assert.equal(status.plan, 'plus'); assert.equal(status.paid, true);
  assert.equal((await send({ id: 'evt_paid', type: 'invoice.paid', created: t, data: { object: invoice } })).body.duplicate, true);
  assert.equal(await openBillingPortal(db, uid, config, fakeStripe), 'https://billing.stripe.com/p/session/LOCAL');
  await assert.rejects(startCheckout({ db, auth,offerDigest }, uid, config, fakeStripe, now + 1000), { code: 'ALREADY_PLUS' }, 'a paying member cannot start a second subscription');
  assert.equal(status.cancelAtPeriodEnd, false, 'renews by default');
  assert.equal(status.sharingReady, true, 'partner sharing opens with payments for Plus');
  const { PartnerShareService } = await server.ssrLoadModule('/lib/partner/service.ts');
  await db.doc(`camellia_users/${uid}`).set({ profile: 'LOCAL' });
  const shares = new PartnerShareService(db, () => now + 1000);
  const shared = await shares.create(uid, { kind: 'feeling', feelingId: 'listen', recipient: 'partner', timing: 'today', days: 1, consent: true });
  assert.equal(shared.token.length, 43, 'a Stripe-paid Plus member can create a share link');
  await assert.rejects(new PartnerShareService(db, () => now + 1000).create('stripe-local-free', { kind: 'feeling', feelingId: 'listen', recipient: 'partner', timing: 'today', days: 1, consent: true }), (e) => ['PROFILE_REQUIRED', 'PLUS_REQUIRED'].includes(e.code));
  assert.equal((await send({ id: 'evt_cancel', type: 'customer.subscription.updated', created: t, data: { object: { customer: 'cus_LOCAL1', latest_invoice: 'in_LOCAL1', currency: 'jpy', cancel_at_period_end: true, items: { data: [{ price: { id: 'price_LOCAL' }, current_period_start: t, current_period_end: t + 30 * 86400 }] } }, previous_attributes: { cancel_at_period_end: false } } })).status, 200);
  status = await memberStatus(db, uid, now + 1000);
  assert.equal(status.plan, 'plus', 'cancelling keeps the paid period');
  assert.equal(status.cancelAtPeriodEnd, true, 'a scheduled cancellation is not shown as auto-renew');
  const subUpdate = (id, cancel) => send({ id, type: 'customer.subscription.updated', created: t, data: { object: { customer: 'cus_LOCAL1', latest_invoice: 'in_LOCAL1', currency: 'jpy', cancel_at_period_end: cancel, items: { data: [{ price: { id: 'price_LOCAL' }, current_period_start: t, current_period_end: t + 30 * 86400 }] } }, previous_attributes: { cancel_at_period_end: !cancel } } });
  assert.equal((await subUpdate('evt_resume', false)).status, 200);
  assert.equal((await memberStatus(db, uid, now + 1000)).cancelAtPeriodEnd, false, 'undoing the cancellation shows renewal again');
  assert.equal((await memberStatus(db, uid, now + 31 * 86400000)).plan, 'free', 'Plus ends with the paid period');
  // Sandbox records must not count once live keys are in use (2026-11-26: a sandbox purchase showed as live Plus).
  const liveConfig = { ...config, secretKey: 'rk_live_LOCAL' }, liveCalls = [];
  const liveStripe = async (url, init) => {
    liveCalls.push({ url, body: init.body ?? '' });
    if (/\/(customers|invoices)\/(cus|in)_LOCAL1$/.test(url)) return { ok: false, status: 404, json: async () => ({ error: { code: 'resource_missing' } }) };
    const json = url.includes('/prices/') ? {id:'price_LOCAL',active:true,livemode:true,currency:'jpy',unit_amount:500,billing_scheme:'per_unit',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}} : url.endsWith('/customers') ? { id: 'cus_LIVE1', livemode: true } : url.endsWith('/checkout/sessions') ? {id:'cs_LIVE',livemode:true,mode:'subscription',customer:'cus_LIVE1',metadata:{camellia_contract:new URLSearchParams(init.body).get('metadata[camellia_contract]')}, url: 'https://checkout.stripe.com/c/pay/LIVE' } : url.endsWith('/billing_portal/sessions') ? { url: 'https://billing.stripe.com/p/session/LIVE' } : url.includes('?') ? { data: [] } : url.endsWith('/invoices/in_LIVE1') ? liveInvoice : { livemode: true };
    return { ok: true, status: 200, json: async () => json };
  };
  const { paidRecordInMode } = await server.ssrLoadModule('/lib/billing/stripe.ts');
  assert.equal(await paidRecordInMode(db, uid, liveConfig, liveStripe), undefined, 'a period recorded in test mode is not Plus with live keys');
  assert.ok(await paidRecordInMode(db, uid, config, liveStripe), 'still valid with test keys');
  // Existing unscoped records are not overwritten or assigned a guessed mode.
  const legacyUid='stripe-legacy-mode', legacyRef=db.doc(`camellia_users/${legacyUid}/admin/billing_subscription`);
  await legacyRef.set({source:'verified_payment',paymentReceipt:'in_LOCAL1',plan:'plus',expiresAt:'2026-12-25T00:00:00Z'});
  assert.equal(await paidRecordInMode(db,legacyUid,liveConfig,liveStripe),undefined);
  assert.equal((await legacyRef.get()).data().livemode,undefined,'legacy source remains untouched after a mode mismatch');
  await assert.rejects(openBillingPortal(db, uid, liveConfig, liveStripe), { code: 'NO_SUBSCRIPTION' }, 'a sandbox customer is never sent to live Stripe');
  assert.equal(await startCheckout({ db, auth,offerDigest:liveOfferDigest }, uid, liveConfig, liveStripe, now + 1000), 'https://checkout.stripe.com/c/pay/LIVE', 'the sandbox purchase does not block a real one');
  assert.equal(new URLSearchParams(liveCalls.filter((c) => c.url.endsWith('/checkout/sessions')).at(-1).body).get('customer'), 'cus_LIVE1', 'a separate live customer is used; the sandbox binding is preserved');
  assert.deepEqual((({ customerId, livemode }) => ({ customerId, livemode }))((await db.doc(billingAccountPath(uid,true)).get()).data()), { customerId: 'cus_LIVE1', livemode: true });
  assert.equal((await db.doc(billingAccountPath(uid,false)).get()).data().customerId,'cus_LOCAL1','switching to live never destroys test management');
  assert.equal(await openBillingPortal(db, uid, liveConfig, liveStripe), 'https://billing.stripe.com/p/session/LIVE');
  const liveHandler = createBillingWebhook({ adapter: createStripeAdapter(liveConfig, liveStripe, () => now), dependencies: () => ({ db, auth }), now: () => now });
  const liveInvoice = { ...invoice, livemode:true, id: 'in_LIVE1', customer: 'cus_LIVE1', lines: { data: [{ price: { id: 'price_LOCAL' }, period: { start: t, end: t + 20 * 86400 } }] } };
  const liveRaw = new TextEncoder().encode(JSON.stringify({ id: 'evt_live_paid', type: 'invoice.paid', created: t, livemode: true, data: { object: liveInvoice } }));
  assert.equal((await liveHandler(liveRaw, `t=${t},v1=${createHmac('sha256', 'whsec_LOCAL').update(`${t}.`).update(liveRaw).digest('hex')}`)).body.effect, 'paid_period_recorded', 'a longer sandbox period does not hide a real payment');
  const liveSub = (await db.doc(`camellia_users/${uid}/admin/billing_live_subscription`).get()).data();
  assert.equal(liveSub.paymentReceipt, 'in_LIVE1'); assert.equal(liveSub.livemode, true);
  const forged = new TextEncoder().encode(JSON.stringify({ id: 'evt_forged', type: 'invoice.paid', created: t, data: { object: { ...invoice, id: 'in_FORGED' } } }));
  assert.equal((await handler(forged, `t=${t},v1=${'0'.repeat(64)}`)).status, 400, 'unsigned event rejected');
  console.log('PASS Stripe on emulator: checkout waits for operator approval, one customer bound to the verified user, approved price only, signed invoice.paid grants Plus once, cancel keeps paid period, forged events rejected. Fake Stripe API only; no real payment.');
} finally {
  // Leave the shared emulator as found: later billing suites count these collections.
  const root = 'camellia_admin/release_phase1';
  for (const name of ['partner_shares', 'billing_analytics_outbox', 'billing_events', 'billing_receipts', 'billing_customers']) await db.recursiveDelete(db.collection(`${root}/${name}`));
  await db.doc(`${root}/config/billing`).delete(); await db.doc(`${root}/config/ai_observation`).delete(); await db.recursiveDelete(db.doc('camellia_users/stripe-local-owner'));
  await server.close(); await db.terminate(); await deleteApp(app);
}
