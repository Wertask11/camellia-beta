import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {randomUUID,generateKeyPairSync} from 'node:crypto';
const server=await createServer({configFile:false,root:process.cwd(),resolve:{alias:{'@':process.cwd()}},server:{middlewareMode:true,hmr:false}});
try{
 const {recordedFortune,drawFortune}=await server.ssrLoadModule('/lib/fortune/engine.ts');
 const saved={date:'2026-11-30',cardId:'lovers',orientation:'reversed',status:'drawn',createdAt:'2026-11-30T00:00:00Z',updatedAt:'2026-11-30T00:00:00Z'};
 for(const id of ['before-handover','after-handover']){assert.equal(recordedFortune(id,saved.date,saved).card.id,'lovers');assert.equal(recordedFortune(id,saved.date,saved).orientation,'reversed');}
 assert.deepEqual(recordedFortune('first',saved.date),drawFortune('first',saved.date));
 const {vapidConfig,vapidProblem}=await server.ssrLoadModule('/lib/notifications/webpush.ts');
 const a=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),b=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),pub=a.publicKey.export({format:'jwk'});
 const environment={CAMELLIA_NOTIFICATIONS_ENABLED:'true',VAPID_SUBJECT:'mailto:local@example.invalid',VAPID_PUBLIC_KEY:Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,'base64url'),Buffer.from(pub.y,'base64url')]).toString('base64url'),VAPID_PRIVATE_KEY:b.privateKey.export({format:'jwk'}).d};
 assert.equal(vapidConfig(environment),undefined,'different valid keypairs are refused');assert.equal(vapidProblem(environment),'keypair_mismatch');
 const {validPurchaseConfirmation}=await server.ssrLoadModule('/lib/billing/confirmation.ts');
 assert.ok(validPurchaseConfirmation({agreed:true,termsVersion:'2026-12-01',offerDigest:'a'.repeat(64)}));
 assert.equal(validPurchaseConfirmation({agreed:true,termsVersion:'2026-12-01'}),false,'old clients cannot buy without confirming the current offer');
 for(const value of [{agreed:false,termsVersion:'2026-11-26'},{agreed:true,termsVersion:'old'},{agreed:true,termsVersion:'2026-11-26',price:1},null])assert.equal(validPurchaseConfirmation(value),false);
 const {billingAnalyticsPayload}=await server.ssrLoadModule('/lib/billing/analytics.ts');
 const row={event:'plus_complete',insertId:randomUUID(),distinctId:'camellia_'+randomUUID(),timestamp:'2026-11-30T00:00:00Z',properties:{currency:'JPY',amount:500},privateText:'DO NOT SEND',email:'PRIVATE@example.invalid'};
 assert.ok(billingAnalyticsPayload(row));assert.ok(!JSON.stringify(billingAnalyticsPayload(row)).includes('PRIVATE'));assert.ok(!JSON.stringify(billingAnalyticsPayload(row)).includes('DO NOT SEND'));
 assert.equal(billingAnalyticsPayload({...row,properties:{currency:'JPY',amount:400}}),undefined);
 assert.ok(billingAnalyticsPayload({...row,event:'plus_cancelled',properties:{currency:'JPY',amount:0}}));
 assert.ok(billingAnalyticsPayload({...row,event:'plus_refunded',properties:{currency:'JPY',amount:100}}),'partial refund keeps its real amount');
 const {analyticsEventDeployment}=await server.ssrLoadModule('/lib/analytics/deployment.ts');
 assert.equal(analyticsEventDeployment({}).release_version,'legacy','restored events are not renamed as the release');
 assert.equal(analyticsEventDeployment({release_version:'2026-12-01',deployment:'production',build_sha:'a'.repeat(40)}).release_version,'2026-12-01');
 assert.equal(analyticsEventDeployment({release_version:'name@example.invalid'}).release_version,'legacy');
 const {currentTrialPricing}=await server.ssrLoadModule('/lib/referral/ai-readiness.ts');
 assert.equal(currentTrialPricing({approved:true,checkedAt:'2000-01-01'}),false);
 assert.equal(currentTrialPricing({approved:true,checkedAt:'2000-01-01',validUntil:'2001-01-01'}),false);
 assert.equal(currentTrialPricing({approved:true,checkedAt:'2000-01-01',validUntil:new Date(Date.now()+100000).toISOString()}),true);
 console.log('PASS final release: saved Fortune identity, VAPID pair integrity, explicit purchase confirmation, analytics PII exclusion and real refund amounts, event-time release attribution. Synthetic local inputs only.');
}finally{await server.close();}
