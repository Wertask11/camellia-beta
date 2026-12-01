/** Local emulator and signed synthetic Stripe API. No real purchase, credentials or account. */
import assert from 'node:assert/strict';
import { createHmac, createHash, randomUUID } from 'node:crypto';
import { createServer } from 'vite';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  initializeTestEnvironment,
  assertFails,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  fixtureConversationPolicy,
  fixtureAiObservation,
  fixtureOffer,
} from './fixtures/approved-plus-policy.mjs';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185');
const envKeys = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_PLUS_PRICE_ID',
  'CAMELLIA_APP_URL',
  'CAMELLIA_BILLING_ENABLED',
  'VERCEL_ENV',
];
const oldEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
Object.assign(process.env, {
  STRIPE_SECRET_KEY: 'sk_test_CONTRACT',
  STRIPE_WEBHOOK_SECRET: 'whsec_CONTRACT',
  STRIPE_PLUS_PRICE_ID: 'price_CONTRACT',
  CAMELLIA_APP_URL: 'https://local.invalid',
  CAMELLIA_BILLING_ENABLED: 'true',
  VERCEL_ENV: 'preview',
});
const app = initializeApp({ projectId: 'demo-camellia' }, 'plus-contract'),
  db = getFirestore(app),
  root = 'camellia_admin/release_phase1';
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  resolve: { alias: { '@': process.cwd() } },
  server: { middlewareMode: true, hmr: false },
});
const rules = await initializeTestEnvironment({
  projectId: 'demo-camellia',
  firestore: { host: '127.0.0.1', port: 8185 },
});
const cfgRef = db.doc(root + '/config/billing'),
  aiRef = db.doc(root + '/config/ai_observation'),
  oldCfg = await cfgRef.get(),
  oldAi = await aiRef.get();
const uid = 'contract-fixture-' + randomUUID(),
  other = uid + '-other',
  uids = [uid, other];
let checks = 0,
  clock = Date.now();
const now = clock,
  t = Math.floor(now / 1000);
const ok = (v, m) => {
  assert.ok(v, m);
  checks++;
};
const calls = [],
  sessions = new Map(),
  invoices = new Map(),
  subs = new Map();
