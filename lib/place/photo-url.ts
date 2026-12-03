/** Only the fixed Place image route is permitted as a relative image URL. */
const PHOTO_PREFIX = 'camellia-place-photos/v1/';
const UUID =
  '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const PHOTO = new RegExp(
  `^([a-z0-9][a-z0-9-]{0,79})/(${UUID})\\.(jpg|png|webp)$`,
  'i',
);
const TOKEN = new RegExp(`^${UUID}$`, 'i');
export function parsePlacePhotoQuery(photo: unknown, token: unknown) {
  if (
    typeof photo !== 'string' ||
    typeof token !== 'string' ||
    !TOKEN.test(token)
  )
    return;
  const match = photo.match(PHOTO);
  if (!match) return;
  return {
    slug: match[1],
    id: match[2],
    extension: match[3],
    token,
    path: PHOTO_PREFIX + photo,
  };
}
export function parsePlacePhotoUrl(value: string) {
  if (!value.startsWith('/api/camellia/place?') || value.length > 1000) return;
  const url = new URL(value, 'https://camellia.invalid');
  if (
    url.hash ||
    [...url.searchParams.keys()].length !== 2 ||
    !url.searchParams.has('photo') ||
    !url.searchParams.has('token')
  )
    return;
  return parsePlacePhotoQuery(
    url.searchParams.get('photo'),
    url.searchParams.get('token'),
  );
}
export function placePhotoRoute(path: string, token: string) {
  if (
    !path.startsWith(PHOTO_PREFIX) ||
    !parsePlacePhotoQuery(path.slice(PHOTO_PREFIX.length), token)
  )
    throw Error('INVALID_PHOTO');
  return `/api/camellia/place?photo=${encodeURIComponent(path.slice(PHOTO_PREFIX.length))}&token=${token}`;
}

export function normalizePlacePhotoUrl(value: string) {
  if (value.startsWith('/'))
    return parsePlacePhotoUrl(value) ? value : undefined;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      !(
        url.hostname === 'camellia-beta.vercel.app' ||
        /^camellia-beta-[a-z0-9-]+-school-park\.vercel\.app$/.test(url.hostname)
      ) ||
      url.username ||
      url.password ||
      url.port
    )
      return;
    const local = url.pathname + url.search + url.hash;
    return parsePlacePhotoUrl(local) ? local : undefined;
  } catch {
    return;
  }
}
