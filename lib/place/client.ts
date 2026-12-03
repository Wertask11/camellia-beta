import { schoolParkAuth } from '../schoolpark/firebase';
import type { Place } from './model';
export async function placeRequest(
  query = '',
  body?: Record<string, unknown>,
  operator = false,
) {
  const requestUid=schoolParkAuth.currentUser?.uid;
  const headers: Record<string, string> = {};
  if (body || operator || schoolParkAuth.currentUser) {
    const user = schoolParkAuth.currentUser;
    if (!user) throw new Error('ログインしてください。');
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  if (body) headers['Content-Type'] = 'application/json';
  try {
    const response = await fetch(`/api/camellia/place${query}`, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(body?.operation==='uploadPhoto'?45000:15000),
    });
    const data = (await response.json()) as {
      places: Place[];
      place: Place;
      nextCursor?: string;
      slug?: string;
      photoId?: string;
      url?: string;
      matches?: Array<{slug:string;status:string}>;
      operator?: boolean;
      canPublish?:boolean;
      counts?:Record<string,number>;
      visitConfirmation?:string;
      error?: string;
    };
    if(headers.Authorization&&schoolParkAuth.currentUser?.uid!==requestUid)throw new Error('利用者が切り替わりました。もう一度開いてください。');
    if (!response.ok)
      throw new Error(
        data.error === 'PHOTO_STORAGE_UNAVAILABLE' ? '写真を保存できませんでした。選んだ写真はそのままにして、少し待ってからもう一度保存してください。'
        : data.error === 'PHOTO_SAVE_DRAFT_FIRST' ? '基本情報を下書き保存してから、写真を追加してください。'
        : data.error === 'PHOTO_TOO_LARGE' ? '写真は1枚3MB以内にしてください。'
        : data.error === 'PHOTO_QUOTA' ? '未使用の写真を削除してから、もう一度お試しください。'
        : data.error === 'INVALID_PHOTO' ? 'JPEG・PNG・WebP形式の写真を選んでください。'
        : data.error === 'PHOTO_CONFLICT' ? '写真の保存状態が変わりました。もう一度写真を選んで保存してください。'
        : data.error === 'SLOW_DOWN' ? '操作が続いています。少し待ってからお試しください。'
        : data.error === 'NOT_FOUND'
          ? 'この場所は今は公開されていません。'
          : data.error === 'OPERATOR_REQUIRED'
            ? '運営担当者のみ利用できます。'
            : data.error === 'REVIEW_REQUIRED'
              ? '実在情報と掲載内容を確認してから公開してください。'
              : data.error === 'INVALID_TRANSITION'
                ? '掲載状態が変わっています。一覧を確認してください。'
                : '今はつながりにくいようです。少し時間をおいて試してください。',
      );
    return data;
  } catch (error) {
    if (
      error instanceof Error &&
      !['TypeError', 'TimeoutError', 'AbortError', 'SyntaxError'].includes(
        error.name,
      )
    )
      throw error;
    throw new Error(
      '今はつながりにくいようです。少し時間をおいて試してください。',
    );
  }
}
