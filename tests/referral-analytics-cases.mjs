/** Synthetic referral transport and analytics adapter. No real signup or PostHog delivery. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServer} from 'vite';
const savedEnv=process.env.VITE_REFERRAL_ENABLED;process.env.VITE_REFERRAL_ENABLED='true';
const storage=new Map(),previous={window:globalThis.window,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
globalThis.window=new EventTarget();globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,v)=>storage.set(key,v),removeItem:key=>storage.delete(key)};
const owner={uid:'LOCAL-ONLY-OWNER',isAnonymous:false,getIdToken:async()=>'LOCAL-TOKEN'};
globalThis.__referralAnalyticsAuth={currentUser:owner};globalThis.__referralAnalyticsCaptures=[];
const server=await createServer({configFile:false,root:process.cwd(),resolve:{alias:{'@':process.cwd()}},server:{middlewareMode:true,hmr:false},plugins:[{name:'referral-observation-only',enforce:'pre',resolveId(id){if(id.includes('schoolpark/firebase'))return '\0referral-auth';if(id.includes('analytics/posthog'))return '\0referral-analytics';},load(id){if(id==='\0referral-auth')return 'export const schoolParkAuth=globalThis.__referralAnalyticsAuth;';if(id==='\0referral-analytics')return 'export const forwardEvent=event=>{globalThis.__referralAnalyticsCaptures.push(event);return true;};';}}]});
try{
 const {completePendingReferral}=await server.ssrLoadModule('/lib/referral/client.ts');
 const key='camellia-referral-registration',receipt=randomUUID(),at=new Date().toISOString(),state={profile:{id:randomUUID(),name:'PRIVATE NAME'},personalMemories:[{text:'PRIVATE MEMORY'}]};
 const stage=()=>{globalThis.__referralAnalyticsAuth.currentUser=owner;storage.set(key,JSON.stringify({token:'A'.repeat(43),intent:'B'.repeat(43),expiresAt:new Date(Date.now()+60000).toISOString()}));};
 let calls=0;
 globalThis.fetch=async(_url,options)=>{calls++;assert.deepEqual(Object.keys(JSON.parse(options.body)).sort((a,b)=>a.localeCompare(b)),['intent','operation','token']);return Response.json({granted:true,reused:calls>1,receiptId:receipt,createdAt:at,privateText:'DO NOT SEND'});};
 stage();await completePendingReferral(owner.uid,state);stage();await completePendingReferral(owner.uid,state);
 const events=globalThis.__referralAnalyticsCaptures;assert.equal(events.length,2);assert.equal(events[0].id,receipt);assert.equal(events[1].id,receipt,'retry uses the same server receipt for downstream deduplication');
 assert.equal(events[0].createdAt,at);assert.equal(events[0].name,'referral_granted');
 for(const secret of ['LOCAL-ONLY-OWNER','PRIVATE NAME','PRIVATE MEMORY','DO NOT SEND','A'.repeat(43),'B'.repeat(43)])assert.ok(!JSON.stringify(events).includes(secret));
 stage();globalThis.fetch=async()=>{globalThis.__referralAnalyticsAuth.currentUser={...owner,uid:'OTHER-OWNER'};return Response.json({granted:true,receiptId:randomUUID(),createdAt:at});};await completePendingReferral(owner.uid,state);assert.equal(events.length,2,'account switch cannot attribute the old signup to the new person');
 stage();globalThis.fetch=async()=>Response.json({granted:true,receiptId:randomUUID(),createdAt:at});await completePendingReferral(owner.uid,{...state,profile:{id:'RAW-NONRANDOM-IDENTITY'}});assert.equal(events.length,2,'legacy raw identifiers are not used for the new analytics event');
 stage();globalThis.__referralAnalyticsAuth.currentUser={...owner,uid:state.profile.id};await completePendingReferral(state.profile.id,state);assert.equal(events.length,2,'even a UUID Firebase UID must not be sent as the profile identity');
 stage();globalThis.fetch=async()=>Response.json({error:'unavailable'},{status:503});await completePendingReferral(owner.uid,state);assert.equal(events.length,2);assert.ok(storage.has(key),'retryable registration is not lost');
 console.log('PASS server receipt/timestamp dedup, registration result privacy, owner-switch rejection, retryable failure retained. Analytics transport is a fixture.');
}finally{await server.close();for(const [k,v]of Object.entries(previous)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}delete globalThis.__referralAnalyticsAuth;delete globalThis.__referralAnalyticsCaptures;if(savedEnv===undefined)delete process.env.VITE_REFERRAL_ENABLED;else process.env.VITE_REFERRAL_ENABLED=savedEnv;}
