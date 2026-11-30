import { registeredEndpoints, endpointOwnerPath } from './registrations.js';
import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import {
  safeNotificationPreview,
  validNotificationPreferences,
  type NotificationPreferences,
} from './preferences.js';
export type DeliveryDriver = {
  idempotent: true;
  send: (request: {
    key: string;
    recipient: string;
    payload: ReturnType<typeof safeNotificationPreview>;
  }) => Promise<'delivered' | 'rejected' | 'unknown'>;
};
export function notificationPeriod(
  frequency: NotificationPreferences['frequency'],
  now: number,
) {
  const date = new Date(now + 9 * 3600000);
  if (frequency === 'monthly') return date.toISOString().slice(0, 7);
  if (frequency === 'weekly') {
    const day = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - day);
  }
  return date.toISOString().slice(0, 10);
}
export async function saveNotificationSettings(
  db: Firestore,
  uid: string,
  prefs: unknown,
  expectedRevision: number | null,
) {
  if (!validNotificationPreferences(prefs))
    throw new Error('INVALID_PREFERENCES');
  const ref = db.doc(`camellia_users/${uid}/profile/notification_preferences`);
  return db.runTransaction(async (tx) => {
    const [root, old, registration] = await Promise.all([
      tx.get(db.doc(`camellia_users/${uid}`)),
      tx.get(ref),
      tx.get(db.doc(`camellia_users/${uid}/admin/notification_registration`)),
    ]);
    if (!root.exists || root.data()?.personalDeleteInProgress)
      throw new Error('ACCOUNT_UNAVAILABLE');
    const revision = Number(old.data()?.revision ?? 0);
    if (expectedRevision !== null && expectedRevision !== revision)
      throw new Error('PREFERENCES_CHANGED');
    if(!prefs.requested){
      const markers=await Promise.all(registeredEndpoints(registration.data()).map(endpoint=>tx.get(db.doc(endpointOwnerPath(endpoint)))));
      for(const marker of markers)if(marker.data()?.uid===uid)tx.delete(marker.ref);
      tx.delete(db.doc(`camellia_users/${uid}/admin/notification_registration`));
      tx.delete(db.doc(`${notificationRecipientsPath}/${ownerKey(uid)}`));
    }
    tx.set(ref, {
      preferences: prefs,
      revision: revision + 1,
      updatedAt: new Date().toISOString(),
    });
    return { revision: revision + 1, deliveryReady: false };
  });
}
export const MAX_NOTIFICATIONS_PER_WEEK = 3;
export const notificationRecipientsPath = `${SERVER_ROOT}/notification_recipients`;
const ownerKey = (uid: string) => createHash('sha256').update(uid).digest('hex');
/** Stores the browser's push endpoint after the owner explicitly allowed notifications on this device. */
export async function registerPushRecipient(db: Firestore, uid: string, endpoint: string) {
  const now = new Date().toISOString();
  await db.runTransaction(async tx=>{
    const registration=db.doc(`camellia_users/${uid}/admin/notification_registration`),marker=db.doc(endpointOwnerPath(endpoint));
    const [root,existing,owner]=await Promise.all([tx.get(db.doc(`camellia_users/${uid}`)),tx.get(registration),tx.get(marker)]);
    if(!root.exists||root.data()?.personalDeleteInProgress)throw new Error('ACCOUNT_UNAVAILABLE');
    const previousUid=owner.data()?.uid;
    const previous=typeof previousUid==='string'&&previousUid!==uid&&/^[^/\\]{1,128}$/.test(previousUid)?await tx.get(db.doc(`camellia_users/${previousUid}/admin/notification_registration`)):undefined;
    const recipients=[...new Set([...registeredEndpoints(existing.data()),endpoint])];
    if(recipients.length>8)throw new Error('PUSH_DEVICE_LIMIT');
    if(previous){const kept=registeredEndpoints(previous.data()).filter(value=>value!==endpoint);if(kept.length)tx.set(previous.ref,{...previous.data(),recipient:kept.at(-1),recipients:kept,updatedAt:now});else{tx.delete(previous.ref);tx.delete(db.doc(`${notificationRecipientsPath}/${ownerKey(previousUid)}`));}}
    tx.set(registration,{permission:'granted',recipient:endpoint,recipients,updatedAt:now});
    tx.set(marker,{uid,updatedAt:now});
    tx.set(db.doc(`${notificationRecipientsPath}/${ownerKey(uid)}`),{uid,updatedAt:now});
  });
}
/** Daily job: try every registered owner once. send() re-checks consent, topic, frequency and the weekly cap. */
export async function deliverDueNotifications(db: Firestore, driver: DeliveryDriver, now = Date.now) {
  const delivery = new NotificationDelivery(db, driver, now), counts: Record<string, number> = {};
  let cursor: string | undefined;
  for (let page = 0; page < 50; page++) {
    let query = db.collection(notificationRecipientsPath).orderBy('__name__').limit(200);
    if (cursor) query = query.startAfter(cursor);
    const rows = await query.get();
    for (const row of rows.docs) {
      const uid = row.data().uid;
      if (typeof uid !== 'string') continue;
      const prefs = (await db.doc(`camellia_users/${uid}/profile/notification_preferences`).get()).data()?.preferences;
      if (!validNotificationPreferences(prefs) || !prefs.requested || !prefs.topics.length) {
        counts.skipped = (counts.skipped ?? 0) + 1;
        continue;
      }
      const result = await delivery.send(uid, prefs.topics[0]).catch(() => ({ state: 'error' }));
      // Web Push answers 404/410 (rejected) when the browser ended the subscription: forget it so the
      // owner can turn notifications on again. send() itself keeps the generic controlled-retry rule.
      if (result.state === 'rejected') await db.doc(`camellia_users/${uid}/admin/notification_registration`).delete();
      counts[result.state] = (counts[result.state] ?? 0) + 1;
    }
    if (rows.size < 200) break;
    cursor = rows.docs[rows.size - 1].id;
  }
  return counts;
}
/** No driver is configured in production. A job must re-check consent before EVERY delivery/retry. */
export class NotificationDelivery {
  constructor(
    private db: Firestore,
    private driver?: DeliveryDriver,
    private now = Date.now,
  ) {}
  async send(uid: string, topic: NotificationPreferences['topics'][number]) {
    if (!this.driver?.idempotent) return { state: 'not_configured' };
    const settings = this.db.doc(
        `camellia_users/${uid}/profile/notification_preferences`,
      ),
      config = this.db.doc(`${SERVER_ROOT}/config/notification_delivery`),
      registration = this.db.doc(
        `camellia_users/${uid}/admin/notification_registration`,
      ),
      root = this.db.doc(`camellia_users/${uid}`),
      counter = this.db.doc(`camellia_users/${uid}/admin/notification_counter`),
      now = this.now(),
      attempt = randomUUID();
    const claim = await this.db.runTransaction(async (tx) => {
      const [c, s, r, account, weekly] = await Promise.all([
          tx.get(config),
          tx.get(settings),
          tx.get(registration),
          tx.get(root),
          tx.get(counter),
        ]),
        prefs = s.data()?.preferences;
      if (
        c.data()?.approved !== true ||
        c.data()?.enabled !== true ||
        !account.exists ||
        account.data()?.personalDeleteInProgress ||
        !validNotificationPreferences(prefs) ||
        !prefs.requested ||
        !prefs.topics.includes(topic) ||
        r.data()?.permission !== 'granted' ||
        typeof r.data()?.recipient !== 'string'
      )
        return;
      const id = createHash('sha256')
          .update(
            `${uid}:${prefs.frequency}:${notificationPeriod(prefs.frequency, now)}`,
          )
          .digest('hex'),
        ref = this.db.doc(`${SERVER_ROOT}/notification_deliveries/${id}`),
        old = await tx.get(ref),
        v = old.data();
      if (v && v.state !== 'rejected') return;
      // Owner policy (2026-11-25): at most one a day (period key) and at most three per JST week.
      const week = notificationPeriod('weekly', now),
        sentThisWeek = weekly.data()?.week === week ? Number(weekly.data()?.count ?? 0) : 0;
      const day = notificationPeriod('daily',now);
      if (!v && (sentThisWeek >= MAX_NOTIFICATIONS_PER_WEEK || weekly.data()?.day === day)) return;
      if (!v) tx.set(counter, { week, count: sentThisWeek + 1, day });
      // An explicit rejected result permits a controlled retry; unknown/dispatching never does.
      tx.set(ref, {
        owner: createHash('sha256').update(uid).digest('hex'),
        state: 'dispatching',
        settingsRevision: s.data()!.revision,
        attempt,
        createdAt: v?.createdAt ?? new Date(now),
        updatedAt: new Date(now),
      });
      return {
        ref,
        key: id,
        revision: s.data()!.revision,
        recipient: r.data()!.recipient as string,
        recipients:registeredEndpoints(r.data()),
      };
    });
    if (!claim) return { state: 'stopped_or_duplicate' };
    // Stop/frequency/topic changes between reservation and dispatch cancel the queued operation.
    const [latest, account, cfg, reg] = await Promise.all([
      settings.get(),
      root.get(),
      config.get(),
      registration.get(),
    ]);
    if (
      latest.data()?.revision !== claim.revision ||
      !latest.data()?.preferences?.requested ||
      !account.exists ||
      account.data()?.personalDeleteInProgress ||
      cfg.data()?.enabled !== true ||
      cfg.data()?.approved !== true ||
      reg.data()?.permission !== 'granted' ||
      reg.data()?.recipient !== claim.recipient
    ) {
      await claim.ref.update({ state: 'cancelled' });
      return { state: 'cancelled' };
    }
    const results:Array<'delivered'|'rejected'|'unknown'>=[];
    const rejected:string[]=[];
    for(const recipient of claim.recipients){
      // Re-check every destination immediately before dispatch. Moving the same browser to another ID
      // removes it from the previous owner, without notifying either person about their identity.
      const [currentSettings,currentRegistration,currentOwner,currentConfig,marker]=await Promise.all([settings.get(),registration.get(),root.get(),config.get(),this.db.doc(endpointOwnerPath(recipient)).get()]);
      if(currentSettings.data()?.revision!==claim.revision || currentSettings.data()?.preferences?.requested!==true || !currentOwner.exists || currentOwner.data()?.personalDeleteInProgress===true || currentConfig.data()?.approved!==true || currentConfig.data()?.enabled!==true || !registeredEndpoints(currentRegistration.data()).includes(recipient) || marker.exists&&marker.data()?.uid!==uid)continue;
      let result:'delivered'|'rejected'|'unknown'='unknown';
      try{const answer=await this.driver.send({key:claim.key,recipient,payload:safeNotificationPreview()});if(['delivered','rejected','unknown'].includes(answer))result=answer;}catch{/* An ambiguous send is held, not retried. */}
      results.push(result);if(result==='rejected')rejected.push(recipient);
    }
    if(rejected.length)await this.db.runTransaction(async tx=>{
      const current=await tx.get(registration),kept=registeredEndpoints(current.data()).filter(endpoint=>!rejected.includes(endpoint));
      const markers=await Promise.all(rejected.map(endpoint=>tx.get(this.db.doc(endpointOwnerPath(endpoint)))));
      for(const marker of markers)if(marker.data()?.uid===uid)tx.delete(marker.ref);
      if(current.exists){if(kept.length)tx.set(registration,{...current.data(),recipient:kept.at(-1),recipients:kept});else{tx.delete(registration);tx.delete(this.db.doc(`${notificationRecipientsPath}/${ownerKey(uid)}`));}}
    });
    const state=results.includes('unknown')?'unknown':results.includes('delivered')?'delivered':results.length?'rejected':'cancelled';
    await claim.ref.update({ state, finishedAt: new Date(this.now()) });
    return { state };
  }
}

