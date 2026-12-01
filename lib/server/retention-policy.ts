import { EXPIRY_COLLECTIONS } from './retention.js';
/** Validation only; neither timestamps nor approval fields are taken from the submitted policy. */
export function reviewedRetentionPolicies(
  input: unknown,
  approver: string,
  now = Date.now(),
) {
  if (
    !approver.trim() ||
    approver.length > 120 ||
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    !Object.keys(input).length
  )
    throw new Error('INVALID_RETENTION_POLICY');
  const collections: Record<string, Record<string, unknown>> = {};
  for (const [name, raw] of Object.entries(input)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new Error('INVALID_RETENTION_POLICY');
    const v = raw as Record<string, unknown>;
    if (!Number.isSafeInteger(v.retentionMs) || Number(v.retentionMs) <= 0)
      throw new Error('INVALID_RETENTION_POLICY');
    if (['financial_test', 'financial_live'].includes(name)) {
      if (
        Object.keys(v).some(
          (k) =>
            !['retentionMs', 'anchor', 'legalApproved', 'legalBasis'].includes(
              k,
            ),
        ) ||
        v.anchor !== 'approvedClosureAt' ||
        v.legalApproved !== true ||
        typeof v.legalBasis !== 'string' ||
        !v.legalBasis.trim() ||
        v.legalBasis.length > 1000
      )
        throw new Error('FINANCIAL_LEGAL_REVIEW_REQUIRED');
    } else if (
      !(EXPIRY_COLLECTIONS as readonly string[]).includes(name) ||
      !['expiresAt', 'createdAt'].includes(String(v.anchor)) ||
      Object.keys(v).some(
        (k) => !['retentionMs', 'anchor', 'requireInvoiceVerified'].includes(k),
      ) ||
      (v.requireInvoiceVerified !== undefined &&
        typeof v.requireInvoiceVerified !== 'boolean')
    )
      throw new Error('INVALID_RETENTION_POLICY');
    collections[name] = {
      ...v,
      approved: true,
      approvedBy: approver.trim(),
      approvedAt: new Date(now).toISOString(),
    };
  }
  return collections;
}
