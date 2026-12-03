import type { Place } from './model';

export const MIYABI_PLACE_SLUG = 'cafe-studio-miyabi';

/** Editorial placement is separate from recommendation scores and advertising. */
export function isFeaturedMiyabi(place: Place) {
  return place.slug === MIYABI_PLACE_SLUG && place.status === 'published' &&
    place.listingType === 'listing' && !place.sponsored;
}

/** The public detail can arrive before its catalog page; never duplicate it. */
export function mergePlacePage(current: Place[], incoming: Place[], append: boolean) {
  return [...new Map([...(append ? current : []), ...incoming].map(place => [place.slug, place])).values()];
}
