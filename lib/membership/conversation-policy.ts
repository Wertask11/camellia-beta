/** Operator-approved conditions for new paid contracts. There are no business defaults. */
export type PublicConversationPolicy = {
  version: string;
  dailyLimit: number;
  historyMessages: number;
  historyChars: number;
};
export type ConversationPolicy = PublicConversationPolicy & {
  approvedBy: string;
  approvedAt: string;
};
export type HistoryLimits = Pick<
  PublicConversationPolicy,
  'historyMessages' | 'historyChars'
>;
export type ConversationRateDecision =
  | boolean
  | { allowed: true; historyLimits: HistoryLimits };
export const validConversationContractId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
const object = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : undefined;
export function publicConversationPolicy(
  value: unknown,
): PublicConversationPolicy | undefined {
  const v = object(value);
  if (
    !v ||
    !['version', 'dailyLimit', 'historyMessages', 'historyChars'].every((k) =>
      Object.hasOwn(v, k),
    ) ||
    typeof v.version !== 'string' ||
    !/^[-a-zA-Z0-9_]{1,80}$/.test(v.version) ||
    !Number.isSafeInteger(v.dailyLimit) ||
    Number(v.dailyLimit) < 30 ||
    Number(v.dailyLimit) > 100000 ||
    !Number.isSafeInteger(v.historyMessages) ||
    Number(v.historyMessages) < 0 ||
    Number(v.historyMessages) > 8 ||
    !Number.isSafeInteger(v.historyChars) ||
    Number(v.historyChars) < 1 ||
    Number(v.historyChars) > 500
  )
    return;
  return {
    version: v.version,
    dailyLimit: Number(v.dailyLimit),
    historyMessages: Number(v.historyMessages),
    historyChars: Number(v.historyChars),
  };
}
export function approvedConversationPolicy(
  value: unknown,
  now = Date.now(),
): ConversationPolicy | undefined {
  const v = object(value),
    p = publicConversationPolicy(value);
  if (
    !v ||
    !p ||
    Object.keys(v).some(
      (k) =>
        ![
          'approved',
          'version',
          'dailyLimit',
          'historyMessages',
          'historyChars',
          'approvedBy',
          'approvedAt',
        ].includes(k),
    ) ||
    !Object.hasOwn(v, 'approved') ||
    v.approved !== true ||
    !Object.hasOwn(v, 'approvedBy') ||
    typeof v.approvedBy !== 'string' ||
    !v.approvedBy.trim() ||
    v.approvedBy.length > 120 ||
    !Object.hasOwn(v, 'approvedAt') ||
    typeof v.approvedAt !== 'string' ||
    !/(Z|[+-]\d\d:\d\d)$/.test(v.approvedAt) ||
    !Number.isFinite(Date.parse(v.approvedAt)) ||
    Date.parse(v.approvedAt) > now
  )
    return;
  return { ...p, approvedBy: v.approvedBy, approvedAt: v.approvedAt };
}
export function storedConversationPolicy(value: unknown, now = Date.now()) {
  const v = object(value);
  return v && (!Object.hasOwn(v, 'approved') || v.approved === true)
    ? approvedConversationPolicy({ ...v, approved: true }, now)
    : undefined;
}
/** Preserve the existing UTF-16 ceiling without cutting a valid emoji in half. */
export function limitConversationText(text: string, limit: number) {
  const max =
      Number.isSafeInteger(limit) && limit >= 0 ? Math.min(limit, 500) : 0,
    part = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(part) ? part.slice(0, -1) : part;
}
/** Applied after the normal privacy sanitizer; never increases its existing window. */
export function applyConversationHistory(
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  limits: HistoryLimits,
) {
  if (
    !Number.isSafeInteger(limits.historyMessages) ||
    limits.historyMessages < 0 ||
    limits.historyMessages > 8 ||
    !Number.isSafeInteger(limits.historyChars) ||
    limits.historyChars < 1 ||
    limits.historyChars > 500
  )
    return [];
  const result: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  for (const v of limits.historyMessages === 0
    ? []
    : history.slice(-limits.historyMessages)) {
    const text = limitConversationText(v.text, limits.historyChars);
    if (!text.trim()) continue;
    const previous = result.at(-1);
    if (previous?.role === v.role)
      previous.text = limitConversationText(
        `${previous.text}\n${text}`,
        limits.historyChars,
      );
    else result.push({ role: v.role, text });
  }
  while (result[0]?.role === 'assistant') result.shift();
  return result;
}
