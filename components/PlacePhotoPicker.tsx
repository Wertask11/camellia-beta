/* oxlint-disable next/no-img-element -- local user-selected previews and reviewed stored images */
'use client';
import { safePlacePhotoUrl } from '@/lib/place/model';
import { useEffect, useRef, useState } from 'react';
import {
  MAX_PLACE_PHOTO_BYTES,
  MAX_PLACE_PHOTOS,
  photoExtension,
} from '@/lib/place/photo-model';
export type PlacePhotoChoice = { id: string; url: string; file?: File };
function previewUrl(photo: PlacePhotoChoice) {
  if (photo.file) return photo.url;
  try {
    return safePlacePhotoUrl(photo.url);
  } catch {
    return undefined;
  }
}
export function photoChoices(urls: string[]): PlacePhotoChoice[] {
  return urls.map((url, index) => ({ id: `stored-${index}-${url}`, url }));
}
export function PlacePhotoPicker({
  value,
  onChange,
  disabled,
  canUpload,
}: {
  value: PlacePhotoChoice[];
  onChange: (value: PlacePhotoChoice[]) => void;
  disabled: boolean;
  canUpload: boolean;
}) {
  const [error, setError] = useState('');
  const created = useRef(new Set<string>());
  useEffect(() => {
    const urls = created.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);
  const remove = (photo: PlacePhotoChoice) => {
    if (photo.file) {
      URL.revokeObjectURL(photo.url);
      created.current.delete(photo.url);
    }
    onChange(value.filter((item) => item.id !== photo.id));
  };
  return (
    <section className="place-photo-picker" aria-label="掲載する写真">
      <h3>掲載する写真</h3>
      <p className="meta">
        最大5枚。先頭の写真をメインに使います。選んだ写真は、下書きを保存するまでこの端末だけでプレビューします。
      </p>
      <label className="place-photo-select">
        写真を選ぶ
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || !canUpload}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            setError('');
            if (value.length + files.length > MAX_PLACE_PHOTOS) {
              setError('写真は5枚まで選べます。');
              return;
            }
            if (files.some((file) => !photoExtension(file.type))) {
              setError('JPEG・PNG・WebP形式の写真を選んでください。');
              return;
            }
            if (files.some((file) => file.size > MAX_PLACE_PHOTO_BYTES)) {
              setError('写真は1枚3MB以内にしてください。');
              return;
            }
            onChange([
              ...value,
              ...files.map((file) => {
                const url = URL.createObjectURL(file);
                created.current.add(url);
                return { id: crypto.randomUUID(), url, file };
              }),
            ]);
          }}
        />
      </label>
      <p className="meta">
        JPEG・PNG・WebP／1枚3MBまで。写真の内容は変更せずに保存します。
      </p>
      {!canUpload && (
        <p className="meta">
          先に基本情報を下書き保存すると、写真を追加できます。
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="place-photo-grid">
        {value.map((photo, index) => (
          <figure key={photo.id}>
            {previewUrl(photo) ? (
              <img
                src={previewUrl(photo)}
                alt={`掲載写真 ${index + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <p>写真のURLを確認してください。</p>
            )}
            <figcaption>
              {index === 0 ? 'メイン写真' : `写真 ${index + 1}`}
            </figcaption>
            <div>
              {index > 0 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange([
                      photo,
                      ...value.filter((item) => item.id !== photo.id),
                    ])
                  }
                  aria-label={`写真${index + 1}をメインにする`}
                >
                  メインにする
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => remove(photo)}
                aria-label={`写真${index + 1}を外す`}
              >
                外す
              </button>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
export function photoFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(Error('写真を読み取れませんでした。もう一度選んでください。'));
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result.split(',')[1] ?? '')
        : reject(Error('写真を読み取れませんでした。'));
    reader.readAsDataURL(file);
  });
}
