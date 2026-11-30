import { FieldPath, type Firestore } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import { SERVER_ROOT } from './admin.js';
/** Fixed operational collections only. Never a user-supplied Firestore path or personal archive. */
export const EXPIRY_COLLECTIONS = [
  'free_chat_days',
  'member_free_chat_days',
  'rate_windows',
  'billing_rate_windows',
  'partner_rate_windows',
  'place_rate_windows',
  'referral_rate_windows',
  'referral_intents',
  'place_metric_receipts',
  'ai_usage_receipts',
  'ai_request_receipts',
  'partner_shares',
  'notification_deliveries',
  'referral_codes',
  'referral_grants',
  'place_audit',
  'place_scope_audit',
  'billing_live_analytics_outbox',
  'billing_test_analytics_outbox',
] as const;
const millis = (v: unknown) =>
  v instanceof Date
    ? v.getTime()
    : typeof v === 'string'
      ? Date.parse(v)
      : v &&
          typeof v === 'object' &&
          'toMillis' in v &&
          typeof v.toMillis === 'function'
        ? v.toMillis()
        : NaN;
export async function expiryCleanup(
  db: Firestore,
  collection: string,
  options: {
    apply?: boolean;
    approvedDigest?: string;
    now?: number;
    after?: { expiresAt: string; id: string };
  } = {},
) {
  if (!(EXPIRY_COLLECTIONS as readonly string[]).includes(collection))
    throw new Error('RETENTION_COLLECTION_NOT_ALLOWED');
  if (
    options.after &&
    (!Number.isFinite(Date.parse(options.after.expiresAt)) ||
      !/^[-a-zA-Z0-9_]{1,200}$/.test(options.after.id))
  )
    throw new Error('INVALID_RETENTION_CURSOR');
  return db.runTransaction(async (tx) => {
    const configuration = (await tx.get(db.doc(`${SERVER_ROOT}/config/retention`))).data();
    if (configuration?.paused === true) throw new Error('RETENTION_PAUSED');
    const policy = configuration?.collections?.[collection];
    if (
      policy?.approved !== true ||
      !Number.isSafeInteger(policy.retentionMs) ||
      policy.retentionMs <= 0 ||
      typeof policy.approvedBy !== 'string' ||
      !policy.approvedBy ||
      typeof policy.approvedAt !== 'string' ||
      !Number.isFinite(Date.parse(policy.approvedAt))
    )
      throw new Error('RETENTION_NOT_APPROVED');
    const now = options.now ?? Date.now(),
      anchor=policy.anchor==='createdAt'?'createdAt':'expiresAt',
      asExpiry = (v: string) =>
        (['partner_shares','referral_grants','place_audit','place_scope_audit'].includes(collection)||collection==='referral_codes'&&anchor==='createdAt') ? v : new Date(v);
    let query = db
      .collection(`${SERVER_ROOT}/${collection}`)
      .where(anchor, '<=', asExpiry(new Date(now-policy.retentionMs).toISOString()))
      .orderBy(anchor)
      .orderBy(FieldPath.documentId())
      .limit(100);
    if (options.after)
      query = query.startAfter(
        asExpiry(options.after.expiresAt),
        options.after.id,
      );
    const records = await tx.get(query),
      eligible = records.docs.filter((d) => {
        const value = d.data();
        // The approved interval begins AFTER expiry. Unresolved provider outcomes are evidence, not garbage.
        if (!Number.isFinite(millis(value.createdAt))) return false;
        if(['place_audit','place_scope_audit','referral_grants'].includes(collection)&&value.reviewedClosed!==true)return false;
        if(collection==='referral_grants'){const reserved=Number(value.reservedYen??0),released=Number(value.budgetReleasedYen??0);if(!Number.isSafeInteger(reserved)||!Number.isSafeInteger(released)||released<0||released>reserved||Number(value.aiReservedYen??0)>0||reserved-released>0)return false;}
        if(collection==='referral_codes' && value.revoked!==true)return false;
        if(collection==='notification_deliveries'&&!['delivered','rejected','cancelled'].includes(value.state))return false;
        if(collection.endsWith('analytics_outbox')&&!['http_accepted','http_rejected','suppressed'].includes(value.status))return false;
        if (value.legalHold === true || value.retentionHold === true) return false;
        if (collection === 'ai_usage_receipts') {
          if(policy.requireInvoiceVerified!==false&&value.invoiceVerified!==true)return false;
          const usage = value.usage, estimate = value.estimate;
          if (value.usageIncomplete === true || estimate?.status !== 'estimate' ||
              !Number.isFinite(estimate.amountYen) || estimate.amountYen < 0 ||
              !usage || !['input','output','thinking','cached'].every(k => Number.isSafeInteger(usage[k]) && usage[k] >= 0)) return false;
        }
        if (collection === 'ai_request_receipts' && !['success','error','aborted'].includes(value.state)) return false;
        return Number.isFinite(millis(value[anchor])) && millis(value[anchor]) + policy.retentionMs <= now;
      }),
      digest = createHash('sha256')
        .update(
          JSON.stringify({
            collection,
            policy,
            records: eligible.map((d) => [
              d.id,
              d.updateTime.seconds,
              d.updateTime.nanoseconds,
            ]),
          }),
        )
        .digest('hex');
    const last = records.docs.at(-1),
      nextCursor =
        records.size === 100 && last
          ? {
              id: last.id,
              expiresAt: new Date(millis(last.data()[anchor])).toISOString(),
            }
          : undefined;
    if (!options.apply)
      return {
        apply: false,
        digest,
        eligible: eligible.length,
        held: records.size - eligible.length,
        hasMore: records.size === 100,
        nextCursor,
      };
    if (options.approvedDigest !== digest)
      throw new Error('RETENTION_PLAN_CHANGED');
    for (const d of eligible) tx.delete(d.ref);
    if (eligible.length)
      tx.set(db.doc(`${SERVER_ROOT}/retention_audit/${digest}`), {
        collection,
        count: eligible.length,
        digest,
        at: new Date(now).toISOString(),
      });
    return { apply: true, deleted: eligible.length, digest, nextCursor };
  });
}
