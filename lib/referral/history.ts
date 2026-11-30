import type { Firestore } from 'firebase-admin/firestore';
import { FieldPath } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import { ReferralError } from './service.js';
const valid=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
/** History has no invitee name, email, raw UID or recoverable invitation token. */
export async function referralHistory(db:Firestore,uid:string,after?:unknown){
 if(after!==undefined&&!valid(after))throw new ReferralError(400,'INVALID_REFERRAL');
 let query=db.collection(`${SERVER_ROOT}/referral_codes`).where('ownerUid','==',uid).orderBy(FieldPath.documentId()).limit(21);
 if(typeof after==='string')query=query.startAfter(after);
 const [codes,redemptions]=await Promise.all([query.get(),db.collection(`camellia_users/${uid}/admin/referral_history/items`).orderBy('createdAt','desc').limit(20).get()]);
 return {codes:codes.docs.slice(0,20).map(d=>({id:d.id,createdAt:d.data().createdAt,revoked:d.data().revoked===true,expiresAt:d.data().expiresAt??null})),nextCursor:codes.size>20?codes.docs[19].id:undefined,redemptions:redemptions.docs.map(d=>({id:d.id,createdAt:d.data().createdAt,rewarded:d.data().rewarded===true,expiresAt:d.data().expiresAt})),notice:'登録した方の個人情報は表示しません。履歴の整理で取得済み装飾は消えません。'};
}
export async function revokeReferral(db:Firestore,uid:string,id:unknown){
 if(!valid(id))throw new ReferralError(400,'INVALID_REFERRAL');
 const ref=db.doc(`${SERVER_ROOT}/referral_codes/${id}`);
 await db.runTransaction(async tx=>{const row=await tx.get(ref);if(row.data()?.ownerUid!==uid)throw new ReferralError(404,'INVALID_REFERRAL');tx.update(ref,{revoked:true,revokedAt:new Date().toISOString(),expiresAt:new Date()});});
 return {revoked:true};
}
