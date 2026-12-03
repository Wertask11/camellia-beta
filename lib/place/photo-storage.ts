import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import { MAX_PLACE_PHOTO_BYTES, photoExtension } from './photo-model.js';
import type { PhotoStorage } from './photos.js';
/** Keep each document safely below Firestore's 1MiB document limit. Original image bytes are not altered. */
export const PHOTO_CHUNK_BYTES = 512 * 1024;
export const photoObjectId = (path: string) =>
  createHash('sha256').update(path).digest('hex');
export function firestorePhotoStorage(db: Firestore): PhotoStorage & {
  read: (
    path: string,
    token: string,
  ) => Promise<{ bytes: Buffer; mime: string } | undefined>;
} {
  const object = (path: string) =>
    db.doc(`${SERVER_ROOT}/place_photo_objects/${photoObjectId(path)}`);
  return {
    async put(path, bytes, mime, token, hash) {
      if (
        !bytes.length ||
        bytes.length > MAX_PLACE_PHOTO_BYTES ||
        !photoExtension(mime) ||
        createHash('sha256').update(bytes).digest('hex') !== hash
      )
        throw Error('INVALID_PHOTO');
      const ref = object(path),
        count = Math.ceil(bytes.length / PHOTO_CHUNK_BYTES);
      await db.runTransaction(async (tx) => {
        const current = await tx.get(ref);
        if (current.exists) {
          const value = current.data();
          if (
            value?.token !== token ||
            value?.sha256 !== hash ||
            value?.contentType !== mime
          )
            throw Error('PHOTO_CONFLICT');
          return;
        }
        for (let index = 0; index < count; index++)
          tx.create(ref.collection('chunks').doc(String(index)), {
            bytes: bytes.subarray(
              index * PHOTO_CHUNK_BYTES,
              (index + 1) * PHOTO_CHUNK_BYTES,
            ),
          });
        tx.create(ref, {
          path,
          token,
          sha256: hash,
          contentType: mime,
          size: bytes.length,
          chunkCount: count,
          createdAt: new Date().toISOString(),
        });
      });
    },
    async read(path, token) {
      const ref = object(path),
        record = await ref.get(),
        value = record.data();
      if (!value || value.path !== path || value.token !== token) return;
      if (
        !Number.isInteger(value.size) ||
        value.size < 12 ||
        value.size > MAX_PLACE_PHOTO_BYTES ||
        !Number.isInteger(value.chunkCount) ||
        value.chunkCount !== Math.ceil(value.size / PHOTO_CHUNK_BYTES) ||
        !photoExtension(value.contentType)
      )
        return;
      const chunks = await db.getAll(
        ...Array.from({ length: value.chunkCount }, (_, index) =>
          ref.collection('chunks').doc(String(index)),
        ),
      );
      if (chunks.some((chunk) => !Buffer.isBuffer(chunk.data()?.bytes))) return;
      const bytes = Buffer.concat(
        chunks.map((chunk) => chunk.data()!.bytes as Buffer),
      );
      if (
        bytes.length !== value.size ||
        createHash('sha256').update(bytes).digest('hex') !== value.sha256
      )
        return;
      return { bytes, mime: String(value.contentType) };
    },
    async remove(path, token) {
      const ref = object(path);
      await db.runTransaction(async (tx) => {
        const current = await tx.get(ref),
          value = current.data();
        if (!value || value.path !== path || (token && value.token !== token))
          return;
        if (
          !Number.isInteger(value.chunkCount) ||
          value.chunkCount < 1 ||
          value.chunkCount >
            Math.ceil(MAX_PLACE_PHOTO_BYTES / PHOTO_CHUNK_BYTES)
        )
          throw Error('INVALID_PHOTO');
        for (let index = 0; index < value.chunkCount; index++)
          tx.delete(ref.collection('chunks').doc(String(index)));
        tx.delete(ref);
      });
    },
  };
}
