/** Real demo-emulator transactions, injected Stripe proof. Never uses a real account or processor. */
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {createServer} from 'vite';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8185');
const app=initializeApp({projectId:'demo-camellia'},'financial-retention-'+randomUUID()),db=getFirestore(app),loader=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
const root='camellia_admin/release_phase1',configPaths=['retention','billing_test'].map(n=>root+'/config/'+n),before=await db.getAll(...configPaths.map(p=>db.doc(p))),paths=new Set();
const hash=s=>createHash('sha256').update(s).digest('hex'),now=Date.parse('2026-12-01T00:00:00Z'),early='2019-01-01T00:00:00Z',closed='2020-01-01T00:00:00Z';
const policy={approved:true,legalApproved:true,legalBasis:'FIXTURE ONLY',anchor:'approvedClosureAt',retentionMs:1000,approvedBy:'LOCAL',approvedAt:early};
let assertions=0;const ok=(v,m)=>{assert.ok(v,m);assertions++;};
const put=async(p,v)=>{paths.add(p);await db.doc(p).set(v);};
let token='LOCAL';const verify=async()=>({verified:true,hasActive:false,fingerprint:token,latestActivity:Date.parse(early)});
try{
 const {financialRetention:run,financialTombstonePath}=await loader.ssrLoadModule('/lib/server/financial-retention.ts');
 const {billingCustomerPath,createBillingWebhook}=await loader.ssrLoadModule('/lib/billing/webhook.ts');
 await db.doc(configPaths[0]).set({collections:{financial_test:policy}});await db.doc(configPaths[1]).set({livemode:false,enabled:false});
 const fixture=async()=>{
  const uid='retention-'+randomUUID(),customerId='cus_'+randomUUID().replaceAll('-',''),base=`camellia_users/${uid}/admin/billing_test_`,binding=billingCustomerPath('stripe',customerId,false),receipt=`${root}/billing_test_receipts/${hash('stripe:in_'+uid)}`,outbox=receipt.replace('billing_test_receipts','billing_test_analytics_outbox');
  await put(base+'account',{customerId,livemode:false,createdAt:early});await put(binding,{uid,provider:'stripe',identityCreatedAt:early,createdAt:early});
  await put(receipt,{owner:hash(uid),verifiedAt:early,periodEnd:early,refundedYen:0});
  const row=path=>({path,ownerUid:uid,customerId,closedAt:closed,financialReconciled:true,legalCaseClosed:true});
  return{uid,customerId,base,binding,receipt,outbox,row};
 };
 const options={verify,approvedBy:'LOCAL',now},f=await fixture();
 let plan=await run(db,[f.row(f.receipt)],options);ok(plan.eligible===1,'closed reviewed receipt eligible');ok((await db.doc(f.receipt).get()).exists,'dry-run cannot delete');
 await db.doc(configPaths[0]).set({collections:{financial_test:{...policy,legalApproved:false}}});
 ok((await run(db,[f.row(f.receipt)],options)).held[0].reason==='policy_not_approved','unapproved legal policy held');
 await db.doc(configPaths[0]).set({collections:{financial_test:policy},paused:true});await assert.rejects(run(db,[f.row(f.receipt)],options),/RETENTION_PAUSED/);assertions++;
 await db.doc(configPaths[0]).set({collections:{financial_test:policy}});await db.doc(configPaths[1]).update({enabled:true});
 ok((await run(db,[f.row(f.receipt)],options)).held[0].reason==='purchase_intake_must_stop','new purchase gate held');await db.doc(configPaths[1]).update({enabled:false});
 ok((await run(db,[f.row(f.receipt)],{...options,verify:async()=>{throw new Error('offline');}})).held[0].reason==='provider_unavailable','provider failure preserves record');
 ok((await run(db,[{...f.row(f.receipt),financialReconciled:false}],options)).held[0].reason==='review_incomplete','incomplete review held');
 await db.doc(f.receipt).update({legalHold:true});ok((await run(db,[f.row(f.receipt)],options)).held[0].reason==='legal_or_reconciliation_hold','legal hold preserved');await db.doc(f.receipt).update({legalHold:false});
 await db.doc(f.receipt).update({refundReviewRequired:true});ok((await run(db,[f.row(f.receipt)],options)).eligible===0,'unreviewed partial refund held');await db.doc(f.receipt).update({refundReviewRequired:false});
 await put(f.outbox,{status:'processing',createdAt:early});
 ok((await run(db,[f.row(f.receipt)],options)).held[0].reason==='outbox_reference_remains','outbox cannot be orphaned');
 ok((await run(db,[f.row(f.outbox)],options)).held[0].reason==='analytics_unresolved','unresolved analytics preserved');await db.doc(f.outbox).update({status:'suppressed'});
 plan=await run(db,[f.row(f.receipt),f.row(f.outbox)],options);ok(plan.eligible===2,'paired terminal outbox and invoice eligible');
 token='CHANGED';await assert.rejects(run(db,[f.row(f.receipt),f.row(f.outbox)],{...options,apply:true,approvedDigest:plan.digest}),/RETENTION_PLAN_CHANGED/);assertions++;token='LOCAL';
 plan=await run(db,[f.row(f.receipt),f.row(f.outbox)],options);await db.doc(f.base+'account').update({updatedAt:closed});await assert.rejects(run(db,[f.row(f.receipt),f.row(f.outbox)],{...options,apply:true,approvedDigest:plan.digest}),/RETENTION_PLAN_CHANGED/);assertions++;
 plan=await run(db,[f.row(f.receipt),f.row(f.outbox)],options);const applied=await run(db,[f.row(f.receipt),f.row(f.outbox)],{...options,apply:true,approvedDigest:plan.digest});
 paths.add(`${root}/retention_audit/${plan.digest}`);for(const p of [f.receipt,f.outbox])paths.add(financialTombstonePath(p));
 ok(applied.deleted===2,'reviewed pair deleted');ok(!(await db.doc(f.receipt).get()).exists,'receipt absent');ok((await db.doc(financialTombstonePath(f.receipt)).get()).data().retentionHold===true,'minimal replay marker retained');
 await assert.rejects(run(db,[f.row(f.receipt),f.row(f.outbox)],{...options,apply:true,approvedDigest:plan.digest}),/RETENTION_PLAN_CHANGED/);assertions++;
 const empty=await run(db,[f.row(f.receipt),f.row(f.outbox)],options);ok(empty.eligible===0,'rerun dry-run safely reports missing, no resurrection');ok((await run(db,[f.row(f.receipt),f.row(f.outbox)],{...options,apply:true,approvedDigest:empty.digest})).deleted===0,'fresh no-op rerun safe');
 const event={id:'evt_LOCAL',kind:'paid',customerId:f.customerId,priceId:'price_LOCAL',paymentReceipt:'in_'+f.uid,amount:500,currency:'JPY',periodStart:early,periodEnd:closed,occurredAt:early,livemode:false};
 const handler=createBillingWebhook({adapter:{id:'stripe',verify:async()=>event},dependencies:()=>({db,auth:{getUser:async()=>{throw new Error('must not consult removed identity');}}}),now:()=>now});
 ok((await handler(new Uint8Array(),'local')).body.reason==='retention_finalized','verified old event acknowledged without resurrecting purged receipt');ok((await handler(new Uint8Array(),'')).status===400,'missing signature rejected even after purge');event.occurredAt='2026-11-30T00:00:00Z';ok((await handler(new Uint8Array(),'local')).status===409,'new post-closure payment event requires review, never silently acknowledged as old replay');event.occurredAt=early;
 const g=await fixture();await db.doc(g.receipt).delete();
 let parent=await run(db,[g.row(g.binding)],options);ok(parent.held[0].reason==='dependent_account_records_remain','binding cannot orphan local billing account');
 const sub=g.base+'subscription',intent=g.base+'checkout_intent';await put(sub,{status:'expired',expiresAt:early,verifiedAt:early,livemode:false});await put(intent,{expiresAt:Date.parse(early),customerId:g.customerId});
 const group=[g.base+'account',g.binding,sub,intent].map(g.row);
 ok((await run(db,group,{...options,verify:async()=>({...await verify(),hasActive:true})})).eligible===0,'active provider prevents parent deletion');
 parent=await run(db,group,options);ok(parent.eligible===4,'complete closed group allows safe parent cleanup');
 await db.doc(sub).update({status:'active',expiresAt:'2027-01-01T00:00:00Z'});await assert.rejects(run(db,group,{...options,apply:true,approvedDigest:parent.digest}),/RETENTION_PLAN_CHANGED/);assertions++;ok((await db.doc(g.binding).get()).exists,'changed contract preserves binding');
 await db.doc(sub).update({status:'expired',expiresAt:early});parent=await run(db,group,options);const result=await run(db,group,{...options,apply:true,approvedDigest:parent.digest});paths.add(`${root}/retention_audit/${parent.digest}`);for(const r of group)paths.add(financialTombstonePath(r.path));ok(result.deleted===4,'closed references deleted atomically');
 const h=await fixture();await db.doc(h.receipt).update({owner:hash('someone-else')});ok((await run(db,[h.row(h.receipt)],options)).held[0].reason==='owner_or_mode_unverified','foreign owner record protected');
 const beforeBinding=(await db.doc(h.binding).get()).data();await db.doc(configPaths[1]).update({livemode:true});ok((await run(db,[h.row(h.receipt)],options)).eligible===0,'wrong mode policy holds');assert.deepEqual((await db.doc(h.binding).get()).data(),beforeBinding);assertions++;
 console.log(`PASS ${assertions} financial retention emulator assertions: review/policy, dry-run/digest, legal and active-contract guards, references, concurrency, minimal replay markers, safe rerun and owner/mode isolation. No real payment or cloud deletion.`);
}finally{
 for(let i=0;i<configPaths.length;i++){if(before[i].exists)await db.doc(configPaths[i]).set(before[i].data());else await db.doc(configPaths[i]).delete();}
 for(const p of paths)await db.doc(p).delete();await loader.close();await db.terminate();await deleteApp(app);
}
