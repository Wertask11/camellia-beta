'use client';
import { openBillingPage } from '@/lib/billing/client';

import { useEffect, useState } from 'react';
import { inAppBrowser, IN_APP_GOOGLE_NOTE } from '@/lib/auth/in-app-browser';
import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { schoolParkAuth } from '@/lib/schoolpark/firebase';
import { captureAuthEvent } from '@/lib/analytics/posthog';
import { getLinkedCamelliaMethods, logoutCamellia, startLineLogin, startSchoolParkLogin, type LinkedCamelliaMethods } from '@/lib/auth/camellia';

export function AccountSettings({ distinctId }: { distinctId: string }) {
  const [user, setUser] = useState<User | null>(schoolParkAuth.currentUser);
  const [linked, setLinked] = useState<LinkedCamelliaMethods | null>(null);
  const [unknown, setUnknown] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(false);
  const [directId, setDirectId] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(schoolParkAuth, async (next) => {
    setUser(next);
    setLinked(null);
    setUnknown(false);
    setGoogleLinked(Boolean(next?.providerData.some((item) => item.providerId === GoogleAuthProvider.PROVIDER_ID)));
    if (!next || next.isAnonymous) {
      setDirectId(false);
      return;
    }
    const token = await next.getIdTokenResult().catch(() => null);
    setDirectId(token?.claims.camellia !== true && next.providerData.some((item) => [GoogleAuthProvider.PROVIDER_ID,'password'].includes(item.providerId)));
    getLinkedCamelliaMethods().then(setLinked).catch(() => setUnknown(true));
  }), []);

  const connect = (method: 'line' | 'schoolpark') => {
    setError('');
    if (directId) {
      setError('メールまたはGoogleだけで作成したIDへのLINE / SchoolPark連携は、現在未対応です。記録を分けないため、以前と同じ方法でお使いください。');
      return;
    }
    try {
      captureAuthEvent('account_link_started', { auth_method: method }, distinctId);
      if (method === 'line') startLineLogin();
      else startSchoolParkLogin();
    } catch {
      setError('うまくつながりませんでした。もう一度試してください。');
    }
  };

  const connectGoogle = async () => {
    if (!user) return;
    setError('');
    setBusy(true);
    captureAuthEvent('account_link_started', { auth_method: 'google' }, distinctId);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await linkWithPopup(user, provider);
      setUser(result.user);
      setGoogleLinked(true);
      captureAuthEvent('account_link_success', { auth_method: 'google' }, distinctId);
    } catch (cause) {
      const code = typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/account-exists-with-different-credential' || code === 'auth/email-already-in-use') {
        setError('このGoogleアカウントは別のCamelliaアカウントで使われています。データは自動で統合していません。以前使ったアカウントでログインしてください。');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google連携をキャンセルしました。');
      } else if (code === 'auth/popup-blocked') {
        setError('ポップアップがブロックされました。このサイトのポップアップを許可して再度お試しください。');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Google連携は現在準備中です。');
      } else if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
        setError('このアプリ内ブラウザではGoogle連携を開けません。右上のメニューから「Safari（ブラウザ）で開く」を選んで、もう一度お試しください。');
      } else if (code === 'auth/provider-already-linked') {
        setGoogleLinked(true);
        setError('このアカウントには、すでにGoogleが連携されています。');
      } else if (code === 'auth/requires-recent-login' || code === 'auth/user-token-expired') {
        setError('安全のため、いったんログアウトしてもう一度ログインしてから、連携してください。');
      } else {
        setError(`Googleを連携できませんでした。通信を確認して再度お試しください。${code ? `（${code}）` : ''}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    try {
      await logoutCamellia();
      setError('ログアウトしました。保存済みデータはこの端末に残っています。');
    } catch {
      setError('ログアウトできませんでした。もう一度お試しください。');
    }
  };

  const account = Boolean(user && !user.isAnonymous);
  const state = (value: boolean | undefined) => value === undefined
    ? unknown ? '確認できませんでした' : '確認しています…'
    : value ? 'つながっています' : 'まだつながっていません';

  return (
    <section className="panel">
      <h2>アカウント</h2>
      {account ? <p>✓ Camelliaアカウントに接続中</p> : <p className="empty">ログアウト中です。保存済みデータはこの端末に残っています。</p>}
      {account && <ul className="linked-methods"><li><span>LINE</span><b>{state(linked?.line)}</b></li><li><span>SchoolPark Passport</span><b>{state(linked?.schoolpark)}</b></li></ul>}
      {account && (googleLinked
        ? <p className="account-provider-state">✓ Google連携済み</p>
        : <><button className="settings-link" disabled={busy || directId} onClick={() => void connectGoogle()}>{busy ? 'Googleに接続しています…' : 'Googleアカウントもつなぐ'}</button>{inAppBrowser() && <p className="meta">{IN_APP_GOOGLE_NOTE}</p>}</>)}
      {account && (unknown || linked && !linked.schoolpark) && <button className="settings-link" disabled={directId} onClick={() => connect('schoolpark')}>SchoolPark Passportもつなぐ</button>}
      {account && (unknown || linked && !linked.line) && <button className="settings-link" disabled={directId} onClick={() => connect('line')}>LINEもつなぐ</button>}
      {directId && <small className="account-link-limit">Googleだけで作成したアカウントでは、LINE / Passportを同じ記録へつなぐ操作は未対応です。以前LINEを使っていた方は、LINEでログインしてからGoogleをつないでください。</small>}
      {account && <button className="settings-link" onClick={() => { void openBillingPage('portal').catch(()=>setError('お支払いの管理を開けませんでした。接続を確かめて、もう一度お試しください。')); }}>支払い履歴・解約を開く</button>}
      {account && <button className="settings-link" onClick={() => {void (async()=>{try{const token=await user!.getIdToken();const response=await fetch('/api/camellia/billing-analytics',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({operation:'stop'})});if(!response.ok)throw new Error();setError('支払いの利用状況の計測を停止しました。契約や通常の利用には影響しません。');}catch{setError('計測の停止を確認できませんでした。もう一度お試しください。');}})();}}>支払いの利用状況の計測を停止する</button>}
      {account && <button className="settings-link" onClick={() => void leave()}>ログアウト</button>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <small>つないだ方法なら、どちらでログインしても同じ記録に戻ります。別のCamelliaアカウントで使っている方法は、記録を守るため自動ではつなぎません。ログアウトしても保存済みデータは削除されません。</small>
    </section>
  );
}
