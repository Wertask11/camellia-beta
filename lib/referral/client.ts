import type {CamelliaState} from '@/types';
import {forwardEvent} from '../analytics/posthog';
import {analyticsDeployment} from '../analytics/deployment';
/** Public build switch; the server still decides whether a campaign is accepting. */
const REFERRAL_INTEGRATION_READY = import.meta.env?.VITE_REFERRAL_ENABLED === 'true';
import { schoolParkAuth } from '../schoolpark/firebase';
const KEY = 'camellia-referral-registration';
const NOTICE_KEY='camellia-referral-status';
const notices={pending:'紹介の適用を確認しています。登録の確認はリンクを開いてから10分以内に完了してください。',applied:'紹介のPlus体験が適用されました。自動課金はありません。',expired:'紹介の登録確認が時間切れになりました。特典は適用していません。運営へお問い合わせください。',unavailable:'紹介特典を適用できませんでした。登録や普段の無料利用には影響しません。',retry:'紹介特典の確認を完了できませんでした。通信が戻った後の保存時に再確認します。'};
export function referralNotice(){try{const v=JSON.parse(localStorage.getItem(NOTICE_KEY)||'null');return v&&typeof v.status==='string'&&Object.hasOwn(notices,v.status)&&Date.now()-v.at<86400000?notices[v.status as keyof typeof notices]:'';}catch{return '';}}
function saveNotice(status:keyof typeof notices){try{localStorage.setItem(NOTICE_KEY,JSON.stringify({status,at:Date.now()}));window.dispatchEvent(new Event('camellia-referral-status'));}catch{/* No personal records are changed. */}}
let completing = false;
export function clearPendingReferral() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* No personal record is changed. */
  }
}
let capturePromise:Promise<void>|undefined;
export function captureReferralRegistration(){return capturePromise??=captureRegistration();}
async function captureRegistration() {
  const url = new URL(location.href),
    token = url.searchParams.get('referral');
  if (!token) return;
  saveNotice('pending');
  url.searchParams.delete('referral');
  history.replaceState({}, '', url.pathname + url.search + url.hash);
  clearPendingReferral();
  if (
    !REFERRAL_INTEGRATION_READY ||
    (schoolParkAuth.currentUser && !schoolParkAuth.currentUser.isAnonymous) ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  )
    return;
  try {
    await schoolParkAuth.authStateReady();
    const anonymous=schoolParkAuth.currentUser;
    if(anonymous&&!anonymous.isAnonymous)return;
    const captureHeaders:Record<string,string>={'Content-Type':'application/json'};
    if(anonymous?.isAnonymous)captureHeaders.Authorization=`Bearer ${await anonymous.getIdToken()}`;
    const response = await fetch('/api/camellia/referral', {
        method: 'POST',
        headers: captureHeaders,
        body: JSON.stringify({ operation: 'capture', token }),
        signal: AbortSignal.timeout(10000),
      }),
      v = (await response.json()) as { intent?: unknown; expiresAt?: unknown };
    if (
      response.ok &&
      typeof v.intent === 'string' &&
      typeof v.expiresAt === 'string' &&
      Number.isFinite(Date.parse(v.expiresAt))
    )
      localStorage.setItem(
        KEY,
        JSON.stringify({ token, intent: v.intent, expiresAt: v.expiresAt }),
      );
    else saveNotice('unavailable');
  } catch {
    saveNotice('retry'); /* Do not interrupt Check-first onboarding. */
  }
}
/** Called after the first successful account sync. No private content or client-created account timestamp. */
export async function completePendingReferral(uid: string,state?:CamelliaState) {
  if (!REFERRAL_INTEGRATION_READY || completing) return;
  await capturePromise;
  let pending;
  try {
    pending = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    clearPendingReferral();
    return;
  }
  if (!pending) return;
  if (
    typeof pending.token !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(pending.token) ||
    typeof pending.intent !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(pending.intent) ||
    typeof pending.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(pending.expiresAt))
  ) {
    clearPendingReferral();
    return;
  }
  if (
    Date.parse(pending.expiresAt) <= Date.now() ||
    (pending.uid && pending.uid !== uid)
  ) {
    saveNotice('expired');clearPendingReferral();
    return;
  }
  const user = schoolParkAuth.currentUser;
  if (!user || user.isAnonymous || user.uid !== uid) return;
  completing = true;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...pending, uid }));
    const token = await user.getIdToken();
    if (schoolParkAuth.currentUser?.uid !== uid) return;
    const response = await fetch('/api/camellia/referral', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        operation: 'complete',
        token: pending.token,
        intent: pending.intent,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result=await response.json().catch(()=>({}));
    if(response.ok&&result&&typeof result==='object'&&'granted' in result&&result.granted===true){
      saveNotice('applied');
      const value=result as Record<string,unknown>;
      // Stable server receipt, random profile ID and original timestamp. Never UID, invite token or text.
      if(state&&state.profile.id!==uid&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(state.profile.id)&&schoolParkAuth.currentUser?.uid===uid&&typeof value.receiptId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.receiptId)&&typeof value.createdAt==='string'&&Number.isFinite(Date.parse(value.createdAt)))
        try{forwardEvent({id:value.receiptId,name:'referral_granted',createdAt:value.createdAt,properties:{...analyticsDeployment(),plan:'plus',id_state:'obtained',experience_version:'free_id_v1'}},state);}catch{/* Analytics must not undo a successful registration. */}
    }
    else saveNotice(response.status>=500?'retry':'unavailable');
    if (response.ok || [400, 403, 404, 409].includes(response.status)) {
      const current = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (current?.intent === pending.intent && current.uid === uid)
        clearPendingReferral();
    }
  } catch {
    saveNotice('retry'); /* Retry only after another successful sync, within the same intent expiry. */
  } finally {
    completing = false;
  }
}
export const referralLinksReady = REFERRAL_INTEGRATION_READY;
/** Issues a new personal invite link. The token is the only secret; nothing personal goes into the URL. */
export async function issueReferralLink(): Promise<string> {
  const user = schoolParkAuth.currentUser;
  if (!user || user.isAnonymous) throw new Error('LOGIN_REQUIRED');
  const response = await fetch('/api/camellia/referral', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ operation: 'issue' }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await response.json().catch(() => ({}))) as { token?: unknown; error?: unknown };
  if (!response.ok || typeof data.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.token))
    throw new Error(typeof data.error === 'string' ? data.error : 'REFERRAL_NOT_AVAILABLE');
  return `${location.origin}/?referral=${data.token}`;
}

export type ReferralHistory={codes:{id:string;createdAt:string;revoked:boolean;expiresAt:string|null}[];nextCursor?:string;redemptions:{id:string;createdAt:string;rewarded:boolean;expiresAt:string}[]};
export async function manageReferral(operation:'list'|'revoke',input:{id?:string;after?:string}={}){
 const user=schoolParkAuth.currentUser;if(!user||user.isAnonymous)throw new Error('LOGIN_REQUIRED');
 const response=await fetch('/api/camellia/referral',{method:'POST',headers:{Authorization:`Bearer ${await user.getIdToken()}`,'Content-Type':'application/json'},body:JSON.stringify({operation,...input}),signal:AbortSignal.timeout(15000)});
 if(schoolParkAuth.currentUser?.uid!==user.uid)throw new Error('ACCOUNT_CHANGED');
 if(!response.ok)throw new Error('UNAVAILABLE');return await response.json() as ReferralHistory;
}
