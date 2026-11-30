import {completePendingReferral} from '../referral/client';
import {clearOwnedFreeTransfer} from '../free/handover';
import {serializeConversationState} from '@/lib/conversation/persistence';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  runTransaction,
  type DocumentReference,
} from 'firebase/firestore';
import type { CamelliaState } from '@/types';
import {
  currentSchoolParkUser,
  schoolParkAuth,
  schoolParkDb,
} from './firebase';
import { mapCamelliaState } from './map';
import { hasPersonalData, remoteContainedInLocal, restoreArchive } from './restore';
import { CAMELLIA_SYNC_DELETE_COLLECTIONS, deleteCamelliaData, syncedOwnerUids } from './delete';

const SENT_KEY = 'camellia-sync-sent';
const CONFLICT_KEY = 'camellia-sync-conflict';
const WAIT_MS = 1500;
let latestState: CamelliaState | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let syncing: Promise<void> | null = null;
let rerunRequested = false;
let passportCache: { uid: string; value: string } | null = null;
let preparedUid: string | null = null;
const OWNER_KEY = 'camellia-cache-owner';
const CLOUD_KEY = 'camellia-cloud-version:';
export type SyncStatus={phase:'idle'|'pending'|'saved'|'error';at?:string;error?:string};
let syncStatus:SyncStatus={phase:'idle'};
const listeners=new Set<()=>void>();
export const getSyncStatus=()=>syncStatus;
export function subscribeSyncStatus(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function notifySync(status:SyncStatus){syncStatus=status;listeners.forEach(listener=>listener());}
function rootSignature(data:Record<string,unknown>|undefined){return fingerprint(JSON.stringify(data?Object.fromEntries(Object.keys(data).sort().map(key=>[key,data[key]])):null));}
/** The person's choice on the record-conflict screen. 'remote' opens the account's records (this device's are
 * kept aside). Only while the account has no records yet: 'adopt' uses this device's records in it, and
 * 'fresh' starts it empty (this device's are kept aside). */
export type AccountChoice = 'remote' | 'adopt' | 'fresh';
export async function prepareSchoolParkAccount(state: CamelliaState, uid: string, choice: AccountChoice | boolean = false, fresh?: CamelliaState) {
  const useRemote = choice === true || choice === 'remote';
  const intoEmpty = choice === 'adopt' || choice === 'fresh';
  preparedUid = null;
  latestState = null;
  if(timer){clearTimeout(timer);timer=null;}
  const owner = localStorage.getItem(OWNER_KEY);
  const foreignSync=Object.keys(localStorage).some(key=>key.startsWith(`${SENT_KEY}:`)&&key!==`${SENT_KEY}:${uid}`);
  const otherAccount=!useRemote&&!intoEmpty&&hasPersonalData(state)&&(owner?owner!==uid:foreignSync);
  const user = await currentSchoolParkUser();
  if (!user || user.uid !== uid || user.isAnonymous) throw new Error('ACCOUNT_REQUIRED');
  const root = await getDoc(reference(uid, ''));
  // This device's records belong to another account. If this account has none yet, say so: the person can go
  // back to the method they used before, or choose what to do with this new account.
  if(otherAccount)throw new Error(root.exists()?'IDENTITY_CONFLICT':'IDENTITY_CONFLICT_EMPTY_ACCOUNT');
  if(intoEmpty&&root.exists())throw new Error('IDENTITY_CONFLICT');
  if(choice==='fresh'&&!fresh)throw new Error('FRESH_STATE_REQUIRED');
  if(root.data()?.archiveSyncInProgress&&(!owner||useRemote))throw new Error('REMOTE_SYNC_INCOMPLETE');
  if(root.data()?.personalDeleteInProgress)throw new Error('PERSONAL_DELETE_IN_PROGRESS');
  const version=rootSignature(root.data());
  const known=localStorage.getItem(CLOUD_KEY+uid);
  if(!useRemote&&!intoEmpty&&owner===uid&&!root.exists()&&known&&known!==rootSignature(undefined)&&hasPersonalData(state))throw new Error('REMOTE_RECORDS_REMOVED');
  // The account changed since this device last confirmed it. Usually another device; but if the app closed
  // while this device's own write was in flight, the write landed and only its confirmation was lost.
  const unconfirmed=!useRemote&&owner===uid&&root.exists()&&known!==version;
  let result = choice==='fresh'&&fresh ? fresh : state;
  if((useRemote||choice==='fresh')&&hasPersonalData(state))localStorage.setItem(`camellia-local-backup:${state.profile.id}:${Date.now()}`,JSON.stringify(serializeConversationState(state)));
  if (root.exists() && (!owner || useRemote || unconfirmed)) {
    const records = await getDocs(collection(schoolParkDb, 'camellia_users', uid, 'imports'));
    const afterRead=await getDoc(reference(uid,''));
    if(afterRead.data()?.archiveSyncInProgress||rootSignature(afterRead.data())!==version)throw new Error(unconfirmed?'SYNC_CONFLICT':'REMOTE_SYNC_INCOMPLETE');
    let remote:CamelliaState|null;
    try{remote = restoreArchive(records.docs.map(item=>item.data()), state);}catch(error){if(unconfirmed)throw new Error('SYNC_CONFLICT');throw error;}
    // Lossless only: the account holds nothing this device lacks (same or older versions of its records).
    const contained=remote!==null&&remoteContainedInLocal(remote,state);
    if(unconfirmed&&!contained)throw new Error('SYNC_CONFLICT');
    // A β device first signing in on v1: this device already synced to this account (β sent markers, no
    // later conflict), and the account holds nothing this device lacks. Keep the device's records then.
    const legacyOwner=!useRemote&&!owner&&Object.keys(readSent(uid)).length>0&&!localStorage.getItem(`${CONFLICT_KEY}:${uid}`)&&contained;
    if (!useRemote && hasPersonalData(state) && !legacyOwner && !unconfirmed) throw new Error('SYNC_CONFLICT');
    if (!remote) throw new Error('REMOTE_RESTORE_UNAVAILABLE');
    result = legacyOwner || unconfirmed ? state : remote;
  }
  if(useRemote&&!root.exists())throw new Error('REMOTE_RESTORE_UNAVAILABLE');
  if (schoolParkAuth.currentUser?.uid !== uid) throw new Error('ACCOUNT_CHANGED');
  if(useRemote||intoEmpty){localStorage.removeItem(`${CONFLICT_KEY}:${uid}`);localStorage.removeItem(`${SENT_KEY}:${uid}`);}
  localStorage.setItem(CLOUD_KEY+uid,version);
  localStorage.setItem(OWNER_KEY,uid);
  preparedUid = uid;
  latestState = result;
  return result;
}
const pausedUids = new Set<string>();

export function fingerprint(value: string) {
  let hash = 5381;
  for (let i = 0; i < value.length; i++)
    hash = ((hash * 33) ^ value.charCodeAt(i)) >>> 0;
  return `${hash.toString(36)}:${value.length}`;
}

function readSent(uid: string): Record<string, string> {
  try {
    return JSON.parse(
      localStorage.getItem(`${SENT_KEY}:${uid}`) || '{}',
    ) as Record<string, string>;
  } catch {
    return {};
  }
}

function saveSent(uid: string, sent: Record<string, string>) {
  localStorage.setItem(`${SENT_KEY}:${uid}`, JSON.stringify(sent));
}

async function readPassport(uid: string) {
  // Do not cache a missing Passport: an anonymous user can link SchoolPark
  // without changing Firebase UID, and the refreshed custom token then adds it.
  if (passportCache?.uid === uid) return passportCache.value;
  let value: string | undefined;
  try {
    const claims = await schoolParkAuth.currentUser?.getIdTokenResult();
    if (typeof claims?.claims.schoolParkId === 'string' && claims.claims.schoolParkId)
      value = claims.claims.schoolParkId;
  } catch {
    // Fall back to the verified SchoolPark account document.
  }
  try {
    if (!value) {
      const snapshot = await getDoc(doc(schoolParkDb, 'ches_accounts', uid));
      const data = snapshot.data();
      const candidate = data?.spid;
      if (typeof candidate === 'string' && candidate.startsWith('SP-'))
        value = candidate;
    }
  } catch {
    // A Camellia-only account may not have permission or a Passport document.
  }
  if (value) passportCache = { uid, value };
  return value;
}

function reference(uid: string, path: string): DocumentReference {
  return path
    ? doc(schoolParkDb, 'camellia_users', uid, ...path.split('/'))
    : doc(schoolParkDb, 'camellia_users', uid);
}

async function performSync() {
  if (!latestState || typeof window === 'undefined') return;
  const user = await currentSchoolParkUser();
  if (!user || user.isAnonymous || preparedUid !== user.uid) return;
  const uid = user.uid;
  if (pausedUids.has(uid)) return;
  const sent = readSent(uid);
  if(localStorage.getItem(`${CONFLICT_KEY}:${uid}`))throw new Error('SYNC_CONFLICT');
  const documents = mapCamelliaState(latestState, await readPassport(uid));
  const changed = documents
    .map((entry) => {
      const serialized = JSON.stringify(entry.data);
      return { ...entry, mark: fingerprint(serialized) };
    })
    .filter((entry) => sent[entry.path] !== entry.mark)
;
  for (let offset = 0; offset < changed.length; offset += 400) {
    const part = changed.slice(offset, offset + 400);
    const rootRef=reference(uid,'');
    const version=await runTransaction(schoolParkDb,async transaction=>{
      const current=await transaction.get(rootRef);
      if(schoolParkAuth.currentUser?.uid!==uid||preparedUid!==uid)throw new Error('ACCOUNT_CHANGED');
      if(current.data()?.personalDeleteInProgress)throw new Error('PERSONAL_DELETE_IN_PROGRESS');
      const expected=localStorage.getItem(CLOUD_KEY+uid);
      if(rootSignature(current.data())!==expected)throw new Error('SYNC_CONFLICT');
      part.forEach(entry=>transaction.set(reference(uid,entry.path),entry.data,{merge:true}));
      const revision=crypto.randomUUID();
      const rootEntry=part.find(entry=>entry.path==='')?.data||{};
      const archiveSyncInProgress=offset+400<changed.length;
      transaction.set(rootRef,{syncRevision:revision,archiveSyncInProgress},{merge:true});
      return rootSignature({...current.data(),...rootEntry,syncRevision:revision,archiveSyncInProgress});
    });
    localStorage.setItem(CLOUD_KEY+uid,version);
    part.forEach((entry) => {
      sent[entry.path] = entry.mark;
    });
    saveSent(uid, sent);
  }
  notifySync({phase:'saved',at:new Date().toISOString()});
  void completePendingReferral(uid,latestState);
}

export function flushSchoolParkSync() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (syncing) {
    rerunRequested = true;
    return syncing;
  }
  if (!syncing) {
    syncing = performSync()
      .catch((error) => {
        notifySync({phase:'error',error:error?.message==='SYNC_CONFLICT'?'SYNC_CONFLICT':'SYNC_UNAVAILABLE'});
        console.warn(
          'SchoolPark管理画面への同期に失敗しました:',
          error?.message || error,
        );
      })
      .finally(() => {
        syncing = null;
        if (rerunRequested) {
          rerunRequested = false;
          void flushSchoolParkSync();
        }
      });
  }
  return syncing;
}

