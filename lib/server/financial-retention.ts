/** Explicit operator review only. Never called by app requests, builds or schedules. */
import { createHash } from 'node:crypto';
import {
  FieldPath,
  type Firestore,
  type DocumentSnapshot,
} from 'firebase-admin/firestore';
import { SERVER_ROOT } from './admin.js';
import { billingAdminPath, billingCollection } from '../billing/scope.js';
import { billingCustomerPath } from '../billing/webhook.js';
import { readBillingConfiguration } from '../billing/configuration.js';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
export const financialTombstonePath = (path: string) =>
  `${SERVER_ROOT}/retention_tombstones/${hash(path)}`;
export type FinancialReview = {
  path: string;
  ownerUid: string;
  customerId: string;
  closedAt: string;
  financialReconciled: boolean;
  legalCaseClosed: boolean;
  refundReviewClosed?: boolean;
};
export type ClosureProof = {
  verified: boolean;
  hasActive: boolean;
  fingerprint?: string;
  latestActivity?: number;
  reason?: string;
};
export type FinancialVerifier = (
  customerId: string,
  live: boolean,
) => Promise<ClosureProof>;
const roots = [
  'events',
  'receipts',
  'customers',
  'confirmations',
  'conversation_contracts',
  'analytics_outbox',
];
const admins = [
  'account',
  'subscription',
  'checkout_intent',
  'analytics_preference',
];
const ms = (v: unknown): number =>
  v instanceof Date
    ? v.getTime()
    : typeof v === 'number' && Number.isSafeInteger(v)
      ? v
      : typeof v === 'string'
        ? Date.parse(v)
        : v &&
            typeof v === 'object' &&
            'toMillis' in v &&
            typeof v.toMillis === 'function'
          ? v.toMillis()
          : NaN;
const version = (d: DocumentSnapshot) =>
  d.exists
    ? `${d.updateTime!.seconds}:${d.updateTime!.nanoseconds}`
    : 'missing';
