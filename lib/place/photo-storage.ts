import type { PhotoStorage } from './photos.js';
import { PLACE_PHOTO_BUCKET } from './photo-model.js';
/** Lazy initialization: public Place reads never initialize the media SDK. */
export async function firebasePhotoStorage(): Promise<PhotoStorage> {
  const [{ getStorage }, { getApps }] = await Promise.all([
    import('firebase-admin/storage'),
    import('firebase-admin/app'),
  ]);
  const app = getApps().find((app) => app.name === 'camellia-phase1');
  if (!app) throw Error('PHOTO_STORAGE_UNAVAILABLE');
  const bucket = getStorage(app).bucket(PLACE_PHOTO_BUCKET);
  return {
    async put(path, bytes, mime, token, hash) {
      const file = bucket.file(path);
      try {
        await file.save(bytes, {
          resumable: false,
          preconditionOpts: { ifGenerationMatch: 0 },
          metadata: {
            contentType: mime,
            cacheControl: 'private, max-age=0, no-store',
            metadata: {
              firebaseStorageDownloadTokens: token,
              camelliaSha256: hash,
            },
          },
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 412) throw error;
        const [metadata] = await file.getMetadata();
        if (
          metadata.metadata?.camelliaSha256 !== hash ||
          metadata.metadata?.firebaseStorageDownloadTokens !== token
        )
          throw Error('PHOTO_CONFLICT');
      }
    },
    async remove(path, token) {
      const file = bucket.file(path);
      try {
        const [metadata] = await file.getMetadata();
        if (token && metadata.metadata?.firebaseStorageDownloadTokens !== token)
          return;
        await file.delete({
          ignoreNotFound: true,
          ifGenerationMatch: metadata.generation,
        });
      } catch (error) {
        if (![404, 412].includes(Number((error as { code?: number }).code)))
          throw error;
      }
    },
  };
}
