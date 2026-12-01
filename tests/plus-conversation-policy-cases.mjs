/** Local contract-policy/history/handler boundaries. No real plan, provider or payment. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const originalFetch = globalThis.fetch;
globalThis.__plusPolicyClientUser = {
  uid: 'LOCAL ONLY',
  isAnonymous: false,
  getIdToken: async () => 'LOCAL ONLY',
};
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
  plugins: [
    {
      name: 'isolated-policy-client-auth',
      enforce: 'pre',
      resolveId(id) {
        if (id.includes('schoolpark/firebase')) return '\0policy-client-auth';
      },
      load(id) {
        if (id === '\0policy-client-auth')
          return 'export const schoolParkAuth={get currentUser(){return globalThis.__plusPolicyClientUser;}};';
      },
    },
  ],
});
try {
  const policy = await server.ssrLoadModule(
      '/lib/membership/conversation-policy.ts',
    ),
    { paidExpansionReady } = await server.ssrLoadModule(
      '/lib/membership/paid-expansion.ts',
    ),
    { createGeminiChatHandler, sanitizeHistory } = await server.ssrLoadModule(
      '/lib/conversation/gemini-server.ts',
    );
  const now = Date.parse('2026-12-01T00:00:00Z'),
    approved = {
      approved: true,
      version: 'LOCAL_ONLY',
      dailyLimit: 32,
      historyMessages: 2,
      historyChars: 12,
      approvedBy: 'LOCAL OPERATOR',
      approvedAt: '2026-11-01T00:00:00Z',
    };
  assert.ok(policy.approvedConversationPolicy(approved, now));
  for (const bad of [
    undefined,
    {},
    [],
    { ...approved, approved: false },
    { ...approved, dailyLimit: 29 },
    { ...approved, dailyLimit: Infinity },
    { ...approved, dailyLimit: 100001 },
    { ...approved, historyMessages: 9 },
    { ...approved, historyMessages: -1 },
    { ...approved, historyChars: 0 },
    { ...approved, historyChars: 501 },
    { ...approved, approvedAt: '2026-12-02T00:00:00Z' },
    { ...approved, approvedAt: '2026-11-01' },
    { ...approved, approvedBy: '' },
    { ...approved, systemPrompt: 'CLIENT PRIVATE' },
    { ...approved, version: 'bad version' },
    Object.create(approved),
  ])
    assert.equal(policy.approvedConversationPolicy(bad, now), undefined);
  assert.equal(
    policy.storedConversationPolicy({ ...approved, approved: false }, now),
    undefined,
  );
  const publicValue = policy.publicConversationPolicy(approved);
  assert.deepEqual(publicValue, {
    version: 'LOCAL_ONLY',
    dailyLimit: 32,
    historyMessages: 2,
    historyChars: 12,
  });
  assert.ok(!JSON.stringify(publicValue).includes('OPERATOR'));
  assert.equal(
    policy.validConversationContractId('5a104c8e-809c-4524-a5db-c9b8813a686f'),
    true,
  );
  assert.equal(policy.validConversationContractId('arbitrary/path'), false);
  const history = [
    { role: 'user', text: 'a'.repeat(500) },
    { role: 'assistant', text: 'b'.repeat(500) },
    { role: 'user', text: 'c'.repeat(500) },
    { role: 'assistant', text: 'd'.repeat(500) },
  ];
  assert.deepEqual(
    policy.applyConversationHistory(history, {
      historyMessages: 0,
      historyChars: 12,
    }),
    [],
    'zero must never mean slice(-0), the whole thread',
  );
  assert.deepEqual(
    policy.applyConversationHistory(history, {
      historyMessages: 9,
      historyChars: 12,
    }),
    [],
    'invalid internal limits cannot widen privacy',
  );
  assert.deepEqual(
    policy.applyConversationHistory(history, {
      historyMessages: 1,
      historyChars: 12,
    }),
    [],
    'leading assistant-only fragments are omitted',
  );
  assert.ok(
    sanitizeHistory([
      { role: 'user', text: 'a'.repeat(500) },
      { role: 'user', text: 'b'.repeat(500) },
    ]).every((x) => x.text.length <= 500),
    'same-role merging also honors the existing 500-character privacy cap',
  );
  assert.equal(
    policy.limitConversationText('a'.repeat(499) + '😊', 500),
    'a'.repeat(499),
    'truncation must not create an orphan surrogate',
  );
  assert.deepEqual(
    policy.applyConversationHistory(
      [{ role: 'user', text: '😊', private: 'PRIVATE' }],
      { historyMessages: 1, historyChars: 1 },
    ),
    [],
  );
  assert.deepEqual(
    policy.applyConversationHistory(
      [{ role: 'user', text: 'a😊', private: 'PRIVATE' }],
      { historyMessages: 1, historyChars: 2 },
    ),
    [{ role: 'user', text: 'a' }],
    'history projection drops metadata as well as incomplete emoji',
  );
  const price = {
      approved: true,
      currency: 'JPY',
      sourceUrl: 'https://local.invalid/pricing',
      checkedAt: '2026-11-01T00:00:00Z',
      validUntil: '2027-01-01T00:00:00Z',
      inputPerMillion: 1,
      outputPerMillion: 1,
      thinkingPerMillion: 1,
      cachedPerMillion: 0,
    },
    config = {
      approved: true,
      paidExpansionApproved: true,
      approvedBy: 'LOCAL ONLY',
      approvedAt: '2026-11-01T00:00:00Z',
      pricing: { primary: price, fallback: price },
    },
    env = { GEMINI_MODEL: 'primary', GEMINI_FALLBACK_MODEL: 'fallback' };
  assert.ok(paidExpansionReady(config, now, env));
  for (const v of [
    {},
    { ...config, approved: false },
    { ...config, paidExpansionApproved: false },
    { ...config, approvedBy: '' },
    { ...config, pricing: { primary: price } },
    {
      ...config,
      pricing: {
        primary: price,
        fallback: { ...price, validUntil: '2026-11-30T00:00:00Z' },
      },
    },
    {
      ...config,
      pricing: { primary: price, fallback: { ...price, outputPerMillion: -1 } },
    },
  ])
    assert.equal(paidExpansionReady(v, now, env), false);
  const invoke = async ({
    modelId = 'yura',
    message = '今日は話したい',
    decision = {
      allowed: true,
      historyLimits: { historyMessages: 2, historyChars: 12 },
    },
    code,
  } = {}) => {
    let status,
      value,
      seen,
      takes = 0,
      generations = 0;
    const handler = createGeminiChatHandler({
      env: {
        CAMELLIA_GEMINI_CHAT_ENABLED: 'true',
        GEMINI_API_KEY: 'LOCAL ONLY',
      },
      verifyToken: async () => ({ uid: 'LOCAL ONLY' }),
      getTodayMood: async () => undefined,
      limiter: {
        take: async () => {
          takes++;
          if (code) throw { code };
          return decision;
        },
      },
      generate: async (contents) => {
        generations++;
        seen = contents;
        return '一つずつ話してみよう。';
      },
    });
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer LOCAL' },
        body: {
          message,
          modelId,
          history,
          conversationPolicy: { historyMessages: 9999, historyChars: 999999 },
        },
      },
      {
        setHeader() {},
        status(n) {
          status = n;
          return {
            json(v) {
              value = v;
            },
          };
        },
      },
    );
    return { status, value, seen, takes, generations };
  };
  for (const modelId of ['yura', 'lactone']) {
    const out = await invoke({ modelId });
    assert.equal(out.status, 200);
    assert.equal(out.seen.length, 3);
    assert.deepEqual(
      out.seen.slice(0, 2).map((x) => x.parts[0].text),
      ['c'.repeat(12), 'd'.repeat(12)],
    );
    assert.equal(
      (
        await invoke({
          modelId,
          decision: {
            allowed: true,
            historyLimits: { historyMessages: 0, historyChars: 12 },
          },
        })
      ).seen.length,
      1,
    );
    assert.equal(
      (await invoke({ modelId, code: 'PLUS_DAILY_LIMIT' })).value.category,
      'rate_limited',
    );
    assert.equal(
      (await invoke({ modelId, code: 'PLUS_POLICY_UNAVAILABLE' })).value
        .category,
      'provider_error',
    );
    const { requestGemini } = await server.ssrLoadModule(
      '/lib/conversation/client.ts',
    );
    for (const [code, category] of [
      ['PLUS_DAILY_LIMIT', 'plus_daily_limited'],
      ['PLUS_POLICY_UNAVAILABLE', 'plan_unavailable'],
    ]) {
      const out = await invoke({ modelId, code });
      globalThis.fetch = async () =>
        new Response(JSON.stringify(out.value), {
          status: out.status,
          headers: { 'Content-Type': 'application/json' },
        });
      await assert.rejects(
        requestGemini('今日は話したい', [], modelId, { batch: true }),
        (error) => error.category === category,
      );
    }
    globalThis.fetch = originalFetch;
    for (const message of [
      '死にたいです',
      '私うつ病？',
      '薬をやめてもいい？',
      '今すぐ相手を傷つける',
      '虐待を受けています',
      '息ができない',
    ]) {
      const safety = await invoke({
        modelId,
        message,
        code: 'PLUS_DAILY_LIMIT',
      });
      assert.equal(safety.status, 200);
      assert.equal(safety.value.safety, true);
      assert.equal(safety.takes, 0);
      assert.equal(safety.generations, 0);
    }
  }
  console.log(
    'PASS operator-only policy without defaults, privacy bounds/zero-history, current pricing for both models, server-only context selection, truthful plan/daily errors and common Safety before quota. Local fixtures only.',
  );
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.__plusPolicyClientUser;
  await server.close();
}
