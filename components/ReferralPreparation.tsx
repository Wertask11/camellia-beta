'use client';
import { useEffect, useState } from 'react';
import type {AnalyticsEventName} from '@/types';
type Track=(name:AnalyticsEventName)=>void;
import { issueReferralLink, referralLinksReady, manageReferral, type ReferralHistory, referralNotice } from '@/lib/referral/client';

function referralError(code: string) {
  if (code === 'SLOW_DOWN') return '少し時間をおいてから、もう一度お試しください。';
  if (code === 'PROFILE_REQUIRED' || code === 'LOGIN_REQUIRED' || code === 'INVITE_REQUIRED')
    return '招待リンクを作るには、Camellia IDでのログインと最初の登録が必要です。';
  return 'いまは招待リンクを作れませんでした。時間をおいてお試しください。';
}

function ReferralLink({onTrack}:{onTrack?:Track}) {
  const [history,setHistory]=useState<ReferralHistory>();
  const [link, setLink] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [error, setError] = useState('');
  const create = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setLink(await issueReferralLink());onTrack?.('referral_link_created');
    } catch (e) {
      setError(referralError(e instanceof Error ? e.message : ''));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNotice('リンクをコピーしました。');
    } catch {
      setNotice('コピーできませんでした。リンクを長押しして選んでください。');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: 'Camellia', text: '今日の自分に合う選択肢を見つけるCamelliaに招待します。', url: link });
    } catch {
      /* The person closed the share sheet; the link stays on screen. */
    }
  };
  return (
    <details className="my-feature-preferences">
      <summary>友だちを招待する</summary>
      <section className="panel referral-panel">
        <h2>好きな体験を、誰かに伝える</h2>
        <p>
          招待リンクから新しく登録した方は、Plusを7日間無料で試せます。招待した方には、My
          Treeの飾りを選ぶ権利がつきます（日本時間の暦月で3件まで）。取得した飾りはFree・Plusのどちらでも永久に保有できます。
        </p>
        <p className="meta">
          体験が終わっても自動で課金されることはありません。リンクには名前や記録は含まれません。紹介数のランキングはありません。
        </p>
        {error && <p role="alert">{error}</p>}
        <p className="meta">紹介そのものの回数に上限はありません。月4件目以降の無料体験の扱いはキャンペーン条件によります。</p>
        <button className="settings-link" disabled={busy} onClick={()=>{setBusy(true);void manageReferral('list').then(setHistory).catch(()=>setError('招待の履歴を確認できませんでした。')).finally(()=>setBusy(false));}}>作成した招待・成立履歴を確認する</button>
        {history&&<section aria-label="招待の履歴">{history.codes.map((code,index)=><div key={code.id}><p>招待リンク {index+1} · {new Date(code.createdAt).toLocaleDateString('ja-JP')} · {code.revoked?'取り消し済み':'発行済み'}</p>{!code.revoked&&<button disabled={busy} onClick={()=>{setBusy(true);void manageReferral('revoke',{id:code.id}).then(()=>{setHistory(old=>old?{...old,codes:old.codes.map(c=>c.id===code.id?{...c,revoked:true}:c)}:old);onTrack?.('referral_link_revoked');}).catch(()=>setError('招待を取り消せませんでした。')).finally(()=>setBusy(false));}}>この招待リンクを取り消す</button>}</div>)}{history.nextCursor&&<button disabled={busy} onClick={()=>{setBusy(true);void manageReferral('list',{after:history.nextCursor}).then(next=>setHistory(old=>old?{...next,codes:[...old.codes,...next.codes]}:next)).catch(()=>setError('続きの履歴を確認できませんでした。')).finally(()=>setBusy(false));}}>以前の招待リンクを見る</button>}<h3>最近成立した招待</h3>{history.redemptions.map(item=><p key={item.id}>{new Date(item.createdAt).toLocaleDateString('ja-JP')} · {item.rewarded?'装飾選択権を取得':'紹介が成立'}</p>)}<small>相手の名前や記録は表示しません。取り消しても取得済みの装飾や無料体験は変更しません。</small></section>}
        {link ? (
          <>
            <output className="referral-link">{link}</output>
            <div className="referral-actions">
              <button className="secondary-button" onClick={() => void copy()}>リンクをコピー</button>
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button className="secondary-button" onClick={() => void share()}>共有する</button>
              )}
            </div>
            {notice && <p className="meta" aria-live="polite">{notice}</p>}
          </>
        ) : (
          <button className="primary" disabled={busy} onClick={() => void create()}>
            {busy ? '作っています…' : '招待リンクを作る'}
          </button>
        )}
      </section>
    </details>
  );
}

function ReferralStatus(){const [notice,setNotice]=useState('');useEffect(()=>{const update=()=>setNotice(referralNotice());update();window.addEventListener('camellia-referral-status',update);return()=>window.removeEventListener('camellia-referral-status',update);},[]);return notice?<output className="meta">{notice}</output>:null;}
export function ReferralPreparation({onTrack}:{onTrack?:Track}) {
  if (referralLinksReady) return <><ReferralStatus/><ReferralLink onTrack={onTrack}/></>;
  return (
    <details className="my-feature-preferences">
      <summary>紹介とPlus体験（準備中）</summary>
      <section className="panel">
        <h2>好きな体験を、誰かに伝える</h2>
        <p>
          紹介制度はまだ始まっていません。開始後は、紹介から新しく登録した方にPlusの7日間体験、紹介した方には月3件までMy
          Treeの装飾を選べる特典を予定しています。
        </p>
        <p className="meta">
          体験終了後の自動課金はありません。装飾は一度選ぶと保持でき、Freeでも使える方針です。装飾のデザイン・体験のAI枠・開始条件は確認中です。紹介数のランキングや木の成長点は作りません。今は紹介リンクを発行しません。
        </p>
      </section>
    </details>
  );
}
