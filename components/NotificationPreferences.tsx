'use client';
import { saveServerNotificationPreferences } from '@/lib/notifications/client';
import { useEffect, useState, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { schoolParkAuth } from '@/lib/schoolpark/firebase';
import { enablePushOnThisDevice, pushStatus, type PushStatus } from '@/lib/notifications/push-client';
import {
  NOTIFICATION_TOPICS,
  safeNotificationPreview,
  type NotificationPreferences as Preferences,
} from '@/lib/notifications/preferences';
export function NotificationPreferences({
  value,
  onSave,
}: {
  value?: Preferences;
  onSave: (value: Preferences) => void;
}) {
  const [requested, setRequested] = useState(value?.requested ?? false),
    [topics, setTopics] = useState<Preferences['topics']>(value?.topics ?? []),
    [frequency, setFrequency] = useState<Preferences['frequency'] | ''>(
      value?.frequency ?? '',
    ),
    [saved, setSaved] = useState(false),
    [serverSaved, setServerSaved] = useState<boolean | null>(null),
    [busy, setBusy] = useState(false),
    [push, setPush] = useState<PushStatus>({ deliveryReady: false, state: 'loading' }),
    [pushMessage, setPushMessage] = useState('');
  const dirty=useRef(false);
  const refresh = async () => setPush(await pushStatus());
  useEffect(() => {
    let active = true;
    let sequence = 0;
    const check = () => {
      const request = ++sequence;
      void pushStatus().then(v => { if (!active || request !== sequence) return; setPush(v); if(v.preferences&&!dirty.current){setRequested(v.preferences.requested);setTopics(v.preferences.topics);setFrequency(v.preferences.frequency);setSaved(true);setServerSaved(true);} });
    };
    const unsubscribe = onAuthStateChanged(schoolParkAuth, check);
    window.addEventListener('focus',check);
    window.addEventListener('online',check);
    check();
    return () => { active=false; unsubscribe(); window.removeEventListener('focus',check); window.removeEventListener('online',check); };
  }, []);
  const live = push.deliveryReady;
  const preview = safeNotificationPreview();
  return (
    <details className="my-feature-preferences">
      <summary>{live ? '通知の設定' : push.state==='disabled' ? '通知の好み（配信は停止中）' : '通知の設定を確認する'}</summary>
      <section className="panel">
        <p>
          {live
            ? '通知は1日1回まで、週に3回までです。希望を保存したあと、この端末で「通知を受け取る」を押してください。いつでも止められます。通知を希望しなくても基本機能は使えます。'
            : push.state==='login_required' ? '通知を受け取るには、記録を引き継いだCamellia IDで入ってください。基本機能はそのまま使えます。'
            : push.state==='profile_required' ? '最初の登録を済ませると、通知の設定を確認できます。'
            : push.state==='loading' ? '通知を利用できるか確認しています。'
            : push.state==='error' ? '通知の状態を確認できませんでした。接続を確かめて、もう一度確認してください。'
            : push.state==='configuration_required'||push.state==='approval_required' ? '通知サービスの準備を確認しています。希望だけを保存できます。受信の許可は利用できるようになってから確認します。'
            : '運営側で配信を停止しています。ここでは希望だけを保存できます。再開しても、この端末で許可するまで通知は始まりません。'}
        </p>
        <button className="settings-link" onClick={() => void refresh()}>通知の状態をもう一度確認する</button>
        {live && push.registered && <p className="meta">アカウントに通知の登録があります。この端末の受信には、ブラウザの許可と端末登録が必要です。</p>}
        <label className="privacy-choice">
          <input
            type="checkbox"
            checked={requested}
            onChange={(e) => {
              dirty.current=true;
              setRequested(e.target.checked);
              setSaved(false);
            }}
          />
          {live ? '通知を希望する' : '配信が始まったら通知を希望する'}
        </label>
        {Object.entries(NOTIFICATION_TOPICS).map(([id, label]) => (
          <label className="privacy-choice" key={id}>
            <input
              type="checkbox"
              checked={topics.includes(id as keyof typeof NOTIFICATION_TOPICS)}
              onChange={(e) => {
                dirty.current=true;
                setTopics((t) =>
                  e.target.checked
                    ? [...t, id as keyof typeof NOTIFICATION_TOPICS]
                    : t.filter((x) => x !== id),
                );
                setSaved(false);
              }}
            />
            {label}
          </label>
        ))}
        <label>
          希望する頻度
          <select
            aria-label="希望する通知頻度"
            value={frequency}
            onChange={(e) => {
              dirty.current=true;setFrequency(e.target.value as typeof frequency);
              setSaved(false);
            }}
          >
            <option value="">選んでください</option>
            <option value="daily">1日に1回まで（週3回まで）</option>
            <option value="weekly">週に1回まで</option>
            <option value="monthly">月に1回まで</option>
          </select>
        </label>
        <p className="meta">
          ロック画面の表示例：{preview.title} · {preview.body}
          　Checkや会話の内容、Circleのテーマは表示しません。
        </p>
        <button
          className="secondary-button"
          disabled={busy || (requested && (!topics.length || !frequency))}
          onClick={async () => {
            const preferences: Preferences = {
              requested,
              topics: requested ? topics : [],
              frequency: frequency || 'weekly',
              updatedAt: new Date().toISOString(),
            };
            onSave(preferences);
            setSaved(true);
            setServerSaved(null);
            setBusy(true);
            try {
              setServerSaved(
                await saveServerNotificationPreferences(preferences),
              );
            } catch {
              setServerSaved(false);
            } finally {
              setBusy(false);
            }
          }}
        >
          通知の好みを保存する
        </button>
        {saved && (
          <output>
            {live ? '希望を保存しました。' : '希望を保存しました。通知配信は始まりません。'}
            {serverSaved === true
              ? 'アカウントにも希望を保存しました。'
              : serverSaved === false
                ? '通知サービスへの保存は確認できていません。接続を確認して、もう一度保存してください。'
                : ''}
          </output>
        )}
        {live && requested && saved && serverSaved && (
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setPushMessage('');
              try {
                await enablePushOnThisDevice(push.vapidPublicKey!);
                await refresh();
                setPushMessage('この端末で通知を受け取れるようになりました。');
              } catch (e) {
                setPushMessage(e instanceof Error ? e.message : '通知を設定できませんでした。');
              } finally {
                setBusy(false);
              }
            }}
          >
            この端末で通知を受け取る
          </button>
        )}
        {pushMessage && <output>{pushMessage}</output>}
      </section>
    </details>
  );
}
