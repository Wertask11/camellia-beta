/** Dry-run default. No scheduler, no Stripe deletion or cancellation. */
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
const [file, reviewer, ...args] = process.argv.slice(2),
  apply = args.includes('--apply'),
  digest = args.find((a) => a.startsWith('--digest='))?.slice(9);
if (
  !file ||
  !reviewer?.trim() ||
  args.some((a) => a !== '--apply' && !a.startsWith('--digest='))
)
  throw new Error(
    'Usage: financial-retention.mjs <reviewed.json> <reviewer> [--apply --digest=...]',
  );
if (apply && process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED !== 'true')
  throw new Error('Explicit operator approval required');
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
});
try {
  const { serverAdmin } = await server.ssrLoadModule('/lib/server/admin.ts');
  const { financialRetention } = await server.ssrLoadModule(
    '/lib/server/financial-retention.ts',
  );
  const { stripeManagementConfig, stripeLive, inspectBillingRetention } =
    await server.ssrLoadModule('/lib/billing/stripe.ts');
  const config = stripeManagementConfig();
  const result = await financialRetention(
    serverAdmin().db,
    JSON.parse(await readFile(file, 'utf8')),
    {
      apply,
      approvedDigest: digest,
      approvedBy: reviewer,
      verify: async (customer, live) => {
        if (!config || stripeLive(config) !== live)
          return {
            verified: false,
            hasActive: true,
            reason: 'matching_stripe_mode_required',
          };
        return inspectBillingRetention(config, customer);
      },
    },
  );
  console.log(JSON.stringify(result));
} finally {
  await server.close();
}
