import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';
import {
  fixtureConversationPolicy,
  fixtureAiObservation,
} from './fixtures/approved-plus-policy.mjs';
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
});
try {
  const c = await server.ssrLoadModule('/lib/billing/conversation-contract.ts'),
    { validPurchaseConfirmation } = await server.ssrLoadModule(
      '/lib/billing/confirmation.ts',
    );
  const { membershipFromResponse } = await server.ssrLoadModule(
    '/lib/membership/model.ts',
  );
  const b = { conversationPolicy: fixtureConversationPolicy },
    ai = fixtureAiObservation(),
    x = c.approvedConversationOffer(b, 'price_LOCAL', false, ai),
    id = randomUUID();
  assert.ok(x);
  assert.deepEqual(Object.keys(x.offer).sort(), [
    'digest',
    'policy',
    'termsVersion',
  ]);
  assert.equal(x.offer.termsVersion, '2026-12-01');
  assert.ok(
    validPurchaseConfirmation({
      agreed: true,
      termsVersion: x.offer.termsVersion,
      offerDigest: x.offer.digest,
    }),
  );
  for (const v of [undefined, '', 'x'.repeat(64), 'A'.repeat(64)])
    assert.equal(
      validPurchaseConfirmation({
        agreed: true,
        termsVersion: x.offer.termsVersion,
        offerDigest: v,
      }),
      false,
    );
  for (const value of [
    undefined,
    {},
    {
      ...b,
      conversationPolicy: { ...fixtureConversationPolicy, approved: false },
    },
    {
      ...b,
      conversationPolicy: {
        ...fixtureConversationPolicy,
        dailyLimit: undefined,
      },
    },
  ])
    assert.equal(
      c.approvedConversationOffer(value, 'price_LOCAL', false, ai),
      undefined,
    );
  assert.equal(
    c.approvedConversationOffer(b, 'price_LOCAL', false, {
      ...ai,
      paidExpansionApproved: false,
    }),
    undefined,
  );
  for (const changed of [
    { ...x.offer.policy, dailyLimit: 33 },
    { ...x.offer.policy, historyMessages: 3 },
    { ...x.offer.policy, historyChars: 13 },
    { ...x.offer.policy, version: 'OTHER' },
  ])
    assert.notEqual(
      c.conversationOfferDigest(changed, 'price_LOCAL', false),
      x.offer.digest,
    );
  assert.notEqual(
    c.conversationOfferDigest(x.offer.policy, 'price_OTHER', false),
    x.offer.digest,
  );
  assert.notEqual(
    c.conversationOfferDigest(x.offer.policy, 'price_LOCAL', true),
    x.offer.digest,
  );
  const expected = {
    id,
    uid: 'LOCAL',
    identityCreatedAt: '2026-11-01T00:00:00Z',
    customerId: 'cus_LOCAL',
    priceId: 'price_LOCAL',
    live: false,
  };
  const stored = {
    ...expected,
    livemode: false,
    termsVersion: x.offer.termsVersion,
    offerDigest: x.offer.digest,
    policy: x.policy,
  };
  delete stored.live;
  assert.ok(c.validConversationContract(stored, expected));
  for (const changes of [
    { uid: 'OTHER' },
    { identityCreatedAt: '2026-11-02T00:00:00Z' },
    { customerId: 'cus_OTHER' },
    { livemode: true },
    { priceId: 'price_OTHER' },
    { offerDigest: 'a'.repeat(64) },
    { policy: { ...x.policy, dailyLimit: 99 } },
    { termsVersion: 'old' },
  ])
    assert.equal(
      c.validConversationContract({ ...stored, ...changes }, expected),
      undefined,
    );
  assert.throws(() => c.contractPath('../../private', false));
  const membership = membershipFromResponse({
    plan: 'free',
    priceYen: 500,
    paid: false,
    trial: false,
    checkoutReady: true,
    conversationOffer: {
      ...x.offer,
      privateText: 'DO NOT SEND',
      policy: { ...x.offer.policy, approvedBy: 'SECRET' },
    },
  });
  assert.equal(membership.conversationOffer.digest, x.offer.digest);
  assert.ok(!JSON.stringify(membership).includes('SECRET'));
  assert.ok(!JSON.stringify(membership).includes('DO NOT SEND'));
  const file = 'work/final-20261130/validate-billing-fixture.json';
  mkdirSync('work/final-20261130', { recursive: true });
  const cfg = {
    approved: true,
    enabled: true,
    provider: 'stripe',
    priceYen: 500,
    currency: 'JPY',
    interval: 'month',
    monthlyPriceId: 'price_LOCAL',
    approvedBy: 'LOCAL ONLY',
    approvedAt: '2026-11-01T00:00:00Z',
    conversationPolicy: fixtureConversationPolicy,
  };
  try {
    writeFileSync(file, JSON.stringify(cfg));
    let result = spawnSync(
      process.execPath,
      ['scripts/billing-config.mjs', '--validate', file],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /No Firebase connection or write/);
    let scoped = spawnSync(
      process.execPath,
      ['scripts/billing-config.mjs', '--validate', file, '--mode', 'test'],
      { encoding: 'utf8' },
    );
    assert.equal(scoped.status, 0, scoped.stderr);
    writeFileSync(file, JSON.stringify({ ...cfg, livemode: true }));
    scoped = spawnSync(
      process.execPath,
      ['scripts/billing-config.mjs', '--validate', file, '--mode', 'test'],
      { encoding: 'utf8' },
    );
    assert.notEqual(scoped.status, 0);
    assert.match(scoped.stderr, /INVALID_APPROVED_BILLING_POLICY/);
    scoped = spawnSync(
      process.execPath,
      ['scripts/billing-config.mjs', '--approve', file],
      { encoding: 'utf8' },
    );
    assert.notEqual(scoped.status, 0);
    assert.match(
      scoped.stderr,
      /Usage:/,
      'mutations without explicit mode fail before any Firebase connection',
    );
    writeFileSync(
      file,
      JSON.stringify({ ...cfg, conversationPolicy: undefined }),
    );
    result = spawnSync(
      process.execPath,
      ['scripts/billing-config.mjs', '--validate', file],
      { encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /INVALID_APPROVED_BILLING_POLICY/);
  } finally {
    rmSync(file, { force: true });
  }
  console.log(
    'PASS approved quote integrity, no defaults, explicit consent, immutable owner/mode/policy bindings and membership privacy. Fixtures only.',
  );
} finally {
  await server.close();
}
