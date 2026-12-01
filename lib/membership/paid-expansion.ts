import { estimateAttempt } from '../server/ai-observation.js';
import { currentTrialPricing } from '../referral/ai-readiness.js';
/** New paid expansion only. Missing/expired approval must not stop the guaranteed Free base. */
export function paidExpansionReady(
  value: unknown,
  now = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
) {
  const v =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : undefined;
  if (
    v?.approved !== true ||
    v.paidExpansionApproved !== true ||
    typeof v.approvedBy !== 'string' ||
    !v.approvedBy.trim() ||
    typeof v.approvedAt !== 'string' ||
    !Number.isFinite(Date.parse(v.approvedAt)) ||
    Date.parse(v.approvedAt) > now ||
    !v.pricing ||
    typeof v.pricing !== 'object' ||
    Array.isArray(v.pricing)
  )
    return false;
  const prices = v.pricing as Record<string, unknown>;
  return [
    ...new Set(
      [
        env.GEMINI_MODEL || 'gemini-3.8-flash',
        env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.1-flash-lite',
      ].filter(Boolean),
    ),
  ].every(
    (model) =>
      currentTrialPricing(prices[model], now) &&
      estimateAttempt(
        { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
        prices[model],
      ).status === 'estimate',
  );
}
