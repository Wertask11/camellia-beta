/** Explicit operator intake only. No public reads or seed batches create/publish this record. */
import {FieldPath,type Firestore,type QuerySnapshot} from 'firebase-admin/firestore';
import type {Auth} from 'firebase-admin/auth';
import input from '../../data/place-listings/cafe-studio-miyabi.draft.json' with {type:'json'};
import {SERVER_ROOT} from '../server/admin.js';
import {validatePlace} from './model.js';
import {PlaceService,PlaceError,type PlaceOperator} from './service.js';
export async function miyabiOperator(auth:Pick<Auth,'getUser'>,uid:string){
 if(!/^[^/\\]{1,128}$/.test(uid))throw new PlaceError(403,'OPERATOR_REQUIRED');
 const user=await auth.getUser(uid);
 if(user.disabled||user.providerData?.some(p=>p.providerId==='password')&&user.emailVerified!==true||!(user.customClaims?.camelliaPlaceOperator===true||user.customClaims?.camelliaAdmin===true))throw new PlaceError(403,'OPERATOR_REQUIRED');
 return{uid:user.uid,operator:true};
}
export function miyabiDraft(){return validatePlace(structuredClone(input));}
const compact=(value:unknown)=>typeof value==='string'?value.normalize('NFKC').replace(/\s/g,'').toLowerCase():'';
const address=(value:unknown)=>compact(value).replace(/^福岡県/,'').replace(/[−‐‑–—ー]/g,'-').replace(/丁目|番地?|号/g,'-').replace(/2(?:階|f)$/,'@2f').replace(/-@/,'@');
const phone=(value:unknown)=>typeof value==='string'?value.replace(/^\+81/,'0').replace(/\D/g,''):'';
function site(value:unknown){try{const u=new URL(String(value));return u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/+$/,'');}catch{return '';}}
export function matchesMiyabi(slug:string,value:Record<string,unknown>){
 const target=miyabiDraft();return slug===target.slug||compact(value.name)===compact(target.name)||site(value.officialUrl)===site(target.officialUrl)||address(value.address)===address(target.address)||phone(value.phone)===phone(target.phone);
}
class DuplicateDraft extends Error{constructor(readonly matches:Array<{slug:string;status:string}>){super('EXISTING_PLACE');}}
function matches(records:QuerySnapshot){
 if(records.size>200)throw new PlaceError(409,'DUPLICATE_SCAN_INCOMPLETE');
 return records.docs.filter(d=>matchesMiyabi(d.id,d.data())).map(d=>({slug:d.id,status:String(d.data().status??'unknown')}));
}
/** Same operator authorization and audited save as the current Place UI. No publish/update path. */
export async function stageMiyabiDraft(db:Firestore,identity:PlaceOperator,apply=false){
 if(identity.operator!==true||!/^([^/\\]{1,128})$/.test(identity.uid))throw new PlaceError(403,'OPERATOR_REQUIRED');
 const access=db.doc(`camellia_users/${identity.uid}/admin/access`);
 const active=async()=>{if((await access.get()).data()?.suspended===true)throw new PlaceError(403,'SUSPENDED');};
 await active();
 const query=()=>db.collection(`${SERVER_ROOT}/places`).orderBy(FieldPath.documentId()).limit(201);
 if(!apply){const existing=matches(await query().get());return{outcome:existing.length?'existing':'would_create',status:existing.length?'unchanged':'draft',matches:existing};}
 try{
  await new PlaceService(db).change(identity,'save',{place:miyabiDraft(),expectedUpdatedAt:null},async tx=>{
   if((await tx.get(access)).data()?.suspended===true)throw new PlaceError(403,'SUSPENDED');
   const existing=matches(await tx.get(query()));if(existing.length)throw new DuplicateDraft(existing);
  });
  return{outcome:'created',status:'draft',slug:input.slug};
 }catch(error){
  if(error instanceof DuplicateDraft)return{outcome:'existing',status:'unchanged',matches:error.matches};
  if(error instanceof PlaceError&&error.status===409&&error.code==='INVALID_TRANSITION'){
   await active();
   const existing=matches(await query().get());if(existing.length)return{outcome:'existing',status:existing.length?'unchanged':'draft',matches:existing};
  }
  throw error;
 }
}
