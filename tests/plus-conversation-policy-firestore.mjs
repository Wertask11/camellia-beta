/** Real local transactions, synthetic private billing records. No real customer, charge, grant or Gemini. */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createServer } from 'vite';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185');
const envKeys = [
    'STRIPE_SECRET_KEY',
    'STRIPE_PLUS_PRICE_ID',
    'STRIPE_WEBHOOK_SECRET',
    'CAMELLIA_BILLING_ENABLED',
    'VERCEL_ENV',
    'GEMINI_MODEL',
    'GEMINI_FALLBACK_MODEL',
  ],
  oldEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
for (const key of envKeys) delete process.env[key];
process.env.GEMINI_MODEL = 'primary';
process.env.GEMINI_FALLBACK_MODEL = 'fallback';
const app = initializeApp({ projectId: 'demo-camellia' }, 'plus-policy'),
  db = getFirestore(app),
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    server: { middlewareMode: true, hmr: false },
  }),
  root = 'camellia_admin/release_phase1',
  now = Date.parse('2026-12-01T14:59:59Z'),
  hash = (s) => createHash('sha256').update(s).digest('hex'),
  uids = [];
const cfgRef = db.doc(root + '/config/ai_observation'),
  oldCfg = await cfgRef.get();
let checks = 0;
const ok = (v, m) => {
  assert.ok(v, m);
  checks++;
};
try {
  const { takeMemberFreeDaily: take } = await server.ssrLoadModule(
      '/lib/membership/ai-basic-limit.ts',
    ),
    { memberStatus } = await server.ssrLoadModule('/lib/membership/server.ts'),
    { freeDay } = await server.ssrLoadModule('/lib/free/access.ts');
  const approved = {
      version: 'LOCAL_ONLY',
      dailyLimit: 32,
      historyMessages: 2,
      historyChars: 12,
      approvedBy: 'LOCAL POLICY OPERATOR',
      approvedAt: '2026-11-01T00:00:00Z',
    },
    price = {
      approved: true,
      currency: 'JPY',
      sourceUrl: 'https://local.invalid/pricing',
      checkedAt: '2026-11-01T00:00:00Z',
      validUntil: '2027-01-01T00:00:00Z',
      inputPerMillion: 1,
      outputPerMillion: 1,
      thinkingPerMillion: 1,
      cachedPerMillion: 0,
    };
  const config = {
    approved: true,
    paidExpansionApproved: true,
    approvedBy: 'LOCAL ONLY',
    approvedAt: '2026-11-01T00:00:00Z',
    pricing: { primary: price, fallback: price },
  };
  await cfgRef.set(config);
  const uid = (label) => {
    const value = 'plus-policy-' + label;
    uids.push(value);
    return value;
  };
  const seed = async (owner, extra = {}) =>
    db
      .doc(`camellia_users/${owner}/admin/billing_subscription`)
      .set({
        plan: 'plus',
        source: 'verified_payment',
        status: 'active',
        amount: 500,
        currency: 'JPY',
        paymentReceipt: 'LOCAL_ONLY',
        periodStart: '2026-11-01T00:00:00Z',
        expiresAt: '2027-01-01T00:00:00Z',
        conversationPolicyRequired: true,
        conversationContractId: randomUUID(),
        conversationPolicy: approved,
        ...extra,
      });
  const countRef = (owner, time = now) =>
    db.doc(`${root}/member_free_chat_days/${hash(owner)}-${freeDay(time)}`);
  const owner = uid('concurrent');
  await seed(owner);
  const races = await Promise.allSettled(
    Array.from({ length: 38 }, () => take(db, owner, now)),
  );
  ok(
    races.filter((x) => x.status === 'fulfilled' && x.value).length <= 32,
    'concurrent requests cannot overspend approved capacity',
  );
  for (
    let i = 0;
    i < 37 && (await countRef(owner).get()).data()?.count < 32;
    i++
  )
    await take(db, owner, now);
  ok(
    (await countRef(owner).get()).data().count === 32,
    'all accepted requests share one JST counter',
  );
  await assert.rejects(take(db, owner, now), { code: 'PLUS_DAILY_LIMIT' });
  checks++;
  ok(
    (await take(db, owner, Date.parse('2026-12-01T15:00:01Z'))).allowed ===
      true,
    'midnight JST begins a new counter without relying on TTL',
  );
  const beforePaid = uid('free-to-paid');
  for (let i = 0; i < 30; i++) await take(db, beforePaid, now);
  await seed(beforePaid);
  await take(db, beforePaid, now);
  await take(db, beforePaid, now);
  await assert.rejects(take(db, beforePaid, now), { code: 'PLUS_DAILY_LIMIT' });
  checks++;
  const missing = uid('missing-policy');
  await seed(missing);
  await db
    .doc(`camellia_users/${missing}/admin/billing_subscription`)
    .update({ conversationPolicy: FieldValue.delete() });
  for (let i = 0; i < 30; i++)
    ok(
      (await take(db, missing, now)) === true,
      'a missing new policy preserves each guaranteed basic request',
    );
  await assert.rejects(take(db, missing, now), {
    code: 'PLUS_POLICY_UNAVAILABLE',
  });
  checks++;
  ok(
    (await memberStatus(db, missing, now)).plan === 'plus',
    'policy failure does not erase the paid plan',
  );
  const stale = uid('stale-pricing');
  await seed(stale);
  await cfgRef.set({
    ...config,
    pricing: {
      primary: price,
      fallback: { ...price, validUntil: '2026-11-30T00:00:00Z' },
    },
  });
  for (let i = 0; i < 30; i++) await take(db, stale, now);
  await assert.rejects(take(db, stale, now), {
    code: 'PLUS_POLICY_UNAVAILABLE',
  });
  checks++;
  const free = uid('free-under-stop');
  for (let i = 0; i < 30; i++)
    ok(
      (await take(db, free, now)) === true,
      'invalid expansion prices never stop Free',
    );
  await assert.rejects(take(db, free, now), { code: 'FREE_DAILY_LIMIT' });
  checks++;
  const legacy = uid('legacy');
  await db
    .doc(`camellia_users/${legacy}/admin/subscription`)
    .set({
      plan: 'plus',
      source: 'operator_trial',
      status: 'trialing',
      expiresAt: '2027-01-01T00:00:00Z',
    });
  for (let i = 0; i < 35; i++)
    ok(
      (await take(db, legacy, now)) === true,
      'existing operator access is unchanged',
    );
  const overlapping = uid('overlap');
  await seed(overlapping);
  await db
    .doc(`camellia_users/${overlapping}/admin/subscription`)
    .set({
      plan: 'plus',
      source: 'operator_trial',
      status: 'trialing',
      expiresAt: new Date(now + 1000).toISOString(),
    });
  ok(
    (await take(db, overlapping, now)) === true,
    'buying a new contract does not shorten an existing operator grant',
  );
  await cfgRef.set(config);
  ok(
    (await take(db, overlapping, now + 2000)).allowed === true,
    'approved new policy applies after the prior grant ends',
  );
  const referral = uid('referral-overlap'),
    created = new Date(now - 1000).toISOString(),
    expiry = new Date(now - 1000 + 7 * 86400000).toISOString();
  await seed(referral);
  await db
    .doc(`camellia_users/${referral}/admin/referral_trial`)
    .set({
      source: 'referral_trial',
      plan: 'plus',
      status: 'trialing',
      grantId: hash(referral),
      expiresAt: expiry,
    });
  await db
    .doc(root + '/referral_grants/' + hash(referral))
    .set({
      uidHash: hash(referral),
      createdAt: created,
      expiresAt: expiry,
      revoked: false,
    });
  ok(
    (await take(db, referral, now)) === true,
    'existing seven-day referral access is not retroactively capped',
  );
  const visible = await memberStatus(db, owner, now);
  ok(
    visible.conversationPolicy.dailyLimit === 32 &&
      !JSON.stringify(visible).includes('LOCAL POLICY OPERATOR'),
    'only safe public policy fields leave the server',
  );
  const { createGeminiChatHandler } = await server.ssrLoadModule(
      '/lib/conversation/gemini-server.ts',
    ),
    flow = uid('handler');
  await seed(flow);
  let generations = 0;
  const handler = createGeminiChatHandler({
    env: { CAMELLIA_GEMINI_CHAT_ENABLED: 'true', GEMINI_API_KEY: 'LOCAL' },
    verifyToken: async () => ({ uid: flow }),
    getTodayMood: async () => undefined,
    limiter: { take: (owner) => take(db, owner, now) },
    generate: async (contents) => {
      generations++;
      assert.ok(
        contents.slice(0, -1).every((v) => v.parts[0].text.length <= 12),
      );
      return '一つずつ話してみよう。';
    },
  });
  for (let i = 0; i < 33; i++) {
    let status;
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer LOCAL' },
        body: {
          modelId: i % 2 ? 'yura' : 'lactone',
          message: '今日は話したい',
          history: [
            { role: 'user', text: 'a'.repeat(500) },
            { role: 'assistant', text: 'b'.repeat(500) },
          ],
        },
      },
      {
        setHeader() {},
        status(n) {
          status = n;
          return { json() {} };
        },
      },
    );
    assert.equal(status, i < 32 ? 200 : 429);
  }
  ok(
    generations === 32,
    'style switches share actual server-selected allowance and context',
  );
  console.log(
    JSON.stringify({
      checks,
      localTransactions: true,
      localHandler: true,
      realPayment: false,
      realProvider: false,
      productionChanged: false,
    }),
  );
} finally {
  if (oldCfg.exists) await cfgRef.set(oldCfg.data());
  else await cfgRef.delete();
  for (const owner of uids) {
    await db.recursiveDelete(db.doc('camellia_users/' + owner));
    await db.doc(root + '/referral_grants/' + hash(owner)).delete();
    for (const day of ['2026-12-01', '2026-12-02'])
      await db
        .doc(`${root}/member_free_chat_days/${hash(owner)}-${day}`)
        .delete();
  }
  await server.close();
  await db.terminate();
  await deleteApp(app);
  for (const key of envKeys) {
    if (oldEnv[key] === undefined) delete process.env[key];
    else process.env[key] = oldEnv[key];
  }
}