export function syncToSchoolPark(state: CamelliaState) {
  if (typeof window === 'undefined') return;
  latestState = state;
  void currentSchoolParkUser().then((user) => {
    if (!user || user.isAnonymous || preparedUid !== user.uid) return;
    if (pausedUids.has(user.uid)) {
      const hasNewUserData = state.onboardingComplete || Boolean(
        state.profile.name || state.profile.age || state.profile.lifestyle ||
        state.profile.priority || state.profile.interests.length || state.checkins.length ||
        state.actions.length || state.aiConversations.length || state.fortunes.length ||
        state.treeLeaves.length,
      );
      if (!hasNewUserData) return;
      pausedUids.delete(user.uid);
    }
    if (timer) clearTimeout(timer);
    notifySync({phase:'pending'});
    timer = setTimeout(() => {
      timer = null;
      void flushSchoolParkSync();
    }, WAIT_MS);
  }).catch(() => {});
}

/** Remove only the signed-in user's synchronized Camellia records. */
export async function deleteSyncedCamelliaData(clearLocalData: () => void) {
  return deleteCamelliaData({
    getCurrentUser: currentSchoolParkUser,
    syncedOwnerUids: () => syncedOwnerUids(Object.keys(localStorage),localStorage.getItem(OWNER_KEY)),
    deleteCloudData: async (uid, assertCurrentUid) => {
      pausedUids.add(uid);
      if (timer) { clearTimeout(timer); timer = null; }
      if (syncing) await syncing;
      latestState = null;
      await assertCurrentUid();
      const root = doc(schoolParkDb, 'camellia_users', uid);
      // Lock the root before enumerating records. Existing CAS writers fail their revision check.
      await runTransaction(schoolParkDb,async transaction=>{const current=await transaction.get(root);await assertCurrentUid();if(current.exists())transaction.set(root,{personalDeleteInProgress:true,syncRevision:crypto.randomUUID()},{merge:true});});
      const records = await Promise.all(CAMELLIA_SYNC_DELETE_COLLECTIONS.map((kind) =>
        getDocs(collection(schoolParkDb, 'camellia_users', uid, kind)),
      ));
      await assertCurrentUid();
      if(records[CAMELLIA_SYNC_DELETE_COLLECTIONS.indexOf('profile')]?.docs.some(d=>d.id==='notification_preferences')){const token=await schoolParkAuth.currentUser?.getIdToken();const stopped=await fetch('/api/camellia/notification-settings',{method:'DELETE',headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15000)});if(!stopped.ok)throw new Error('NOTIFICATION_STOP_FAILED');await assertCurrentUid();}
      if(records[CAMELLIA_SYNC_DELETE_COLLECTIONS.indexOf('partner_shares')]?.size){const token=await schoolParkAuth.currentUser?.getIdToken();const response=await fetch('/api/camellia/share',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({operation:'revokeAll'}),signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('SHARE_REVOCATION_FAILED');await assertCurrentUid();}
      const refs = records.flatMap((snapshot) => snapshot.docs.map((item) => item.ref));
      refs.push(root);
      for (let offset = 0; offset < refs.length; offset += 400) {
        await assertCurrentUid();
        const batch = writeBatch(schoolParkDb);
        refs.slice(offset, offset + 400).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
      await assertCurrentUid();
      localStorage.removeItem(`${SENT_KEY}:${uid}`);
      localStorage.removeItem(`${CONFLICT_KEY}:${uid}`);
    },
    clearLocalData:()=>{
      const actor=schoolParkAuth.currentUser;if(actor&&!actor.isAnonymous)clearOwnedFreeTransfer(actor.uid,localStorage);
      clearLocalData();
      const user=schoolParkAuth.currentUser;
      if(user&&!user.isAnonymous){
        localStorage.setItem(CLOUD_KEY+user.uid,rootSignature(undefined));
        localStorage.setItem(OWNER_KEY,user.uid);
      }
      notifySync({phase:'idle'});
    },
  });
}

if (typeof window !== 'undefined') {
  onAuthStateChanged(schoolParkAuth, (user) => {
    if (user && latestState) syncToSchoolPark(latestState);
  });
  window.addEventListener('pagehide', () => {
    void flushSchoolParkSync();
  });
}

/** Read-only confirmation before removing a quarantined Free source. Never trust a past 'saved' status. */
export async function cloudContainsState(expected:CamelliaState,uid:string){
 try{
  if(schoolParkAuth.currentUser?.uid!==uid||preparedUid!==uid)return false;
  const root=await getDoc(reference(uid,''));if(!root.exists()||root.data()?.archiveSyncInProgress||root.data()?.personalDeleteInProgress)return false;
  const records=await getDocs(collection(schoolParkDb,'camellia_users',uid,'imports'));
  const after=await getDoc(reference(uid,''));if(schoolParkAuth.currentUser?.uid!==uid||rootSignature(after.data())!==rootSignature(root.data()))return false;
  const remote=restoreArchive(records.docs.map(d=>d.data()),expected);if(!remote)return false;
  return remoteContainedInLocal({...expected,analyticsEvents:[]},remote);
 }catch{return false;}
}
