import { BILLING_TERMS_VERSION } from './terms-version';
import { schoolParkAuth } from '@/lib/schoolpark/firebase';
/** Ask the server for a Stripe-hosted page (checkout or subscription management) and go there. */
export async function openBillingPage(operation: 'checkout' | 'portal', analyticsConsent=false,offerDigest?:string) {
  const user = schoolParkAuth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Plusの申し込みには、Camellia IDでのログインが必要です。');
  const token=await user.getIdToken();
  if(schoolParkAuth.currentUser?.uid!==user.uid)throw new Error('アカウントが変わりました。現在のアカウントで開き直してください。');
  let url = '',
    code = '';
  try {
    const response = await fetch('/api/camellia/checkout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation, ...(operation==='checkout'?{analyticsConsent,confirmation:{agreed:true,termsVersion:BILLING_TERMS_VERSION,offerDigest}}: {}) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    const body = (await response.json()) as { url?: string; error?: string };
    if(schoolParkAuth.currentUser?.uid!==user.uid)throw new Error('ACCOUNT_CHANGED');
    if (response.ok && typeof body.url === 'string') url = body.url;
    else code = typeof body.error === 'string' ? body.error : '';
  } catch {
    /* handled below */
  }
  if(code==='CONFIRMATION_REQUIRED')throw new Error('申し込み内容が更新されています。ページを読み込み直し、内容をご確認ください。');
  if (code === 'ALREADY_PLUS')
    throw new Error('お支払いはすでに完了しています。反映まで少しかかることがあります。もう一度申し込む必要はありません。');
  if (code === 'NO_SUBSCRIPTION') throw new Error('このアカウントには、管理できるお支払いがありません。');
  if (!/^https:\/\/(checkout|billing)\.stripe\.com\//.test(url))
    throw new Error('今は手続きを開けませんでした。少し時間をおいて、もう一度お試しください。');
  location.assign(url);
}
