import { randomUUID, createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';
import { SERVER_ROOT } from '../server/admin.js';
import { validSlug } from './model.js';
import { PlaceError, type PlaceOperator } from './service.js';
import {
  MAX_PLACE_PHOTO_BYTES,
  photoIdValid,
  photoExtension,
  photoPath,
  photoUrl,
} from './photo-model.js';
export type PhotoStorage = {
  put: (
    path: string,
    bytes: Buffer,
    mime: string,
    token: string,
    hash: string,
  ) => Promise<void>;
  remove: (path: string, token?: string) => Promise<void>;
};
function permit(identity: PlaceOperator, slug: unknown) {
  if (!validSlug(slug)) throw new PlaceError(400, 'INVALID_PHOTO');
  if (!identity.operator && !identity.managedSlugs?.includes(slug))
    throw new PlaceError(403, 'OPERATOR_REQUIRED');
  return slug;
}
export async function currentPhotoIdentity(
  auth: Pick<Auth, 'getUser'>,
  identity: PlaceOperator,
) {
  const user = await auth.getUser(identity.uid);
  if (
    user.disabled ||
    (user.providerData?.some((p) => p.providerId === 'password') &&
      !user.emailVerified)
  )
    throw new PlaceError(403, 'OPERATOR_REQUIRED');
  return {
    ...identity,
    operator:
      user.customClaims?.camelliaAdmin === true ||
      user.customClaims?.camelliaPlaceOperator === true,
  };
}
export function decodePlacePhoto(body: Record<string, unknown>) {
  if (
    Object.keys(body).some(
      (k) =>
        !['operation', 'slug', 'photoId', 'contentType', 'data'].includes(k),
    ) ||
    !photoIdValid(body.photoId) ||
    typeof body.contentType !== 'string' ||
    !photoExtension(body.contentType) ||
    typeof body.data !== 'string' ||
    body.data.length % 4 !== 0 ||
    /[^A-Za-z0-9+/=]/.test(body.data)
  )
    throw new PlaceError(400, 'INVALID_PHOTO');
  if (body.data.length > Math.ceil(MAX_PLACE_PHOTO_BYTES / 3) * 4)
    throw new PlaceError(413, 'PHOTO_TOO_LARGE');
  const bytes = Buffer.from(body.data, 'base64'),
    mime = body.contentType;
  if (bytes.length < 12 || bytes.toString('base64') !== body.data)
    throw new PlaceError(400, 'INVALID_PHOTO');
  if (bytes.length > MAX_PLACE_PHOTO_BYTES)
    throw new PlaceError(413, 'PHOTO_TOO_LARGE');
  const jpeg =
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255 &&
    bytes.at(-2) === 255 &&
    bytes.at(-1) === 217;
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' &&
    bytes.readUInt32LE(4) === bytes.length - 8;
  if (
    !(
      (mime === 'image/jpeg' && jpeg) ||
      (mime === 'image/png' && png) ||
      (mime === 'image/webp' && webp)
    )
  )
    throw new PlaceError(400, 'INVALID_PHOTO');
  return {
    bytes,
    mime,
    id: body.photoId,
    hash: createHash('sha256').update(bytes).digest('hex'),
  };
}
export class PlacePhotoService {
  constructor(
    private db: Firestore,
    private storage: PhotoStorage,
  ) {}
  private place(slug: string) {
    return this.db.doc(`${SERVER_ROOT}/places/${slug}`);
  }
  private photos(slug: string) {
    return this.place(slug).collection('photos');
  }
  async upload(identity: PlaceOperator, body: Record<string, unknown>) {
    const slug = permit(identity, body.slug),
      input = decodePlacePhoto(body),
      ref = this.photos(slug).doc(input.id),
      path = photoPath(slug, input.id, input.mime);
    const reserved = await this.db.runTransaction(async (tx) => {
      const [place, existing, access] = await Promise.all([
        tx.get(this.place(slug)),
        tx.get(ref),
        tx.get(this.db.doc(`camellia_users/${identity.uid}/admin/access`)),
      ]);
      if (access.data()?.suspended === true)
        throw new PlaceError(403, 'SUSPENDED');
      if (!place.exists) throw new PlaceError(409, 'PHOTO_SAVE_DRAFT_FIRST');
      if (place.data()?.listingType !== 'listing')
        throw new PlaceError(400, 'INVALID_PHOTO');
      const data = existing.data();
      if (data) {
        if (
          typeof data.url === 'string' &&
          data.url.startsWith('https://firebasestorage.googleapis.com/') &&
          data.state !== 'ready'
        )
          throw new PlaceError(409, 'PHOTO_CONFLICT');
        if (
          data.sha256 !== input.hash ||
          data.contentType !== input.mime ||
          data.state === 'deleting'
        )
          throw new PlaceError(409, 'PHOTO_CONFLICT');
        return data;
      }
      const count = await tx.get(this.photos(slug).limit(10));
      if (count.size >= 10) throw new PlaceError(409, 'PHOTO_QUOTA');
      const token = randomUUID(),
        asset = {
          slug,
          photoId: input.id,
          path,
          token,
          url: photoUrl(path, token),
          sha256: input.hash,
          contentType: input.mime,
          size: input.bytes.length,
          state: 'uploading',
          uploadedBy: identity.uid,
          createdAt: new Date().toISOString(),
        };
      tx.create(ref, asset);
      return asset;
    });
    if (reserved.state === 'ready')
      return { photoId: input.id, url: String(reserved.url) };
    try {
      await this.storage.put(
        path,
        input.bytes,
        input.mime,
        String(reserved.token),
        input.hash,
      );
      await this.db.runTransaction(async (tx) => {
        const current = await tx.get(ref),
          data = current.data();
        if (!data || data.token !== reserved.token || data.state === 'deleting')
          throw new PlaceError(409, 'PHOTO_CONFLICT');
        if (data.state === 'ready') return;
        tx.update(ref, { state: 'ready' });
        tx.create(this.db.collection(`${SERVER_ROOT}/place_audit`).doc(), {
          slug,
          operation: 'photo_upload',
          photoId: input.id,
          operatorUid: identity.uid,
          createdAt: new Date().toISOString(),
          bytes: input.bytes.length,
        });
      });
      return { photoId: input.id, url: String(reserved.url) };
    } catch (error) {
      const state = await this.db.runTransaction(async (tx) => {
        const current = await tx.get(ref);
        const data = current.data();
        if (data && data.token === reserved.token && data.state === 'uploading')
          tx.update(ref, { state: 'failed' });
        return data;
      });
      if (!state || state.state === 'deleting')
        await this.storage.remove(path, String(reserved.token)).catch(() => {});
      if (error instanceof PlaceError) throw error;
      throw new PlaceError(503, 'PHOTO_STORAGE_UNAVAILABLE');
    }
  }
  async discard(identity: PlaceOperator, slugValue: unknown, id: unknown) {
    const slug = permit(identity, slugValue);
    if (!photoIdValid(id)) throw new PlaceError(400, 'INVALID_PHOTO');
    const ref = this.photos(slug).doc(id);
    const result = await this.db.runTransaction(async (tx) => {
      const [asset, place, access] = await Promise.all([
        tx.get(ref),
        tx.get(this.place(slug)),
        tx.get(this.db.doc(`camellia_users/${identity.uid}/admin/access`)),
      ]);
      if (access.data()?.suspended === true)
        throw new PlaceError(403, 'SUSPENDED');
      const data = asset.data();
      if (!data) return;
      // A previous Storage-backed object cannot be deleted through the Firestore adapter. Preserve its metadata.
      if (
        typeof data.url === 'string' &&
        data.url.startsWith('https://firebasestorage.googleapis.com/')
      )
        return { retained: true };
      if (
        Array.isArray(place.data()?.imageUrls) &&
        place.data()!.imageUrls.includes(data.url)
      )
        return { retained: true };
      tx.update(ref, { state: 'deleting' });
      return { path: String(data.path), token: String(data.token) };
    });
    if (!result || 'retained' in result) return { retained: Boolean(result) };
    try {
      await this.storage.remove(result.path, result.token);
    } catch {
      throw new PlaceError(503, 'PHOTO_STORAGE_UNAVAILABLE');
    }
    await this.db.runTransaction(async (tx) => {
      const asset = await tx.get(ref);
      if (
        asset.data()?.state !== 'deleting' ||
        asset.data()?.token !== result.token
      )
        return;
      tx.delete(ref);
      tx.create(this.db.collection(`${SERVER_ROOT}/place_audit`).doc(), {
        slug,
        operation: 'photo_delete',
        photoId: id,
        operatorUid: identity.uid,
        createdAt: new Date().toISOString(),
      });
    });
    return { retained: false };
  }
  async cleanup(identity: PlaceOperator, slugValue: unknown) {
    const slug = permit(identity, slugValue);
    const records = await this.photos(slug).limit(10).get();
    for (const asset of records.docs)
      await this.discard(identity, slug, asset.id);
    return { ok: true };
  }
}
