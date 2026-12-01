/** Deliberate operator CLI. No default durations or inferred legal retention obligations. */
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
const args = process.argv.slice(2),
  [operation, file, approvedBy] = args;
if (
  !['--show', '--approve-json', '--pause', '--validate'].includes(operation) ||
  (['--show', '--pause'].includes(operation)
    ? args.length !== 1
    : args.length !== 3)
)
  throw new Error(
    'Usage: --show | --pause | --validate <policy.json> <reviewer> | --approve-json <policy.json> <approver>',
  );
if (
  ['--approve-json', '--pause'].includes(operation) &&
  process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED !== 'true'
)
  throw new Error('Explicit operator approval required');
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
});
try {
  let collections;
  if (['--validate', '--approve-json'].includes(operation)) {
    const { reviewedRetentionPolicies } = await server.ssrLoadModule(
      '/lib/server/retention-policy.ts',
    );
    collections = reviewedRetentionPolicies(
      JSON.parse(await readFile(file, 'utf8')),
      approvedBy,
    );
  }
  if (operation === '--validate')
    console.log(
      'VALID reviewed policy. No Firebase connection or write; no cleanup or schedule enabled.',
    );
  else {
    const { serverAdmin, SERVER_ROOT } = await server.ssrLoadModule(
      '/lib/server/admin.ts',
    );
    const ref = serverAdmin().db.doc(SERVER_ROOT + '/config/retention');
    if (operation === '--show')
      console.log(JSON.stringify((await ref.get()).data() ?? null));
    else if (operation === '--pause') {
      await ref.set({ paused: true }, { merge: true });
      console.log('Cleanup paused. No records deleted.');
    } else {
      await ref.set({ collections }, { merge: true });
      console.log(
        'Reviewed policies stored. No cleanup run or schedule enabled.',
      );
    }
  }
} finally {
  await server.close();
}
