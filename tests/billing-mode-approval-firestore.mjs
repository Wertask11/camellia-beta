import {
  initializeTestEnvironment,
  assertFails,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
/** Actual local Firestore transactions + injected payment provider. No real Stripe or cloud config writes. */
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { createServer } from 'vite';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  fixtureConversationPolicy,
  fixtureAiObservation,
} from './fixtures/approved-plus-policy.mjs';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185');
const rules = await initializeTestEnvironment({
  projectId: 'demo-camellia',
  firestore: { host: '127.0.0.1', port: 8185 },
});
const envKeys = [
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_PLUS_PRICE_ID',
    'CAMELLIA_APP_URL',
    'CAMELLIA_BILLING_ENABLED',
    'VERCEL_ENV',
  ],
  oldEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
for (const k of envKeys) delete process.env[k];
const root = 'camellia_admin/release_phase1',
  app = initializeApp({ projectId: 'demo-camellia' }, 'mode-approval'),
  db = getFirestore(app),
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  });
const paths = ['billing', 'billing_test', 'billing_live', 'ai_observation'].map(
    (x) => root + '/config/' + x,
  ),
  before = await db.getAll(...paths.map((p) => db.doc(p))),
  owner = 'approval-' + randomUUID(),
  now = Date.now(),
  t = Math.floor(now / 1000);
let checks = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    checks++;
  },
  sessions = new Map(),
  uids = [];
