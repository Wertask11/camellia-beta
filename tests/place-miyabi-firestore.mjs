/** Dedicated demo emulator only. Miyabi is never published, even in this test. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {createServer} from 'vite';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
assert.ok(['127.0.0.1:8085','127.0.0.1:8185'].includes(process.env.FIRESTORE_EMULATOR_HOST));
const app=initializeApp({projectId:'demo-camellia'},'miyabi-'+randomUUID()),db=getFirestore(app),server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},plugins:[{name:'local-miyabi-server-identity',enforce:'pre',resolveId(id,importer){const candidate=id.startsWith('.')&&importer?resolve(dirname(importer),id):id;return /\/lib\/server\/admin\.(js|ts)$/.test(candidate)?'\0miyabi-admin':null;},load(id){if(id==='\0miyabi-admin')return "export const SERVER_ROOT='camellia_admin/release_phase1';export const adminConfigured=()=>true;export const serverAdmin=()=>globalThis.miyabiApiIdentity;";}}]}),root='camellia_admin/release_phase1',places=db.collection(root+'/places'),actor='miyabi-emulator-'+randomUUID(),identity={uid:actor,operator:true},saved=new Map(),slugs=new Set(['cafe-studio-miyabi']);
let role=true,verifiedMail=true,decodedRole=true;
globalThis.miyabiApiIdentity={db,auth:{verifyIdToken:async()=>({uid:actor,camelliaPlaceOperator:decodedRole,email_verified:verifiedMail,firebase:{sign_in_provider:'password'}}),getUser:async()=>({uid:actor,disabled:false,customClaims:{camelliaPlaceOperator:role},providerData:[{providerId:'password'}],emailVerified:verifiedMail})}};
const originalPlaceFlag=process.env.CAMELLIA_PLACE_ENABLED,originalBatch=process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;process.env.CAMELLIA_PLACE_ENABLED='true';delete process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;
let checks=0;const ok=(x,m)=>{assert.ok(x,m);checks++;};
try{
 const {miyabiDraft,stageMiyabiDraft}=await server.ssrLoadModule('/lib/place/miyabi-draft.ts');const {PlaceService}=await server.ssrLoadModule('/lib/place/service.ts');const service=new PlaceService(db);
 // Preserve any records from previous suites while checking a complete catalog including all 26 preparations.
 const {PLACE_INTRODUCTIONS_FUKUOKA:seed}=await server.ssrLoadModule('/data/place-introductions-fukuoka.ts');ok(seed.length===26,'all 26 existing prepared introductions retained');
 for(const row of seed){if(!(await places.doc(row.slug).get()).exists){slugs.add(row.slug);await places.doc(row.slug).set({slug:row.slug,status:'suspended',fixture:true});}}
 const baseline=await places.get();for(const d of baseline.docs)saved.set(d.id,JSON.stringify(d.data()));
 await db.doc(`camellia_users/${actor}/admin/access`).set({suspended:true});
 for(const apply of [false,true]){await assert.rejects(stageMiyabiDraft(db,identity,apply),e=>e.code==='SUSPENDED');checks++;}
 await db.doc(`camellia_users/${actor}/admin/access`).delete();
 const dry=await stageMiyabiDraft(db,identity);ok(dry.outcome==='would_create','dry-run plans only');ok(!(await places.doc('cafe-studio-miyabi').get()).exists,'dry-run did not write');
 await assert.rejects(stageMiyabiDraft(db,{uid:actor,operator:false},true),e=>e.code==='OPERATOR_REQUIRED');checks++;
 const both=await Promise.all([stageMiyabiDraft(db,identity,true),stageMiyabiDraft(db,identity,true)]);ok(both.filter(x=>x.outcome==='created').length===1,'concurrent creation produces one draft');ok(both.some(x=>x.outcome==='existing'),'duplicate intake is no-op');
 const stored=(await places.doc('cafe-studio-miyabi').get()).data();ok(stored.status==='draft'&&stored.listingType==='listing','real listing stays draft');ok(!stored.imageUrls.length&&stored.priceRange==='予算の目安：1,000〜2,000円'&&!stored.review,'approved budget is stored; missing photos/review are not fabricated');
 await assert.rejects(service.detail('cafe-studio-miyabi'),e=>e.status===404);checks++;ok((await service.detail('cafe-studio-miyabi',identity)).name===miyabiDraft().name,'existing private operator preview can read draft');
 await assert.rejects(service.change(identity,'publish',{slug:'cafe-studio-miyabi',verified:false}),e=>e.code==='INVALID_TRANSITION');checks++;
 for(const [slug,value]of saved)assert.equal(JSON.stringify((await places.doc(slug).get()).data()),value,'existing catalog untouched');checks++;
 const audit=await db.collection(root+'/place_audit').where('operatorUid','==',actor).get();ok(audit.size===1&&audit.docs[0].data().operation==='save','existing audited save writes exactly once');ok(audit.docs[0].data().verified===false,'draft audit never claims final verification');
 await places.doc('cafe-studio-miyabi').delete();
 for(const status of ['draft','review','published','suspended']){
  const slug='miyabi-existing-'+status;slugs.add(slug);await places.doc(slug).set({name:'ＣＡＦＥ　ＳＴＵＤＩＯ　みや美',slug,status,operatorNote:'PRESERVE'});
  const result=await stageMiyabiDraft(db,identity,true);ok(result.outcome==='existing'&&result.status==='unchanged'&&result.matches[0].slug===slug,'same store at another slug is preserved');ok((await places.doc(slug).get()).data().operatorNote==='PRESERVE','operator edits are not overwritten');ok(!(await places.doc('cafe-studio-miyabi').get()).exists,'alias match does not create duplicate');await places.doc(slug).delete();
 }
 // Actual API entry, local Firestore and explicitly synthetic identity adapter. No real role assigned.
 const {default:api}=await server.ssrLoadModule('/api/camellia/place.ts');
 const call=async(token=true)=>{let code,payload;await api({method:'POST',headers:token?{authorization:'Bearer LOCAL_FIXTURE'}:{},query:{},body:{operation:'prepareMiyabiDraft',place:{status:'published',imageUrls:['https://example.test/unapproved.jpg']}}},{setHeader(){},status(value){code=value;return{json(value){payload=value;}};}});return{code,payload};};
 ok((await call(false)).code===401,'unauthenticated API cannot prepare the draft');
 decodedRole=false;ok((await call()).code===403,'ordinary account cannot prepare the operator draft');
 await db.doc(`camellia_users/${actor}/admin/place_scope`).set({slugs:['cafe-studio-miyabi']});ok((await call()).code===403,'merchant scope does not grant operator intake');await db.doc(`camellia_users/${actor}/admin/place_scope`).delete();decodedRole=true;
 role=false;ok((await call()).code===403,'revoked current operator claim rejected even with old token claim');role=true;
 verifiedMail=false;ok((await call()).code===401,'unverified email rejected');verifiedMail=true;
 await db.doc(`camellia_users/${actor}/admin/access`).set({suspended:true});ok((await call()).code===403,'suspended account rejected by API');await db.doc(`camellia_users/${actor}/admin/access`).delete();
 const prepared=await call();ok(prepared.code===200&&prepared.payload.outcome==='created','verified operator can prepare through actual API');
 const viaApi=(await places.doc('cafe-studio-miyabi').get()).data();ok(viaApi.status==='draft'&&!viaApi.imageUrls.length,'request cannot inject published state or arbitrary photo');ok(viaApi.instagramUrl==='https://www.instagram.com/cafe_studio_miyabi/'&&viaApi.budget.maxYen===2000,'operator staging uses confirmed Instagram and budget');
 const again=await call();ok(again.code===200&&again.payload.outcome==='existing','API duplicate is a no-op');
 ok((await db.collection(root+'/place_audit').where('operatorUid','==',actor).get()).size===2,'API staging adds one audit and retry adds none');
 await places.doc('cafe-studio-miyabi').delete();
 // A complete scan is required; an oversized catalog never silently checks only the first page.
 const extra=[];for(let i=0;i<201;i++){const slug='miyabi-limit-'+String(i).padStart(3,'0');extra.push(slug);slugs.add(slug);}await Promise.all(extra.map(slug=>places.doc(slug).set({slug,status:'draft'})));
 await assert.rejects(stageMiyabiDraft(db,identity,true),e=>e.code==='DUPLICATE_SCAN_INCOMPLETE');checks++;ok(!(await places.doc('cafe-studio-miyabi').get()).exists,'incomplete duplicate scan cannot write');
 console.log(`PASS ${checks} Miyabi draft emulator assertions. Existing 26 inputs protected, duplicate/concurrency/auth/audit/private visibility/unknown-photo gates verified. No real Firebase writes or public Miyabi listing.`);
}finally{
 for(const slug of slugs)await places.doc(slug).delete();
 await db.doc(`camellia_users/${actor}/admin/access`).delete();
 await db.doc(`camellia_users/${actor}/admin/place_scope`).delete();
 for(const d of(await db.collection(root+'/place_audit').where('operatorUid','==',actor).get()).docs)await d.ref.delete();
 if(originalPlaceFlag===undefined)delete process.env.CAMELLIA_PLACE_ENABLED;else process.env.CAMELLIA_PLACE_ENABLED=originalPlaceFlag;if(originalBatch===undefined)delete process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH;else process.env.CAMELLIA_PLACE_INTRODUCTION_BATCH=originalBatch;delete globalThis.miyabiApiIdentity;
 await server.close();await db.terminate();await deleteApp(app);
}