const cfg = {
  secretKey: 'sk_test_CONTRACT',
  webhookSecret: 'whsec_CONTRACT',
  priceId: 'price_CONTRACT',
  appUrl: 'https://local.invalid',
  checkoutEnabled: true,
};
const auth = {
  getUser: async (id) => ({
    uid: id,
    metadata: { creationTime: '2026-11-01T00:00:00Z' },
  }),
};
const stripeFetch = async (url, request) => {
  calls.push({
    url,
    body: request.body,
    key: request.headers['Idempotency-Key'],
  });
  const params = new URLSearchParams(request.body),
    key = request.headers['Idempotency-Key'];
  let data;
  if (url.includes('/prices/'))
    data = {
      id: cfg.priceId,
      active: true,
      livemode: false,
      currency: 'jpy',
      unit_amount: 500,
      billing_scheme: 'per_unit',
      recurring: {
        interval: 'month',
        interval_count: 1,
        usage_type: 'licensed',
      },
    };
  else if (url.endsWith('/customers'))
    data = { id: 'cus_CONTRACT', livemode: false };
  else if (url.endsWith('/checkout/sessions')) {
    if (!sessions.has(key)) {
      const id = 'cs_CONTRACT' + sessions.size;
      sessions.set(key, {
        id,
        url: 'https://checkout.stripe.com/c/pay/' + id,
        status: 'open',
        mode: 'subscription',
        customer: params.get('customer'),
        livemode: false,
        metadata: {
          camellia: 'plus',
          camellia_contract: params.get('metadata[camellia_contract]'),
        },
      });
    }
    data = sessions.get(key);
  } else if (url.includes('/checkout/sessions?'))
    data = { data: [...sessions.values()].filter((s) => s.status === 'open') };
  else if (url.includes('/checkout/sessions/'))
    data = [...sessions.values()].find((s) => s.id === url.split('/').at(-1));
  else if (url.includes('/invoices?') || url.includes('/subscriptions?'))
    data = { data: [] };
  else if (url.includes('/invoices/'))
    data = invoices.get(url.split('/').at(-1));
  else if (url.includes('/subscriptions/'))
    data = subs.get(url.split('/').at(-1));
  else if (url.endsWith('/billing_portal/sessions'))
    data = { url: 'https://billing.stripe.com/p/session/CONTRACT' };
  if (!data) throw new Error('UNEXPECTED_FAKE_STRIPE_CALL ' + url);
  return { ok: true, status: 200, json: async () => structuredClone(data) };
};
try {
  const stripe = await server.ssrLoadModule('/lib/billing/stripe.ts'),
    contracts = await server.ssrLoadModule(
      '/lib/billing/conversation-contract.ts',
    );
  const { createBillingWebhook, billingSubscriptionPath } =
    await server.ssrLoadModule('/lib/billing/webhook.ts');
  const { memberStatus } = await server.ssrLoadModule(
    '/lib/membership/server.ts',
  );
  const { membershipFromResponse } = await server.ssrLoadModule(
    '/lib/membership/model.ts',
  );
  const { takeMemberFreeDaily } = await server.ssrLoadModule(
    '/lib/membership/ai-basic-limit.ts',
  );
  const config = {
    approved: true,
    enabled: true,
    provider: 'stripe',
    priceYen: 500,
    currency: 'JPY',
    interval: 'month',
    monthlyPriceId: cfg.priceId,
    approvedBy: 'LOCAL ONLY',
    approvedAt: new Date(now - 1000).toISOString(),
  };
  await cfgRef.set(config);
  await aiRef.set(fixtureAiObservation());
  await assert.rejects(
    stripe.startCheckout({ db, auth }, uid, cfg, stripeFetch, clock),
    { code: 'PLUS_POLICY_NOT_READY' },
  );
  ok(
    calls.length === 0,
    'missing business decision fails before any Stripe call',
  );
  await cfgRef.update({ conversationPolicy: fixtureConversationPolicy });
  const offerDigest = await fixtureOffer(server, db, cfg.priceId, false),
    deps = { db, auth, offerDigest };
  const status = await memberStatus(db, uid, clock, stripeFetch);
  ok(
    status.checkoutReady && status.conversationOffer.digest === offerDigest,
    'server publishes an approved quote',
  );
  ok(
    !JSON.stringify(status.conversationOffer).includes('approvedBy'),
    'operator identity not exposed',
  );
  ok(
    membershipFromResponse(status, clock).conversationOffer.digest ===
      offerDigest,
    'client retains the exact public quote',
  );
  await assert.rejects(
    stripe.startCheckout({ db, auth }, uid, cfg, stripeFetch, clock),
    { code: 'CONFIRMATION_REQUIRED' },
  );
  ok(
    calls.length === 0,
    'client without a confirmed quote cannot create payment',
  );
  const results = await Promise.all([
    stripe.startCheckout(deps, uid, cfg, stripeFetch, clock),
    stripe.startCheckout(deps, uid, cfg, stripeFetch, clock),
  ]);
  ok(
    results[0] === results[1] && sessions.size === 1,
    'parallel double tap reuses one provider session',
  );
  const session = [...sessions.values()][0],
    id = session.metadata.camellia_contract,
    ref = db.doc(contracts.contractPath(id, false)),
    original = (await ref.get()).data();
  await assertFails(
    getDoc(doc(rules.authenticatedContext(uid).firestore(), ref.path)),
  );
  checks++;
  await assertFails(
    setDoc(
      doc(rules.authenticatedContext(uid).firestore(), ref.path),
      { policy: { dailyLimit: 999 } },
      { merge: true },
    ),
  );
  checks++;
  ok(
    original.policy.dailyLimit === 32 && original.policy.historyMessages === 2,
    'immutable snapshot uses confirmed fixture conditions',
  );
  ok(
    original.offerDigest === offerDigest && original.sessionId === session.id,
    'consent linked to provider session',
  );
  const creation = new URLSearchParams(
    calls.find((c) => c.url.endsWith('/checkout/sessions')).body,
  );
  ok(
    creation.get('subscription_data[metadata][camellia_contract]') === id,
    'subscription carries the same private contract pointer',
  );
  await cfgRef.update({
    conversationPolicy: {
      ...fixtureConversationPolicy,
      version: 'CHANGED',
      dailyLimit: 99,
    },
  });
  await assert.rejects(
    stripe.startCheckout(deps, uid, cfg, stripeFetch, clock),
    { code: 'CONFIRMATION_REQUIRED' },
  );
  ok(
    (await ref.get()).data().policy.dailyLimit === 32,
    'new offer cannot rewrite previously confirmed terms',
  );
  const newDigest = await fixtureOffer(server, db, cfg.priceId, false);
  await assert.rejects(
    stripe.startCheckout(
      { ...deps, offerDigest: newDigest },
      uid,
      cfg,
      stripeFetch,
      clock,
    ),
    { code: 'BILLING_REVIEW_REQUIRED' },
  );
  ok(
    sessions.size === 1,
    'changed offer never creates a second pending subscription',
  );
  await cfgRef.update({ conversationPolicy: fixtureConversationPolicy });
  ok(
    (await stripe.startCheckout(deps, uid, cfg, stripeFetch, clock)) ===
      results[0],
    'unchanged quote resumes its existing verified session',
  );
  session.status = 'complete';
  session.subscription = 'sub_CONTRACT';
  subs.set('sub_CONTRACT', {
    id: 'sub_CONTRACT',
    customer: 'cus_CONTRACT',
    livemode: false,
    metadata: { camellia_contract: id },
  });
  const invoice = {
    id: 'in_CONTRACT',
    status: 'paid',
    livemode: false,
    customer: 'cus_CONTRACT',
    subscription: 'sub_CONTRACT',
    subscription_details: { metadata: { camellia_contract: id } },
    amount_paid: 500,
    currency: 'jpy',
    lines: {
      data: [
        {
          price: { id: cfg.priceId },
          period: { start: t, end: t + 30 * 86400 },
        },
      ],
    },
  };
  invoices.set(invoice.id, invoice);
  const handler = createBillingWebhook({
    adapter: stripe.createStripeAdapter(cfg, stripeFetch, () => clock),
    dependencies: () => ({ db, auth }),
    now: () => clock,
  });
  const send = async (eventId, inv = invoice) => {
    const sec = Math.floor(clock / 1000),
      raw = Buffer.from(
        JSON.stringify({
          id: eventId,
          type: 'invoice.paid',
          created: sec,
          livemode: false,
          data: { object: inv },
        }),
      );
    return handler(
      raw,
      `t=${sec},v1=${createHmac('sha256', cfg.webhookSecret).update(`${sec}.`).update(raw).digest('hex')}`,
    );
  };
  // A valid HMAC alone does not make an invoice paid: canonical Stripe state and hosted-session ownership are checked.
  session.subscription = 'sub_WRONG';
  ok(
    (await send('evt_WRONG_SESSION')).status === 503,
    'metadata moved to another subscription is refused',
  );
  session.subscription = 'sub_CONTRACT';
  const missing = {
    ...invoice,
    id: 'in_MISSING',
    subscription: undefined,
    subscription_details: undefined,
  };
  invoices.set(missing.id, missing);
  // This invoice has a post-intake period; it cannot fall through the legacy unlimited path.
  missing.lines = {
    data: [
      {
        price: { id: cfg.priceId },
        period: { start: t + 1, end: t + 30 * 86400 },
      },
    ],
  };
  invoices.set(missing.id, missing);
  ok(
    (await send('evt_MISSING_POINTER', missing)).status === 409,
    'new paid invoice without pointer is held, never grants unlimited access',
  );
  ok(
    !(await db.doc(billingSubscriptionPath(uid, false)).get()).exists,
    'invalid pointer creates no entitlement',
  );
  session.livemode = true;
  ok(
    (await send('evt_WRONG_SESSION_MODE')).status === 503,
    'test payment cannot bind to a live hosted session',
  );
  session.livemode = false;
  await ref.update({ 'policy.dailyLimit': 99 });
  ok(
    (await send('evt_CHANGED_SNAPSHOT')).status === 409,
    'tampering with snapshot numbers invalidates the confirmed digest',
  );
  await ref.update({ 'policy.dailyLimit': 32 });
  const originalOwner = original.uid;
  await ref.update({ uid: other });
  ok(
    (await send('evt_WRONG_OWNER')).status === 409,
    'private contract owner mismatch rejected',
  );
  await ref.update({ uid: originalOwner });
  await cfgRef.update({
    enabled: false,
    conversationPolicy: {
      ...fixtureConversationPolicy,
      version: 'CHANGED',
      dailyLimit: 99,
    },
  });
  ok(
    (await send('evt_CONTRACT_PAID')).status === 200,
    'paid webhook works after new purchase intake stopped',
  );
  const paid = (await db.doc(billingSubscriptionPath(uid, false)).get()).data();
  ok(
    paid.conversationPolicyRequired === true &&
      paid.conversationContractId === id &&
      paid.conversationPolicy.dailyLimit === 32,
    'verified payment receives the original immutable policy',
  );
  ok(
    (await ref.get()).data().subscriptionId === 'sub_CONTRACT',
    'contract bound once to the verified hosted subscription',
  );
  ok(
    (await send('evt_CONTRACT_PAID')).body.duplicate === true,
    'duplicate signed receipt has no second grant',
  );
  const member = await memberStatus(db, uid, clock, stripeFetch);
  ok(
    member.plan === 'plus' &&
      member.conversationPolicy.dailyLimit === 32 &&
      member.checkoutReady === false,
    'current offer changes do not replace paid terms',
  );
  ok(
    !JSON.stringify(member.conversationPolicy).includes('approvedBy'),
    'private approval does not leak into membership',
  );
  for (let i = 0; i < 32; i++)
    ok(
      Boolean(await takeMemberFreeDaily(db, uid, clock)),
      'paid request charged to one approved daily counter',
    );
  await assert.rejects(takeMemberFreeDaily(db, uid, clock), {
    code: 'PLUS_DAILY_LIMIT',
  });
  checks++;
  ok(
    (await stripe.openBillingPortal(db, uid, cfg, stripeFetch)) ===
      'https://billing.stripe.com/p/session/CONTRACT',
    'existing management survives intake stop',
  );
  // Deleting personal records does not delete the payment contract or management binding.
  await db.doc(`camellia_users/${uid}`).set({ personalDeleteInProgress: true });
  await db.doc(`camellia_users/${uid}`).delete();
  ok(
    (await ref.get()).exists,
    'payment snapshot survives personal-record reset',
  );
  ok(
    (await memberStatus(db, uid, clock, stripeFetch)).paid,
    'verified financial entitlement survives personal reset',
  );
  ok(
    (await stripe.openBillingPortal(db, uid, cfg, stripeFetch)) ===
      'https://billing.stripe.com/p/session/CONTRACT',
    'portal remains available after personal reset',
  );
  // Renewal is frozen to the old snapshot, not the new public offer.
  clock = now + 31 * 86400000;
  const renewal = {
    ...invoice,
    id: 'in_RENEWAL',
    subscription: undefined,
    subscription_details: undefined,
    parent: {
      subscription_details: {
        subscription: 'sub_CONTRACT',
        metadata: { camellia_contract: id },
      },
    },
    lines: {
      data: [
        {
          price: { id: cfg.priceId },
          period: { start: t + 30 * 86400, end: t + 60 * 86400 },
        },
      ],
    },
  };
  invoices.set(renewal.id, renewal);
  ok(
    (await send('evt_CONTRACT_RENEWAL', renewal)).status === 200,
    'canonical renewal works while intake is off',
  );
  ok(
    (await db.doc(billingSubscriptionPath(uid, false)).get()).data()
      .conversationPolicy.dailyLimit === 32,
    'renewal preserves exact contract policy',
  );
  ok(
    !contracts.validConversationContract(
      original,
      {
        id,
        uid,
        identityCreatedAt: original.identityCreatedAt,
        customerId: 'cus_CONTRACT',
        priceId: cfg.priceId,
        live: true,
      },
      clock,
    ),
    'test snapshot cannot authorize live entitlement',
  );
  console.log(
    `PASS ${checks} Plus contract assertions: approved quote → idempotent Checkout → canonical signed invoice → immutable contract → runtime quota, renewal and reset. Local synthetic Stripe only.`,
  );
} finally {
  if (oldCfg.exists) await cfgRef.set(oldCfg.data());
  else await cfgRef.delete();
  if (oldAi.exists) await aiRef.set(oldAi.data());
  else await aiRef.delete();
  for (const owner of uids)
    await db.recursiveDelete(db.doc(`camellia_users/${owner}`));
  for (const name of [
    'billing_test_conversation_contracts',
    'billing_test_customers',
    'billing_test_events',
    'billing_test_receipts',
    'billing_test_analytics_outbox',
  ]) {
    const snap = await db.collection(root + '/' + name).get();
    for (const doc of snap.docs) {
      const v = doc.data();
      if (
        v.uid === uid ||
        v.customerId === 'cus_CONTRACT' ||
        v.owner === createHash('sha256').update(uid).digest('hex') ||
        (v.id &&
          [...sessions.values()].some(
            (s) => s.metadata.camellia_contract === v.id,
          ))
      )
        await doc.ref.delete();
    }
  }
  const counters = await db.collection(root + '/member_free_chat_days').get();
  for (const row of counters.docs)
    if (row.id.startsWith(createHash('sha256').update(uid).digest('hex') + '-'))
      await row.ref.delete();
  await rules.cleanup();
  await server.close();
  await db.terminate();
  await deleteApp(app);
  for (const key of envKeys) {
    if (oldEnv[key] === undefined) delete process.env[key];
    else process.env[key] = oldEnv[key];
  }
}
