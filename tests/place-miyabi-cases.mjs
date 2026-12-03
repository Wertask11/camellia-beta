import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const {miyabiDraft,matchesMiyabi,miyabiOperator,stageMiyabiDraft}=await server.ssrLoadModule('/lib/place/miyabi-draft.ts');
 const draft=miyabiDraft();assert.equal(draft.listingType,'listing');assert.equal(draft.category,'カフェ');assert.equal(draft.partnerStatus,'none');assert.equal(draft.sponsored,false);assert.deepEqual(draft.imageUrls,[]);assert.equal(draft.priceRange,'予算の目安：1,000〜2,000円');assert.equal(draft.bookingUrl,'');assert.equal(draft.instagramUrl,'https://www.instagram.com/cafe_studio_miyabi/');assert.equal(draft.menuUrl,'https://cafestudio-miyabi.amebaownd.com/pages/8951941/menu');assert.equal(draft.reservation,'unknown');assert.deepEqual(draft.budget,{minYen:1000,maxYen:2000});assert.equal(draft.weeklyHours,undefined);assert.deepEqual(draft.benefits,[]);
 assert.ok(draft.recommendedFor.includes('quiet')&&draft.recommendedFor.includes('rest'));
 const proof=JSON.parse(await readFile('docs/place-miyabi-20261201/intake-status.json','utf8'));assert.equal(proof.listingPermission.confirmed,true);assert.equal(proof.photoPermission.confirmed,true);assert.equal(proof.detailsConfirmed.confirmed,true);assert.equal(proof.publishApproved,false);assert.equal(proof.publicationRequestedByOperator,true);assert.equal(proof.photoFilesMaterialized,false);
 draft.imageUrls.push('https://example.test/NOT_ALLOWED.jpg');assert.deepEqual(miyabiDraft().imageUrls,[],'callers cannot mutate the prepared original');
 for(const v of [{name:'ＣＡＦＥ　ＳＴＵＤＩＯ　みや美'},{officialUrl:'https://cafestudio-miyabi.amebaownd.com/?utm_source=old'},{address:'福岡市西区姪の浜6丁目5番20号 2階'},{phone:'+81 80-9075-5485'}])assert.equal(matchesMiyabi('other-slug',v),true);
 assert.equal(matchesMiyabi('other-slug',{name:'別の店',officialUrl:'https://another.example.test/',phone:'08000000000',address:'福岡市西区別の住所'}),false);
 let reads=0;const untouched=new Proxy({},{get(){reads++;throw Error('private read prohibited');}});
 await assert.rejects(stageMiyabiDraft(untouched,{uid:'regular',operator:false},true),e=>e.code==='OPERATOR_REQUIRED');assert.equal(reads,0);
 for(const customClaims of [{},{camelliaPlaceOperator:false},{camelliaAdmin:false}])await assert.rejects(miyabiOperator({getUser:async()=>({uid:'local',disabled:false,customClaims})},'local'),e=>e.code==='OPERATOR_REQUIRED');
 await assert.rejects(miyabiOperator({getUser:async()=>({uid:'local',disabled:true,customClaims:{camelliaAdmin:true}})},'local'),e=>e.code==='OPERATOR_REQUIRED');
 await assert.rejects(miyabiOperator({getUser:async()=>({uid:'local',disabled:false,customClaims:{camelliaAdmin:true},providerData:[{providerId:'password'}],emailVerified:false})},'local'),e=>e.code==='OPERATOR_REQUIRED');
 for(const key of ['camelliaPlaceOperator','camelliaAdmin'])assert.equal((await miyabiOperator({getUser:async()=>({uid:'local',disabled:false,customClaims:{[key]:true}})},'local')).operator,true);
 const env={...process.env,FIREBASE_SERVICE_ACCOUNT_JSON:'NOT_A_CREDENTIAL',CAMELLIA_OPERATOR_CHANGE_APPROVED:''};
 let r=spawnSync(process.execPath,['scripts/place-miyabi-draft.mjs','--plan'],{encoding:'utf8',env});assert.equal(r.status,0,r.stderr);const plan=JSON.parse(r.stdout);assert.equal(plan.publish,false);assert.equal(plan.payload.expectedUpdatedAt,null);assert.equal(plan.status,'draft');assert.deepEqual(plan.payload.place.imageUrls,[]);assert.match(plan.scope,/no Firebase connection or write/);
 for(const args of [['--publish'],['--apply','--operator-uid','local'],['--check'],['--apply','--operator-uid','local','--force']]){r=spawnSync(process.execPath,['scripts/place-miyabi-draft.mjs',...args],{encoding:'utf8',env});assert.notEqual(r.status,0);}
 console.log('PASS Miyabi listing-only intake, unknown fields/photo rights, alias detection, verified existing roles, no-credential local plan and no publish/overwrite/force CLI path. No real store registered.');
}finally{await server.close();}
