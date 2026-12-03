import {
  placePhotoRoute,
  parsePlacePhotoUrl,
  normalizePlacePhotoUrl,
} from './photo-url.js';
import { validSlug } from './model.js';
export const PLACE_PHOTO_BUCKET = 'emusch-2a111.firebasestorage.app';
export const PLACE_PHOTO_PREFIX = 'camellia-place-photos/v1';
export const MAX_PLACE_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_PLACE_PHOTOS = 5;
export const photoIdValid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
export function photoExtension(mime: string) {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return undefined;
  }
}
export function photoPath(slug: string, id: string, mime: string) {
  if (!validSlug(slug) || !photoIdValid(id) || !photoExtension(mime))
    throw Error('INVALID_PHOTO');
  return `${PLACE_PHOTO_PREFIX}/${slug}/${id}.${photoExtension(mime)}`;
}
export function photoUrl(path: string, token: string) {
  return placePhotoRoute(path, token);
}
export function managedPhotoId(
  value: string,
  slug: string,
): string | undefined {
  const normalized = normalizePlacePhotoUrl(value);
  if (normalized) value = normalized;
  if (value.startsWith('/')) {
    const parsed = parsePlacePhotoUrl(value);
    if (!parsed || parsed.slug !== slug) throw Error('INVALID_PHOTO');
    return parsed.id;
  }
  const u = new URL(value);
  if (
    u.hostname !== 'firebasestorage.googleapis.com' ||
    !u.pathname.startsWith(`/v0/b/${PLACE_PHOTO_BUCKET}/o/`)
  )
    return;
  const path = decodeURIComponent(
    u.pathname.slice(`/v0/b/${PLACE_PHOTO_BUCKET}/o/`.length),
  );
  if (!path.startsWith(PLACE_PHOTO_PREFIX + '/')) return;
  const match = path.match(
    /^camellia-place-photos\/v1\/([a-z0-9-]+)\/([0-9a-f-]+)\.(jpg|png|webp)$/i,
  );
  if (!match || match[1] !== slug || !photoIdValid(match[2]))
    throw Error('INVALID_PHOTO');
  return match[2];
}