/** Owner can stop during suspension/deletion too. No outbound provider call is required to stop our dispatcher. */
export async function stopNotificationSettings(db: Firestore, uid: string) {
  const settings = db.doc(
      `camellia_users/${uid}/profile/notification_preferences`,
    ),
    registration = db.doc(
      `camellia_users/${uid}/admin/notification_registration`,
    );
  await db.runTransaction(async (tx) => {
    const [old,current]=await Promise.all([tx.get(settings),tx.get(registration)]);
    const markers=await Promise.all(registeredEndpoints(current.data()).map(endpoint=>tx.get(db.doc(endpointOwnerPath(endpoint)))));
    for(const marker of markers)if(marker.data()?.uid===uid)tx.delete(marker.ref);
    tx.delete(registration);
    tx.delete(db.doc(`${notificationRecipientsPath}/${ownerKey(uid)}`));
    if (old.exists) {
      const v = old.data()!,
        prefs = v.preferences;
      tx.set(settings, {
        preferences: {
          requested: false,
          topics: [],
          frequency: validNotificationPreferences(prefs)
            ? prefs.frequency
            : 'weekly',
          updatedAt: new Date().toISOString(),
        },
        revision: Number(v.revision ?? 0) + 1,
      });
    }
  });
  return { stopped: true };
}
