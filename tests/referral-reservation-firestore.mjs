/** Real local transaction boundaries; no actual billing, provider, campaign or user account. */
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {createServer} from 'vite';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8185');
const app=initializeApp({projectId:'demo-camellia'},'reservation-release'),db=getFirestore(app),root='camellia_admin/release_phase1',now=Date.parse('2026-11-30T14:59:59Z'),createdAt=new Date(now-8*86400000).toISOString(),expiresAt=new Date(now-86400000).toISOString(),period='2026-11';
const server=await createServer({configFile:false,root:process.cwd(),server:{middlewareMode:true,hmr:false}}),hash=s=>createHash('sha256').update(s).digest('hex');
let checks=0;const ok=(v,message)=>{assert.ok(v,message);checks++;};
try{
 const {releaseExpiredReferralReserve:release}=await server.ssrLoadModule('/lib/referral/budget-release.ts'),{ReferralService}=await server.ssrLoadModule('/lib/referral/service.ts'),{expiryCleanup}=await server.ssrLoadModule('/lib/server/retention.ts');
 const policy=db.doc(root+'/config/referral_budget_release'),budget=db.doc(root+'/referral_budgets/'+period);
 const seed=async(uid,extra={})=>{const id=hash(uid),ref=db.doc(root+'/referral_grants/'+id);await ref.set({uidHash:id,campaignId:'local-only',createdAt,expiresAt,reservedYen:50,aiReservedYen:0,aiUsed:0,revoked:false,...extra});return{id,ref};};
 await policy.delete();await budget.set({reservedYen:100});const zero=await seed('reservation-zero');
 ok((await release(db,zero.id,{now})).reason==='release_policy_not_approved','no implicit release policy');
 await policy.set({approved:true,enabled:true,scope:'all_ai',approvedBy:'LOCAL ONLY',approvedAt:createdAt});
 ok((await release(db,zero.id,{now})).reason==='release_policy_not_approved','dedicated scope is never represented as the whole AI budget');
 await policy.update({scope:'referral_extension_only'});
 const active=await seed('reservation-active',{createdAt:new Date(now).toISOString(),expiresAt:new Date(now+7*86400000).toISOString()});ok((await release(db,active.id,{now})).reason==='trial_active','earned active rights are held');
 const plan=await release(db,zero.id,{now});ok(plan.state==='planned'&&plan.amountYen===50,'zero-generation reservation is planned without writing');
 ok((await budget.get()).data().reservedYen===100,'dry-run preserves the original counter');
 await assert.rejects(release(db,zero.id,{now,apply:true,approvedDigest:'wrong',approvedBy:'LOCAL ONLY'}),/PLAN_CHANGED/);checks++;
 await zero.ref.update({legalHold:true});ok((await release(db,zero.id,{now})).reason==='cost_or_legal_hold','legal hold is respected');await zero.ref.update({legalHold:false});
 const fresh=await release(db,zero.id,{now}),credit=db.doc('camellia_users/local-referrer/admin/referral_decorations/items/'+zero.id);await credit.set({permanent:true,claimed:true,decorationId:'LOCAL ONLY'});
 const apply={now,apply:true,approvedDigest:fresh.digest,approvedBy:'LOCAL ONLY'};
 const two=await Promise.all([release(db,zero.id,apply),release(db,zero.id,apply)]);
 ok(two.some(v=>v.state==='released')&&two.some(v=>v.state==='already_released'),'concurrent apply is idempotent');ok((await budget.get()).data().reservedYen===50,'budget never returns the same reservation twice');
 ok((await credit.get()).data().permanent===true,'permanent decoration survives release');
 await zero.ref.update({createdAt:new Date(now).toISOString(),expiresAt:new Date(now+7*86400000).toISOString()});
 await assert.rejects(new ReferralService(db,{getUser:async()=>({})},()=>now).reserveTrialAi('reservation-zero',randomUUID(),1),e=>e.code==='TRIAL_BUDGET_RELEASED');checks++;
 await budget.set({reservedYen:100});const used=await seed('reservation-used',{aiUsed:1,aiReservedYen:10,observedCostYen:2});
 const receipt=db.doc(root+'/referral_ai_reservations/'+hash('reservation-used-request'));await receipt.set({grantId:used.id,maxCostYen:10,dispatched:true,settled:true,estimatedCostYen:2});
 const partial=await release(db,used.id,{now});ok(partial.amountYen===40&&partial.retainedUpperBoundYen===10,'keeps the conservative used bound, not an assumed invoice amount');
 await release(db,used.id,{now,apply:true,approvedDigest:partial.digest,approvedBy:'LOCAL ONLY'});ok((await budget.get()).data().reservedYen===60,'only proven unused capacity returns');ok((await receipt.get()).exists,'usage evidence is retained');
 const unknown=await seed('reservation-unknown',{aiUsed:1,aiReservedYen:10});await db.doc(root+'/referral_ai_reservations/'+hash('unknown-request')).set({grantId:unknown.id,maxCostYen:10,dispatched:true,usageIncomplete:true});ok((await release(db,unknown.id,{now})).reason==='unresolved_provider_work','unknown work is held');
 const pending=await seed('reservation-pending',{aiUsed:1,aiReservedYen:10});await db.doc(root+'/referral_ai_reservations/'+hash('pending-request')).set({grantId:pending.id,maxCostYen:10});ok((await release(db,pending.id,{now})).reason==='unresolved_provider_work','reserved in-flight work is held');
 const mismatch=await seed('reservation-mismatch',{aiUsed:1,aiReservedYen:10});ok((await release(db,mismatch.id,{now})).reason==='receipt_totals_mismatch','missing receipts cannot be priced as zero');
 const corrupt=await seed('reservation-negative-cost',{observedCostYen:-1});ok((await release(db,corrupt.id,{now})).reason==='receipt_totals_mismatch','negative observed cost is held rather than treated as unused');
 await policy.update({enabled:false});ok((await release(db,active.id,{now})).reason==='release_policy_not_approved','emergency stop is respected');
 // Approved expiry cleanup may remove a closed, fully returned grant but never its permanent credit.
 await zero.ref.update({createdAt,expiresAt,reviewedClosed:true});await db.doc(root+'/config/retention').set({collections:{referral_grants:{approved:true,retentionMs:1000,approvedBy:'LOCAL ONLY',approvedAt:createdAt}}});
 const cleanup=await expiryCleanup(db,'referral_grants',{now});await expiryCleanup(db,'referral_grants',{now,apply:true,approvedDigest:cleanup.digest});ok(!(await zero.ref.get()).exists&&(await credit.get()).exists,'closed fully returned grant cleanup preserves permanent rights');
 console.log(JSON.stringify({checks,actualLocalTransactions:true,realInvoice:false,realProvider:false,productionChanged:false}));
}finally{await server.close();await db.terminate();await deleteApp(app);}
