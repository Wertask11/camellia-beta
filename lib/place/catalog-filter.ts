import { PLACE_CATEGORIES, PLACE_INTENTS, type Place } from './model.js';
import { PLACE_SECTORS } from './details.js';
import { matchesPlaceConditions, type PlaceConditions } from './conditions.js';
export type PlaceCatalogFilter = PlaceConditions & {
  category?: string;
  intent?: string;
};
/** Public catalog conditions only. Never arbitrary Firestore predicates or a private Check/context. */
export function parsePlaceCatalogFilter(raw: unknown): PlaceCatalogFilter {
  if (raw === undefined || raw === '') return {};
  const fail = (): never => {
    throw new Error('INVALID_PLACE_FILTER');
  };
  if (typeof raw !== 'string' || raw.length > 2048) return fail();
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(raw);
  } catch {
    return fail();
  }
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some(
      (k) =>
        ![
          'area',
          'sector',
          'maxBudgetYen',
          'maxMinutes',
          'openAt',
          'walkIn',
          'service',
          'category',
          'intent',
        ].includes(k),
    )
  )
    return fail();
  const result: PlaceCatalogFilter = {};
  for (const [key, max] of [
    ['area', 80],
    ['service', 60],
  ] as const) {
    const v = value[key];
    if (v !== undefined) {
      if (
        typeof v !== 'string' ||
        v.length > max ||
        Array.from(v).some((char) => char.charCodeAt(0) < 32)
      )
        return fail();
      if (v.trim()) result[key] = v.trim();
    }
  }
  if (value.category !== undefined && value.category !== '') {
    if (
      typeof value.category !== 'string' ||
      !(PLACE_CATEGORIES as readonly string[]).includes(value.category)
    )
      return fail();
    result.category = value.category;
  }
  if (value.intent !== undefined && value.intent !== '') {
    if (
      typeof value.intent !== 'string' ||
      !Object.hasOwn(PLACE_INTENTS, value.intent)
    )
      return fail();
    result.intent = value.intent;
  }
  if (value.sector !== undefined && value.sector !== '') {
    if (
      typeof value.sector !== 'string' ||
      !Object.hasOwn(PLACE_SECTORS, value.sector)
    )
      return fail();
    result.sector = value.sector as PlaceConditions['sector'];
  }
  for (const [key, max] of [
    ['maxBudgetYen', 10000000],
    ['maxMinutes', 10080],
  ] as const) {
    const v = value[key];
    if (v !== undefined) {
      if (!Number.isSafeInteger(v) || Number(v) < 0 || Number(v) > max)
        return fail();
      result[key] = Number(v);
    }
  }
  if (value.walkIn !== undefined) {
    if (typeof value.walkIn !== 'boolean') return fail();
    if (value.walkIn) result.walkIn = true;
  }
  if (value.openAt !== undefined) {
    if (
      typeof value.openAt !== 'string' ||
      value.openAt.length > 40 ||
      !/(Z|[+-]\d\d:\d\d)$/.test(value.openAt) ||
      !Number.isFinite(Date.parse(value.openAt))
    )
      return fail();
    result.openAt = new Date(value.openAt);
  }
  return result;
}
export const matchesPlaceCatalogFilter = (
  place: Place,
  filter: PlaceCatalogFilter,
) =>
  matchesPlaceConditions(place, filter) &&
  (!filter.category || place.category === filter.category) &&
  (!filter.intent || place.recommendedFor.includes(filter.intent));
export function serializePlaceCatalogFilter(filter: PlaceCatalogFilter) {
  const normalized = parsePlaceCatalogFilter(JSON.stringify(filter));
  return Object.keys(normalized).length ? JSON.stringify(normalized) : '';
}
