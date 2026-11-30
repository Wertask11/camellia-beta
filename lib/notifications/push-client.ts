import { validNotificationPreferences, type NotificationPreferences } from './preferences';
import { schoolParkAuth } from '../schoolpark/firebase';
export type PushStatus = {
  deliveryReady: boolean;
  vapidPublicKey?: string;
  state?: 'loading'|'ready'|'disabled'|'login_required'|'profile_required'|'configuration_required'|'approval_required'|'error';
  preferences?:NotificationPreferences;
  registered?: boolean;
  revision?: number;
};
async function authHeaders() {
  const user = schoolParkAuth.currentUser;
  if (!user || user.isAnonymous) return undefined;
  return { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' };
}
export async function pushStatus(): Promise<PushStatus> {
  try {
    const owner = schoolParkAuth.currentUser?.uid;
    const headers = await authHeaders();
    if (!headers) return { deliveryReady: false, state: 'login_required' };
    const response = await fetch('/api/camellia/notification-settings', { headers, signal: AbortSignal.timeout(10000) });
    if (schoolParkAuth.currentUser?.uid !== owner) return { deliveryReady:false, state:'login_required' };
    const v = (await response.json()) as Record<string, unknown>;
    if (schoolParkAuth.currentUser?.uid !== owner) return { deliveryReady:false, state:'login_required' };
    if (!response.ok) return { deliveryReady:false, state:response.status===401?'login_required':v.error==='PROFILE_REQUIRED'?'profile_required':'error' };
    const saved = { registered:v.registered===true, revision:Number(v.revision??0), ...(validNotificationPreferences(v.preferences)?{preferences:v.preferences}:{}) };
    if (v.deliveryReady === true && typeof v.vapidPublicKey === 'string')
      return { ...saved, deliveryReady:true, state:'ready', vapidPublicKey:v.vapidPublicKey };
    return { ...saved, deliveryReady:false, state:v.state==='configuration_required'?'configuration_required':v.state==='approval_required'?'approval_required':'disabled' };
  } catch {
    return { deliveryReady: false, state: 'error' };
  }
}
export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
}
/** Must be called from a button press. No permission request or subscription happens automatically. */
export async function enablePushOnThisDevice(vapidPublicKey: string) {
  const owner=schoolParkAuth.currentUser?.uid;
  if(!owner||schoolParkAuth.currentUser?.isAnonymous)throw new Error('ログインしてください。');
  if (!pushSupported()) throw new Error('この端末やブラウザでは通知を受け取れません。iPhoneはホーム画面に追加したCamelliaから設定してください。');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('通知が許可されませんでした。端末の設定から変更できます。');
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/')), c=>c.charCodeAt(0));
  let subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const existing = subscription.options.applicationServerKey;
    const bytes = existing ? new Uint8Array(existing) : undefined;
    if (!bytes || bytes.length!==key.length || bytes.some((value,index)=>value!==key[index])) {
      if (!(await subscription.unsubscribe())) throw new Error('以前の通知設定を更新できませんでした。もう一度お試しください。');
      subscription=null;
    }
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:key });
  const headers = await authHeaders();
  if (!headers||schoolParkAuth.currentUser?.uid!==owner) throw new Error('アカウントが変わりました。通知設定を開き直してください。');
  const response = await fetch('/api/camellia/notification-settings', { method:'POST', headers, body:JSON.stringify({operation:'register',endpoint:subscription.endpoint}), signal:AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('通知の登録ができませんでした。少し時間をおいて試してください。');
}
