/** Operator-only. Validation and dry-run never mutate Firebase. New intake remains OFF after approval. */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const args = process.argv.slice(2),
  [operation, file] = args;
const usage =
  'Usage: node scripts/billing-config.mjs --validate <approved.json> | --approve <approved.json> | --show | --stop | --enable';
if (
  !['--validate', '--approve', '--show', '--stop', '--enable'].includes(
    operation,
  ) ||
  (['--validate', '--approve'].includes(operation)
    ? args.length !== 2
    : args.length !== 1)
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
      !approvedConversationPolicy(proposed.conversationPolicy)
    )
      throw new Error('INVALID_APPROVED_BILLING_POLICY');
    proposed = { ...proposed, enabled: false };
    if (operation === '--validate') {
      console.log(
        'VALID: approved conditions. No Firebase connection or write; approval keeps new intake OFF.',
      );
      process.exitCode = 0;
    }
  }
  if (operation !== '--validate') {
    const { cert, initializeApp } = await import('firebase-admin/app'),
      { getFirestore } = await import('firebase-admin/firestore');
    const account = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null',
    );
    if (account?.project_id !== 'emusch-2a111')
      throw new Error('Expected Camellia project');
    const db = getFirestore(initializeApp({ credential: cert(account) })),
      ref = db.doc('camellia_admin/release_phase1/config/billing');
    if (operation === '--show')
      console.log((await ref.get()).data() ?? 'not configured');
    if (operation === '--stop') {
      await ref.set(
        { enabled: false, stoppedAt: new Date().toISOString() },
        { merge: true },
      );
      console.log(
        'New purchases stopped. Existing signed webhooks, paid rights and customer management remain available.',
      );
    }
    if (operation === '--approve') {
      await ref.set(proposed);
      console.log(
        'Approved conditions saved with intake OFF. Enable only after Preview acceptance and operator approval.',
      );
    }
    if (operation === '--enable') {
      const config = stripeConfig(process.env, true);
      if (!config) throw new Error('STRIPE_CONFIGURATION_REQUIRED');
      await db.runTransaction(async (tx) => {
        const [billing, ai] = await Promise.all([
          tx.get(ref),
          tx.get(db.doc('camellia_admin/release_phase1/config/ai_observation')),
        ]);
        const v = billing.data();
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
        tx.update(ref, { enabled: true });
      });
      console.log(
        'Operator enabled new intake. Runtime environment flag is also required.',
      );
    }
    await db.terminate();
  }
} finally {
  await loader.close();
}