const auth = {
  getUser: async (uid) => ({
    uid,
    metadata: { creationTime: '2026-11-01T00:00:00Z' },
  }),
};
const provider = async (url, request) => {
  const live = request.headers.Authorization.includes('_live_'),
    mode = live ? 'LIVE' : 'TEST',
    params = new URLSearchParams(request.body);
  let json;
  if (url.includes('/prices/'))
    json = {
      id: 'price_' + mode,
      active: true,
      livemode: live,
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
    json = { id: 'cus_' + mode, livemode: live };
  else if (url.endsWith('/checkout/sessions')) {
    const id = 'cs_' + mode;
    json = {
      id,
      livemode: live,
      customer: 'cus_' + mode,
      mode: 'subscription',
      metadata: {
        camellia_contract: params.get('metadata[camellia_contract]'),
      },
      url: 'https://checkout.stripe.com/c/pay/' + mode,
    };
    sessions.set(mode, json);
  } else if (url.includes('/checkout/sessions/cs_'))
    json = { ...sessions.get(mode), status: 'open' };
  else if (url.includes('?')) json = { data: [] };
  else if (url.endsWith('/billing_portal/sessions'))
    json = { url: 'https://billing.stripe.com/p/session/' + mode };
  else throw new Error('UNEXPECTED_FAKE_PROVIDER_CALL');
  return { ok: true, status: 200, json: async () => json };
};
try {
  const { readBillingConfiguration: read, billingConfigurationPath: path } =
    await server.ssrLoadModule('/lib/billing/configuration.ts');
  const stripe = await server.ssrLoadModule('/lib/billing/stripe.ts'),
    { approvedConversationOffer } = await server.ssrLoadModule(
      '/lib/billing/conversation-contract.ts',
    );
  const { createBillingWebhook, billingSubscriptionPath } =
      await server.ssrLoadModule('/lib/billing/webhook.ts'),
    { memberStatus } = await server.ssrLoadModule('/lib/membership/server.ts');
  const { takeMemberFreeDaily } = await server.ssrLoadModule(
    '/lib/membership/ai-basic-limit.ts',
  );
  const base = {
    approved: true,
    enabled: true,
    provider: 'stripe',
    priceYen: 500,
    currency: 'JPY',
    interval: 'month',
    approvedBy: 'LOCAL ONLY',
    approvedAt: '2026-11-01T00:00:00Z',
    conversationPolicy: fixtureConversationPolicy,
  };
  const legacy = { ...base, monthlyPriceId: 'price_LEGACY' };
  await db.doc(path()).set(legacy);
  await db.doc(root + '/config/ai_observation').set(fixtureAiObservation());
  const state = [];
  for (const live of [false, true]) {
    const mode = live ? 'LIVE' : 'TEST',
      uid = owner + '-' + mode;
    uids.push(uid);
    const approval = {
      ...base,
      livemode: live,
      monthlyPriceId: 'price_' + mode,
      conversationPolicy: live
        ? {
            ...fixtureConversationPolicy,
            version: 'LOCAL_LIVE',
            dailyLimit: 34,
            historyMessages: 3,
            historyChars: 14,
          }
        : fixtureConversationPolicy,
    };
    await db.doc(path(live)).set(approval);
    ok(
      (await read(db, live)).monthlyPriceId === 'price_' + mode,
      'explicit scoped price selected',
    );
    const config = {
      secretKey: 'sk_' + (live ? 'live' : 'test') + '_LOCAL',
      webhookSecret: 'whsec_LOCAL',
      priceId: 'price_' + mode,
      appUrl: 'https://local.invalid',
      checkoutEnabled: true,
    };
    const digest = approvedConversationOffer(
      approval,
      config.priceId,
      live,
      fixtureAiObservation(),
      now,
    ).offer.digest;
    ok(
      (
        await stripe.startCheckout(
          { db, auth, offerDigest: digest },
          uid,
          config,
          provider,
          now,
        )
      ).endsWith('/' + mode),
      'Checkout uses only the matching approval',
    );
    state.push({ live, mode, uid, config, digest });
  }
  await assertFails(
    getDoc(doc(rules.authenticatedContext(owner).firestore(), path(false))),
  );
  checks++;
  await assertFails(
    setDoc(
      doc(rules.authenticatedContext(owner).firestore(), path(true)),
      { enabled: true },
      { merge: true },
    ),
  );
  checks++;
  assert.deepEqual((await db.doc(path()).get()).data(), legacy);
  checks++;
  await db.doc(path(false)).update({ enabled: false });
  await assert.rejects(
    stripe.startCheckout(
      { db, auth, offerDigest: state[0].digest },
      state[0].uid,
      state[0].config,
      provider,
      now,
    ),
    { code: 'BILLING_NOT_READY' },
  );
  checks++;
  ok(
    (
      await stripe.startCheckout(
        { db, auth, offerDigest: state[1].digest },
        state[1].uid,
        state[1].config,
        provider,
        now,
      )
    ).endsWith('/LIVE'),
    'stopping test intake does not stop live intake',
  );
  for (const s of state) {
    const session = sessions.get(s.mode),
      event = {
        id: 'evt_' + s.mode,
        kind: 'paid',
        customerId: 'cus_' + s.mode,
        priceId: s.config.priceId,
        paymentReceipt: 'in_' + s.mode,
        amount: 500,
        currency: 'JPY',
        periodStart: new Date(t * 1000).toISOString(),
        periodEnd: new Date((t + 30 * 86400) * 1000).toISOString(),
        occurredAt: new Date(t * 1000).toISOString(),
        livemode: s.live,
        conversationContract: {
          id: session.metadata.camellia_contract,
          subscriptionId: 'sub_' + s.mode,
        },
      };
    const handler = createBillingWebhook({
      adapter: {
        id: 'stripe',
        verify: async () => event,
        verifyConversationContract: async (contract) =>
          contract.sessionId === session.id,
      },
      dependencies: () => ({ db, auth }),
      now: () => now,
    });
    ok(
      (await handler(new Uint8Array(), 'local')).status === 200,
      'scoped paid webhook works independently and after intake stop',
    );
    ok(
      (await db.doc(billingSubscriptionPath(s.uid, s.live)).get()).data()
        .conversationPolicyRequired === true,
      'matching immutable policy stored',
    );
  }
  Object.assign(process.env, {
    CAMELLIA_BILLING_ENABLED: 'true',
    CAMELLIA_APP_URL: 'https://local.invalid',
    STRIPE_WEBHOOK_SECRET: 'whsec_LOCAL',
    STRIPE_SECRET_KEY: 'sk_test_LOCAL',
    STRIPE_PLUS_PRICE_ID: 'price_TEST',
    VERCEL_ENV: 'production',
  });
  const liveOwner = state[1].uid,
    member = await memberStatus(db, liveOwner, now, provider);
  ok(
    member.billingMode === 'live' &&
      member.paid &&
      member.conversationPolicy.dailyLimit === 34 &&
      member.checkoutReady === false,
    'misconfigured Production test key cannot hide existing verified live rights or open purchases',
  );
  ok(
    stripe.stripeManagementConfig() === undefined,
    'Production test key cannot open a misleading sandbox management page',
  );
  const decision = await takeMemberFreeDaily(db, liveOwner, now);
  ok(
    decision.historyLimits.historyMessages === 3 &&
      decision.historyLimits.historyChars === 14,
    'production quota/context reads the verified live contract despite a wrong-mode key',
  );
  await db
    .doc(billingSubscriptionPath(liveOwner, true))
    .update({ livemode: false });
  ok(
    (await memberStatus(db, liveOwner, now, provider)).plan === 'free',
    'wrong-mode record in a live path never grants a paid right',
  );
  await db
    .doc(billingSubscriptionPath(liveOwner, true))
    .update({ livemode: true });
  delete process.env.VERCEL_ENV;
  await db.doc(path(false)).delete();
  await db.doc(path()).set({ ...legacy, monthlyPriceId: 'price_TEST' });
  ok(
    (await read(db, false)).monthlyPriceId === 'price_TEST',
    'legacy approvals retain read-only compatibility while migrating',
  );
  await db.doc(path(false)).set({ livemode: false, enabled: false });
  ok(
    (await read(db, false)).enabled === false &&
      (await read(db, false)).approved === undefined,
    'an explicit stopped mode never falls through to enabled legacy approval',
  );
  await db
    .doc(path(false))
    .set({ ...base, livemode: true, monthlyPriceId: 'price_TEST' });
  ok(
    (await read(db, false)) === undefined,
    'mismatched scoped mode fails closed',
  );
  ok(
    (await read(db, true)).monthlyPriceId === 'price_LIVE',
    'test configuration changes never replace live approval',
  );
  console.log(
    `PASS ${checks} mode approval assertions: simultaneous distinct prices, independent stop, scoped paid webhooks, immutable rights, legacy fallback, wrong-mode holds and Production live-right preservation. Emulator/injected adapter only; no real payment.`,
  );
} finally {
  for (let i = 0; i < paths.length; i++) {
    if (before[i].exists) await db.doc(paths[i]).set(before[i].data());
    else await db.doc(paths[i]).delete();
  }
  for (const uid of uids)
    await db.recursiveDelete(db.doc('camellia_users/' + uid));
  for (const live of [false, true])
    for (const name of [
      'customers',
      'conversation_contracts',
      'events',
      'receipts',
      'analytics_outbox',
    ]) {
      const snapshot = await db
        .collection(root + '/billing_' + (live ? 'live' : 'test') + '_' + name)
        .get();
      for (const doc of snapshot.docs) {
        const v = doc.data();
        if (
          uids.includes(v.uid) ||
          uids.some(
            (uid) => v.owner === createHash('sha256').update(uid).digest('hex'),
          ) ||
          ['cus_TEST', 'cus_LIVE'].includes(v.customerId)
        )
          await doc.ref.delete();
      }
    }
  for (const uid of uids) {
    const hash = createHash('sha256').update(uid).digest('hex');
    for (const doc of (
      await db.collection(root + '/member_free_chat_days').get()
    ).docs)
      if (doc.id.startsWith(hash + '-')) await doc.ref.delete();
  }
  await rules.cleanup();
  await server.close();
  await db.terminate();
  await deleteApp(app);
  for (const k of envKeys) {
    if (oldEnv[k] === undefined) delete process.env[k];
    else process.env[k] = oldEnv[k];
  }
}
