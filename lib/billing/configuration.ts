import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
export const billingConfigurationPath = (live?: boolean) =>
  `${SERVER_ROOT}/config/billing${live === undefined ? '' : live ? '_live' : '_test'}`;
/** Explicit scoped approval wins, including OFF/invalid. The legacy source is read-only fallback. */
export async function readBillingConfiguration(
  db: Firestore,
  live?: boolean,
  tx?: Transaction,
): Promise<Record<string, unknown> | undefined> {
  const read = (path: string) =>
    tx ? tx.get(db.doc(path)) : db.doc(path).get();
  if (typeof live === 'boolean') {
    const scoped = await read(billingConfigurationPath(live));
    if (scoped.exists) {
      const data = scoped.data();
      return data?.livemode === live ? data : undefined;
    }
  }
  const legacy = (await read(billingConfigurationPath())).data();
  return typeof live === 'boolean' &&
    typeof legacy?.livemode === 'boolean' &&
    legacy.livemode !== live
    ? undefined
    : legacy;
}
