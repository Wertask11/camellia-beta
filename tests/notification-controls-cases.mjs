/** Actual client/Cron handlers with isolated dependencies. No real account, Push or configuration writes. */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const originalFetch=globalThis.fetch,originalCron=process.env.CRON_SECRET,originalEnv=process.env.VERCEL_ENV;
const calls={admin:0,vapid:0,driver:0,delivery:0};
const owner={uid:'LOCAL-ONLY-OWNER',isAnonymous:false,getIdToken:async()=>'LOCAL-ONLY-TOKEN'};
globalThis.__notificationControlAuth={currentUser:owner};globalThis.__notificationControlCalls=calls;
const server=await createServer({configFile:false,root:process.cwd(),server:{middlewareMode:true,hmr:false},plugins:[{name:'notification-control-fixture',enforce:'pre',resolveId(id){
 if(id.includes('schoolpark/firebase'))return '\0notification-auth';
 if(id.endsWith('/server/admin.js'))return '\0notification-admin';
 if(id.endsWith('/notifications/delivery.js'))return '\0notification-delivery';
 if(id.endsWith('/notifications/webpush.js'))return '\0notification-webpush';
},load(id){
 if(id==='\0notification-auth')return 'export const schoolParkAuth=globalThis.__notificationControlAuth;';
 if(id==='\0notification-admin')return 'export const adminConfigured=()=>true;export const serverAdmin=()=>{globalThis.__notificationControlCalls.admin++;return{db:{fixture:true}}};';
 if(id==='\0notification-delivery')return 'export const deliverDueNotifications=async()=>{globalThis.__notificationControlCalls.delivery++;return{fixture:1}};';
 if(id==='\0notification-webpush')return 'export const vapidConfig=()=>{globalThis.__notificationControlCalls.vapid++;return{fixture:true}};export const createWebPushDriver=()=>{globalThis.__notificationControlCalls.driver++;return{fixture:true}};';
}}]});
try{
 const {pushStatus}=await server.ssrLoadModule('/lib/notifications/push-client.ts');
 const prefs={requested:true,topics:['place'],frequency:'weekly',updatedAt:'2026-11-30T00:00:00Z'};
 for(const state of ['disabled','approval_required','configuration_required']){
  globalThis.fetch=async()=>({ok:true,json:async()=>({deliveryReady:false,state,preferences:prefs,revision:7,registered:true})});
  const got=await pushStatus();assert.equal(got.state,state);assert.equal(got.deliveryReady,false);assert.deepEqual(got.preferences,prefs);assert.equal(got.revision,7);assert.equal(got.registered,true);assert.equal(got.vapidPublicKey,undefined);
 }
 globalThis.fetch=async()=>({ok:true,json:async()=>({state:'disabled',preferences:{...prefs,topics:['private-content']}})});
 assert.equal((await pushStatus()).preferences,undefined,'invalid preferences are not restored');
 globalThis.fetch=async()=>({ok:true,json:async()=>{globalThis.__notificationControlAuth.currentUser={...owner,uid:'OTHER'};return{deliveryReady:true,vapidPublicKey:'PUBLIC-ONLY',preferences:prefs};}});
 assert.equal((await pushStatus()).state,'login_required','late response cannot cross account boundary');
 globalThis.__notificationControlAuth.currentUser=owner;
 const {default:cron}=await server.ssrLoadModule('/api/camellia/notification-cron.ts');
 const call=async header=>{let status,body;await cron({headers:{authorization:header}},{setHeader(){},status(n){status=n;return{json(v){body=v;}};}});return{status,body};};
 process.env.CRON_SECRET='LOCAL-ONLY-SECRET-ENOUGH-LENGTH';process.env.VERCEL_ENV='preview';
 assert.equal((await call('Bearer wrong')).status,401);
 assert.deepEqual((await call('Bearer '+process.env.CRON_SECRET)).body,{skipped:'preview_bulk_delivery_disabled'});
 assert.deepEqual(calls,{admin:0,vapid:0,driver:0,delivery:0},'Preview cannot access global recipients or provider even with valid Cron authentication');
 process.env.VERCEL_ENV='production';assert.deepEqual((await call('Bearer '+process.env.CRON_SECRET)).body,{fixture:1});
 assert.deepEqual(calls,{admin:1,vapid:1,driver:1,delivery:1},'production keeps the existing authorized dispatch path, using only a fixture here');
 console.log('PASS stopped preferences/revision preserved, invalid preferences rejected, owner switch protected, Preview global delivery blocked before storage/provider, Production auth path preserved. Local fixtures; no real delivery.');
}finally{
 globalThis.fetch=originalFetch;if(originalCron===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=originalCron;if(originalEnv===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=originalEnv;delete globalThis.__notificationControlAuth;delete globalThis.__notificationControlCalls;await server.close();
}
