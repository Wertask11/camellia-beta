/** Operator-only; never executed by builds. Validation is local; writes require an explicit Stripe mode. */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const raw = process.argv.slice(2),
  index = raw.indexOf('--mode');
let mode;
if (index >= 0) {
  if (
    index !== raw.length - 2 ||
    !['test', 'live', 'legacy'].includes(raw[index + 1])
  )
    throw new Error('INVALID_BILLING_MODE');
  mode = raw[index + 1];
  raw.splice(index, 2);
}
const [operation, file] = raw,
  usage =
    'Usage: node scripts/billing-config.mjs --validate <approved.json> | --approve <approved.json> --mode test|live | --show --mode test|live|legacy | --stop --mode test|live | --enable --mode test|live';
if (
  !['--validate', '--approve', '--show', '--stop', '--enable'].includes(
    operation,
  ) ||
  (['--validate', '--approve'].includes(operation)
    ? raw.length !== 2
    : raw.length !== 1) ||
  (operation !== '--validate' &&
    (!mode || (mode === 'legacy' && operation !== '--show')))
)
  throw new Error(usage);
const loader = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
});
try {
  const { approvedConversationPolicy } = await loader.ssrLoadModule(
    '/lib/membership/conversation-policy.ts',
  );
  const { approvedConversationOffer } = await loader.ssrLoadModule(
    '/lib/billing/conversation-contract.ts',
  );
  const { billingConfigurationPath, readBillingConfiguration } =
    await loader.ssrLoadModule('/lib/billing/configuration.ts');
  const { stripeConfig, stripeLive, billingApproved } =
    await loader.ssrLoadModule('/lib/billing/stripe.ts');
  let proposed;
  if (operation === '--validate' || operation === '--approve') {
    proposed = JSON.parse(readFileSync(file, 'utf8'));
    const allowed = [
      'approved',
      'enabled',
      'provider',
      'priceYen',
      'currency',
      'interval',
      'monthlyPriceId',
      'approvedBy',
      'approvedAt',
      'conversationPolicy',
      'livemode',
    ];
    if (
      !proposed ||
      typeof proposed !== 'object' ||
      Array.isArray(proposed) ||
      Object.keys(proposed).some((k) => !allowed.includes(k)) ||
      proposed.approved !== true ||
      proposed.provider !== 'stripe' ||
      proposed.priceYen !== 500 ||
      proposed.currency !== 'JPY' ||
      proposed.interval !== 'month' ||
      !/^price_[A-Za-z0-9]+$/.test(proposed.monthlyPriceId) ||
      typeof proposed.approvedBy !== 'string' ||
      !proposed.approvedBy.trim() ||
      !Number.isFinite(Date.parse(proposed.approvedAt)) ||
      Date.parse(proposed.approvedAt) > Date.now() ||
      !approvedConversationPolicy(proposed.conversationPolicy) ||
      (proposed.livemode !== undefined &&
        (typeof proposed.livemode !== 'boolean' ||
          (mode &&
            mode !== 'legacy' &&
            proposed.livemode !== (mode === 'live'))))
    )
      throw new Error('INVALID_APPROVED_BILLING_POLICY');
    proposed = {
      ...proposed,
      enabled: false,
      ...(mode && mode !== 'legacy' ? { livemode: mode === 'live' } : {}),
    };
    if (operation === '--validate')
      console.log(
        'VALID: approved conditions. No Firebase connection or write; approval keeps new intake OFF.',
      );
  }
  if (operation !== '--validate') {
    const { cert, initializeApp } = await import('firebase-admin/app'),
      { getFirestore } = await import('firebase-admin/firestore');
    const account = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null',
    );
    if (account?.project_id !== 'emusch-2a111')
      throw new Error('Expected Camellia project');
    const live = mode === 'legacy' ? undefined : mode === 'live',
      db = getFirestore(initializeApp({ credential: cert(account) })),
      ref = db.doc(billingConfigurationPath(live));
    if (operation === '--show')
      console.log({
        requestedMode: mode,
        configuration: (await readBillingConfiguration(db, live)) ?? null,
      });
    if (operation === '--stop') {
      // Additive migration only: freezing an inherited approved config keeps existing webhooks working.
      await db.runTransaction(async (tx) => {
        const existing = await readBillingConfiguration(db, live, tx);
        tx.set(ref, {
          ...existing,
          livemode: live,
          enabled: false,
          stoppedAt: new Date().toISOString(),
        });
      });
      console.log(
        mode,
        'new purchases stopped. Existing signed webhooks, paid rights and management remain available. Legacy/other mode untouched.',
      );
    }
    if (operation === '--approve') {
      await ref.set(proposed);
      console.log(
        mode,
        'approved conditions saved with intake OFF. Legacy/other mode untouched.',
      );
    }
    if (operation === '--enable') {
      const config = stripeConfig(process.env, true);
      if (!config || stripeLive(config) !== live)
        throw new Error('MATCHING_STRIPE_MODE_CONFIGURATION_REQUIRED');
      await db.runTransaction(async (tx) => {
        const [v, ai] = await Promise.all([
          readBillingConfiguration(db, live, tx),
          tx.get(db.doc('camellia_admin/release_phase1/config/ai_observation')),
        ]);
        if (
          !billingApproved(
            { ...v, enabled: true },
            { ...config, checkoutEnabled: true },
          ) ||
          !approvedConversationOffer(
            v,
            config.priceId,
            stripeLive(config),
            ai.data(),
          )
        )
          throw new Error('APPROVED_POLICY_AND_CURRENT_PRICING_REQUIRED');
        tx.set(ref, { ...v, livemode: live, enabled: true });
      });
      console.log(
        mode,
        'operator enabled new intake. Runtime environment flag and hosted mode match are also required.',
      );
    }
    await db.terminate();
  }
} finally {
  await loader.close();
}
