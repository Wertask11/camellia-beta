'use client';
import { useState } from 'react';
import {
  PlacePhotoPicker,
  photoChoices,
  photoFileBase64,
  type PlacePhotoChoice,
} from '@/components/PlacePhotoPicker';
import { placeRequest } from '@/lib/place/client';
import { managedPhotoId } from '@/lib/place/photo-model';
import {
  PLACE_CATEGORIES,
  PLACE_INTENTS,
  validatePlace,
  type Place,
} from '@/lib/place/model';
const fields = [
  ['slug', '公開URL用の名前（半角英数字・ハイフン）', 80],
  ['name', '店舗・施設名', 100],
  ['region', '地域', 60],
  ['area', 'エリア', 60],
  ['shortDescription', '短い紹介', 180],
  ['experience', 'ここでできる体験', 600],
  ['description', '紹介文', 1500],
  ['address', '住所', 200],
  ['priceRange', '料金の案内', 80],
  ['duration', '所要時間の案内', 80],
  ['openingHours', '営業時間の案内', 300],
  ['officialUrl', '公式URL', 1000],
  ['bookingUrl', '予約URL（任意）', 1000],
  ['mapUrl', '地図URL（任意）', 1000],
  ['instagramUrl', 'Instagram URL（任意）', 1000],
  ['menuUrl', '公式メニューURL（任意）', 1000],
  ['contactUrl', '問い合わせURL（任意）', 1000],
  ['phone', '電話番号（任意）', 30],
] as const;
export function PlaceEditor({
  place,
  onSave,
  onCancel,
  onPhotoCleanupWarning,
}: {
  place?: Place;
  onSave: (
    value: Record<string, unknown>,
    expectedUpdatedAt: string | null,
  ) => Promise<void>;
  onCancel: () => void;
  onPhotoCleanupWarning?: () => void;
}) {
  const [draft, setDraft] = useState<Record<string, unknown>>(
      place
        ? { ...place }
        : {
            category: '',
            listingType: 'introduction',
            partnerStatus: 'none',
            sponsored: false,
            recommendedFor: [],
          },
    ),
    [images, setImages] = useState((place?.imageUrls ?? []).join('\n')),
    [photos, setPhotos] = useState<PlacePhotoChoice[]>(() =>
      photoChoices(place?.imageUrls ?? []),
    ),
    [progress, setProgress] = useState(''),
    [services, setServices] = useState((place?.services ?? []).join('\n')),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <form
      className="panel place-editor"
      aria-label="掲載情報の下書き"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setError('');
        setBusy(true);
        const uploaded: Array<{ photoId: string; url: string }> = [];
        try {
          const value = validatePlace({
            ...draft,
            imageUrls: photos
              .filter((photo) => !photo.file)
              .map((photo) => photo.url),
            services: services
              .split('\n')
              .map((text) => text.trim())
              .filter(Boolean),
          });
          if (photos.length > 5) throw Error('写真は5枚まで選べます。');
          if (photos.some((photo) => photo.file) && !place?.slug)
            throw Error('基本情報を下書き保存してから写真を追加してください。');
          const urls: string[] = [];
          for (const [index, photo] of photos.entries()) {
            if (!photo.file) {
              urls.push(photo.url);
              continue;
            }
            setProgress(
              `写真を保存しています（${index + 1}/${photos.length}）`,
            );
            const photoId = crypto.randomUUID();
            uploaded.push({ photoId, url: '' });
            const result = await placeRequest(
              '',
              {
                operation: 'uploadPhoto',
                slug: place!.slug,
                photoId,
                contentType: photo.file.type,
                data: await photoFileBase64(photo.file),
              },
              true,
            );
            if (!result.url || result.photoId !== photoId)
              throw Error(
                '写真を保存できませんでした。もう一度お試しください。',
              );
            uploaded[uploaded.length - 1].url = result.url;
            urls.push(result.url);
          }
          setProgress('下書きを保存しています…');
          await onSave({ ...value, imageUrls: urls }, place?.updatedAt ?? null);
          if (place)
            for (const old of place.imageUrls.filter(
              (url) => !urls.includes(url),
            )) {
              let id;
              try {
                id = managedPhotoId(old, place.slug);
              } catch {
                continue;
              }
              if (id)
                await placeRequest(
                  '',
                  { operation: 'discardPhoto', slug: place.slug, photoId: id },
                  true,
                ).catch(() => onPhotoCleanupWarning?.());
            }
        } catch (failure) {
          if (place)
            for (const photo of uploaded)
              await placeRequest(
                '',
                {
                  operation: 'discardPhoto',
                  slug: place.slug,
                  photoId: photo.photoId,
                },
                true,
              ).catch(() => {});
          setError(
            failure instanceof Error &&
              /写真|Firebase Storage|基本情報/.test(failure.message)
              ? failure.message
              : '保存できませんでした。入力内容と接続を確認してください。他の担当者が更新した場合は、下書きを控えてから一覧を開き直してください。',
          );
        } finally {
          setBusy(false);
          setProgress('');
        }
      }}
    >
      <h2>{place ? '掲載内容を編集する' : '掲載候補を追加する'}</h2>
      <p>
        保存すると下書きになります。公開中の内容を変更した場合も、再度運営が確認します。掲載許可・写真許可の証跡は運営が別に管理します。医療機関・クリニック・整骨院などや、治る・治療・効能をうたう内容は掲載できません。
      </p>
      <fieldset>
        <legend>掲載のかたち</legend>
        <label className="privacy-choice">
          <input
            type="radio"
            name="listingType"
            disabled={busy}
            checked={draft.listingType === 'introduction'}
            onChange={() => {
              setDraft((v) => ({
                ...v,
                listingType: 'introduction',
                partnerStatus: 'none',
                sponsored: false,
                specialOffer: '',
                benefits: [],
              }));
              setImages('');
              setPhotos([]);
            }}
          />
          紹介（お店とのやりとりなし。公開情報だけで紹介し、写真は載せません）
        </label>
        <label className="privacy-choice">
          <input
            type="radio"
            name="listingType"
            disabled={busy}
            checked={draft.listingType !== 'introduction'}
            onChange={() => setDraft((v) => ({ ...v, listingType: 'listing' }))}
          />
          掲載（店舗の了承・写真の権利を公開前に確認する）
        </label>
      </fieldset>
      {fields.map(([key, label, max]) => (
        <label key={key}>
          {label}
          <textarea
            rows={key === 'description' || key === 'experience' ? 3 : 1}
            required={['slug', 'name', 'region', 'area'].includes(key)}
            maxLength={max}
            disabled={busy || (key === 'slug' && Boolean(place))}
            value={typeof draft[key] === 'string' ? draft[key] : ''}
            onChange={(e) => setDraft((v) => ({ ...v, [key]: e.target.value }))}
          />
        </label>
      ))}
      <label>
        カテゴリ
        <select
          aria-label="カテゴリ"
          disabled={busy}
          required
          value={typeof draft.category === 'string' ? draft.category : ''}
          onChange={(e) =>
            setDraft((v) => ({ ...v, category: e.target.value }))
          }
        >
          <option value="">選んでください</option>
          {PLACE_CATEGORIES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        体験・サービス（1行に1件）
        <textarea
          rows={3}
          disabled={busy}
          value={services}
          onChange={(e) => setServices(e.target.value)}
        />
      </label>
      {draft.listingType !== 'introduction' && (
        <>
          <PlacePhotoPicker
            value={photos}
            disabled={busy}
            canUpload={Boolean(place?.slug)}
            onChange={(next) => {
              setPhotos(next);
              setImages(
                next
                  .filter((photo) => !photo.file)
                  .map((photo) => photo.url)
                  .join('\n'),
              );
            }}
          />
          <details>
            <summary>写真URLを使う場合（任意）</summary>
            <label>
              利用許可を確認する写真のURL（1行に1件・最大5件）
              <textarea
                rows={3}
                value={images}
                disabled={busy}
                onChange={(e) => {
                  setImages(e.target.value);
                  setPhotos([
                    ...photoChoices(
                      e.target.value
                        .split('\n')
                        .map((url) => url.trim())
                        .filter(Boolean),
                    ),
                    ...photos.filter((photo) => photo.file),
                  ]);
                }}
              />
            </label>
          </details>
        </>
      )}
      <fieldset>
        <legend>合う過ごし方（最大4つ）</legend>
        {Object.entries(PLACE_INTENTS).map(([id, label]) => (
          <label className="privacy-choice" key={id}>
            <input
              type="checkbox"
              disabled={busy}
              checked={
                Array.isArray(draft.recommendedFor) &&
                draft.recommendedFor.includes(id)
              }
              onChange={(e) =>
                setDraft((v) => ({
                  ...v,
                  recommendedFor: e.target.checked
                    ? [
                        ...(Array.isArray(v.recommendedFor)
                          ? v.recommendedFor
                          : []),
                        id,
                      ]
                    : (Array.isArray(v.recommendedFor)
                        ? v.recommendedFor
                        : []
                      ).filter((x) => x !== id),
                }))
              }
            />
            {label}
          </label>
        ))}
      </fieldset>
      {progress && <output aria-live="polite">{progress}</output>}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        下書きを保存する
      </button>
      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={onCancel}
      >
        編集を閉じる
      </button>
    </form>
  );
}