export function parseFinancialReview(value: unknown): FinancialReview[] {
  if (!Array.isArray(value) || !value.length || value.length > 50)
    throw new Error('INVALID_FINANCIAL_REVIEW');
  const seen = new Set<string>();
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new Error('INVALID_FINANCIAL_REVIEW');
    const v = raw as Record<string, unknown>;
    if (
      Object.keys(v).some(
        (k) =>
          ![
            'path',
            'ownerUid',
            'customerId',
            'closedAt',
            'financialReconciled',
            'legalCaseClosed',
            'refundReviewClosed',
          ].includes(k),
      ) ||
      typeof v.path !== 'string' ||
      seen.has(v.path) ||
      typeof v.ownerUid !== 'string' ||
      !v.ownerUid ||
      v.ownerUid.length > 128 ||
      /[/\\]/.test(v.ownerUid) ||
      typeof v.customerId !== 'string' ||
      !/^cus_[A-Za-z0-9]+$/.test(v.customerId) ||
      typeof v.closedAt !== 'string' ||
      !/(Z|[+-]\d\d:\d\d)$/.test(v.closedAt) ||
      !Number.isFinite(Date.parse(v.closedAt)) ||
      typeof v.financialReconciled !== 'boolean' ||
      typeof v.legalCaseClosed !== 'boolean' ||
      (v.refundReviewClosed !== undefined &&
        typeof v.refundReviewClosed !== 'boolean')
    )
      throw new Error('INVALID_FINANCIAL_REVIEW');
    classify(v.path, v.ownerUid);
    seen.add(v.path);
    return v as FinancialReview;
  });
}
function classify(path: string, uid: string) {
  for (const live of [false, true]) {
    for (const name of roots) {
      const prefix = billingCollection(name, live) + '/';
      if (
        path.startsWith(prefix) &&
        /^[-A-Za-z0-9_]{1,200}$/.test(path.slice(prefix.length))
      )
        return { live, name, parent: name === 'customers' };
    }
    for (const name of admins)
      if (path === billingAdminPath(uid, name, live))
        return {
          live,
          name,
          parent:
            name === 'account' ||
            name === 'subscription' ||
            name === 'checkout_intent',
        };
  }
  throw new Error('FINANCIAL_PATH_NOT_ALLOWED');
}
/** Provider state is checked on both dry-run and apply; a failed lookup can never authorize deletion. */
export async function financialRetention(
  db: Firestore,
  input: unknown,
  options: {
    verify: FinancialVerifier;
    apply?: boolean;
    approvedDigest?: string;
    approvedBy: string;
    now?: number;
  },
) {
  const reviews = parseFinancialReview(input),
    now = options.now ?? Date.now();
  if (!options.approvedBy.trim() || options.approvedBy.length > 120)
    throw new Error('REVIEWER_REQUIRED');
  const proofs = new Map<string, ClosureProof>();
  for (const r of reviews) {
    const k = `${classify(r.path, r.ownerUid).live}:${r.customerId}`;
    if (!proofs.has(k)) {
      try {
        proofs.set(
          k,
          await options.verify(r.customerId, classify(r.path, r.ownerUid).live),
        );
      } catch {
        proofs.set(k, {
          verified: false,
          hasActive: true,
          reason: 'provider_unavailable',
        });
      }
    }
  }
  return db.runTransaction(async (tx) => {
    const retention = await tx.get(db.doc(`${SERVER_ROOT}/config/retention`));
    if (retention.data()?.paused === true) throw new Error('RETENTION_PAUSED');
    const targets = new Set(reviews.map((r) => r.path));
    const snapshots = await Promise.all(
      reviews.map((r) => tx.get(db.doc(r.path))),
    );
    const work = [];
    // All reads, including reference guards, precede any write.
    for (let i = 0; i < reviews.length; i++) {
      const r = reviews[i],
        kind = classify(r.path, r.ownerUid),
        record = snapshots[i],
        v = record.data(),
        proof = proofs.get(`${kind.live}:${r.customerId}`)!;
      const policy =
        retention.data()?.collections?.[
          `financial_${kind.live ? 'live' : 'test'}`
        ];
      const cfg = await readBillingConfiguration(db, kind.live, tx);
      const [account, sub, intent, binding, linkedReceipt, linkedOutbox] =
        await Promise.all([
          tx.get(db.doc(billingAdminPath(r.ownerUid, 'account', kind.live))),
          tx.get(
            db.doc(billingAdminPath(r.ownerUid, 'subscription', kind.live)),
          ),
          tx.get(
            db.doc(billingAdminPath(r.ownerUid, 'checkout_intent', kind.live)),
          ),
          tx.get(
            db.doc(billingCustomerPath('stripe', r.customerId, kind.live)),
          ),
          kind.name === 'analytics_outbox'
            ? tx.get(
                db.doc(
                  `${billingCollection('receipts', kind.live)}/${record.id}`,
                ),
              )
            : undefined,
          kind.name === 'receipts'
            ? tx.get(
                db.doc(
                  `${billingCollection('analytics_outbox', kind.live)}/${record.id}`,
                ),
              )
            : undefined,
        ]);
      let reason = 'eligible';
      const owned =
        kind.name === 'customers'
          ? v?.uid === r.ownerUid &&
            record.ref.path ===
              billingCustomerPath('stripe', r.customerId, kind.live)
          : kind.name === 'conversation_contracts'
            ? v?.uid === r.ownerUid && v.customerId === r.customerId
            : roots.includes(kind.name)
              ? v?.owner === hash(r.ownerUid) ||
                v?.ownerHash === hash(r.ownerUid) ||
                v?.ownerUid === r.ownerUid ||
                (kind.name === 'analytics_outbox' &&
                  linkedReceipt?.data()?.owner === hash(r.ownerUid))
              : true;
      const dates = v
        ? [
            'createdAt',
            'verifiedAt',
            'occurredAt',
            'periodEnd',
            'expiresAt',
            'acceptedAt',
            'updatedAt',
            'lifecycleAt',
            'finishedAt',
          ]
            .map((k) => ms(v[k]))
            .filter(Number.isFinite)
        : [];
      const closure = Date.parse(r.closedAt),
        paid = sub.data(),
        intentData = intent.data();
      if (!v) reason = 'missing';
      else if (
        policy?.approved !== true ||
        policy.legalApproved !== true ||
        policy.anchor !== 'approvedClosureAt' ||
        typeof policy.legalBasis !== 'string' ||
        !policy.legalBasis.trim() ||
        !Number.isSafeInteger(policy.retentionMs) ||
        policy.retentionMs <= 0 ||
        typeof policy.approvedBy !== 'string' ||
        !policy.approvedBy.trim() ||
        !Number.isFinite(ms(policy.approvedAt)) ||
        ms(policy.approvedAt) > now
      )
        reason = 'policy_not_approved';
      else if (!cfg || cfg.enabled !== false)
        reason = 'purchase_intake_must_stop';
      else if (!r.financialReconciled || !r.legalCaseClosed)
        reason = 'review_incomplete';
      else if (!proof.verified || !proof.fingerprint)
        reason = proof.reason ?? 'provider_unverified';
      else if (
        !owned ||
        binding.data()?.uid !== r.ownerUid ||
        account.data()?.customerId !== r.customerId ||
        account.data()?.livemode !== kind.live ||
        (v.livemode !== undefined && v.livemode !== kind.live)
      )
        reason = 'owner_or_mode_unverified';
      else if (
        v.legalHold === true ||
        v.retentionHold === true ||
        (v.refundReviewRequired === true && r.refundReviewClosed !== true)
      )
        reason = 'legal_or_reconciliation_hold';
      else if (
        !dates.length ||
        closure > now ||
        closure < Math.max(...dates) ||
        (kind.parent && closure < Number(proof.latestActivity ?? Infinity))
      )
        reason = 'closure_date_unverified';
      else if (closure + policy.retentionMs > now) reason = 'not_due';
      else if (
        kind.name === 'analytics_outbox' &&
        !['http_accepted', 'http_rejected', 'suppressed'].includes(
          String(v.status),
        )
      )
        reason = 'analytics_unresolved';
      else if (kind.parent && proof.hasActive)
        reason = 'active_provider_subscription';
      else if (
        kind.parent &&
        paid?.status === 'active' &&
        ms(paid.expiresAt) > now
      )
        reason = 'active_local_subscription';
      else if (
        kind.name === 'conversation_contracts' &&
        paid?.conversationContractId === record.id &&
        ms(paid.expiresAt) > now
      )
        reason = 'active_contract_reference';
      else if (
        kind.name === 'receipts' &&
        typeof paid?.paymentReceipt === 'string' &&
        record.id === hash('stripe:' + paid.paymentReceipt) &&
        ms(paid.expiresAt) > now
      )
        reason = 'active_receipt_reference';
      else if (intentData && Number(intentData.expiresAt) > now)
        reason = 'pending_checkout';
      else if (
        kind.name === 'receipts' &&
        linkedOutbox?.exists &&
        !targets.has(linkedOutbox.ref.path)
      )
        reason = 'outbox_reference_remains';
      if (kind.parent && reason === 'eligible') {
        if (
          [account, sub, intent, binding].some(
            (d) =>
              d.exists && d.ref.path !== r.path && !targets.has(d.ref.path),
          )
        )
          reason = 'dependent_account_records_remain';
        for (const [name, field, owner] of [
          ['events', 'owner', hash(r.ownerUid)],
          ['receipts', 'owner', hash(r.ownerUid)],
          ['confirmations', 'ownerHash', hash(r.ownerUid)],
          ['conversation_contracts', 'uid', r.ownerUid],
          ['analytics_outbox', 'ownerUid', r.ownerUid],
        ]) {
          const related = await tx.get(
            db
              .collection(billingCollection(name, kind.live))
              .where(field, '==', owner)
              .orderBy(FieldPath.documentId())
              .limit(51),
          );
          if (related.docs.some((d) => !targets.has(d.ref.path)))
            reason = 'dependent_financial_records_remain';
        }
      }
      work.push({
        r,
        kind,
        record,
        reason,
        policy,
        proof,
        context: [
          account,
          sub,
          intent,
          binding,
          ...(linkedReceipt ? [linkedReceipt] : []),
          ...(linkedOutbox ? [linkedOutbox] : []),
        ],
      });
    }
    // A parent cannot disappear while one of its selected children is held.
    for (const item of work)
      if (
        item.kind.parent &&
        item.reason === 'eligible' &&
        work.some(
          (other) =>
            other.r.ownerUid === item.r.ownerUid &&
            other.kind.live === item.kind.live &&
            other.reason !== 'eligible' &&
            other.reason !== 'missing',
        )
      )
        item.reason = 'selected_dependency_held';
    const eligible = work.filter((x) => x.reason === 'eligible');
    const digest = hash(
      JSON.stringify({
        reviews,
        reviewer: options.approvedBy,
        policyVersion: version(retention),
        rows: work.map((x) => ({
          path: x.r.path,
          version: version(x.record),
          reason: x.reason,
          policy: x.policy ?? null,
          proof: x.proof,
          context: x.context.map((d) => [d.ref.path, version(d)]),
        })),
      }),
    );
    const held = work
      .filter((x) => x.reason !== 'eligible')
      .map((x) => ({ targetHash: hash(x.r.path), reason: x.reason }));
    if (!options.apply)
      return { apply: false, digest, eligible: eligible.length, held };
    if (options.approvedDigest !== digest)
      throw new Error('RETENTION_PLAN_CHANGED');
    for (const item of eligible) {
      tx.delete(item.record.ref);
      tx.set(db.doc(financialTombstonePath(item.r.path)), {
        kind: 'financial_record',
        state: 'finalized',
        closedAt: item.r.closedAt,
        targetHash: hash(item.r.path),
        livemode: item.kind.live,
        at: new Date(now).toISOString(),
        retentionHold: true,
      });
    }
    if (eligible.length)
      tx.set(db.doc(`${SERVER_ROOT}/retention_audit/${digest}`), {
        kind: 'financial_records',
        count: eligible.length,
        digest,
        approvedBy: options.approvedBy,
        at: new Date(now).toISOString(),
      });
    return { apply: true, deleted: eligible.length, digest, held };
  });
}
