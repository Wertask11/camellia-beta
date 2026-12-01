import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { spawnSync } from 'node:child_process';
import { writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const loader=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const {reviewedRetentionPolicies:validate}=await loader.ssrLoadModule('/lib/server/retention-policy.ts');
 const {parseFinancialReview}=await loader.ssrLoadModule('/lib/server/financial-retention.ts');
 const {inspectBillingRetention}=await loader.ssrLoadModule('/lib/billing/stripe.ts');
 const approved={financial_test:{retentionMs:1000,anchor:'approvedClosureAt',legalApproved:true,legalBasis:'LOCAL TEST ONLY'}};
 assert.equal(validate(approved,'test').financial_test.approved,true);
 for(const v of [{}, {...approved,financial_test:{...approved.financial_test,legalApproved:false}}, {...approved,financial_test:{...approved.financial_test,legalBasis:''}}, {...approved,financial_test:{...approved.financial_test,anchor:'createdAt'}}, {arbitrary:{retentionMs:10,anchor:'createdAt'}}])assert.throws(()=>validate(v,'test'));
 assert.equal(validate({partner_shares:{retentionMs:1000,anchor:'expiresAt'}},'test').partner_shares.anchor,'expiresAt');
 const fixtureDir=mkdtempSync(join(tmpdir(),'camellia-financial-retention-')),file=join(fixtureDir,'reviewed-policy.json');
 try{
  writeFileSync(file,JSON.stringify(approved));
  const r=spawnSync(process.execPath,['scripts/retention-policy.mjs','--validate',file,'LOCAL'],{encoding:'utf8',env:{...process.env,FIREBASE_SERVICE_ACCOUNT_JSON:''}});
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/No Firebase connection or write/);
 }finally{rmSync(fixtureDir,{force:true,recursive:true});}
 const row={path:'camellia_admin/release_phase1/billing_test_receipts/local',ownerUid:'local',customerId:'cus_LOCAL',closedAt:'2020-01-01T00:00:00Z',financialReconciled:true,legalCaseClosed:true};
 for(const path of ['camellia_users/local','camellia_users/another/admin/billing_test_account','camellia_admin/release_phase1/billing_receipts/local','camellia_users/local/admin/decorations','camellia_admin/release_phase1/billing_test_receipts/../x'])assert.throws(()=>parseFinancialReview([{...row,path}]));
 assert.throws(()=>parseFinancialReview([row,row]));
 assert.throws(()=>parseFinancialReview([{...row,extra:true}]));
 const cfg={secretKey:'sk_test_LOCAL',priceId:'price_LOCAL',webhookSecret:'whsec_LOCAL',appUrl:'https://local.invalid'};
 const state={customer:{id:'cus_LOCAL',livemode:false,created:1500000000,balance:0},subs:[],sessions:[],invoices:[],charges:[],more:false};
 const calls=[];
 const provider=async(url,options)=>{
  assert.equal(options.method,'GET','retention must never mutate Stripe');calls.push(url);
  const u=new URL(url),key=u.pathname.endsWith('/cus_LOCAL')?'customer':u.pathname.endsWith('/subscriptions')?'subs':u.pathname.endsWith('/sessions')?'sessions':u.pathname.endsWith('/invoices')?'invoices':'charges';
  return{ok:true,status:200,json:async()=>key==='customer'?state.customer:{data:state[key],has_more:state.more}};
 };
 let p=await inspectBillingRetention(cfg,'cus_LOCAL',provider);assert.equal(p.verified,true);assert.equal(p.hasActive,false);const fp=p.fingerprint;
 state.subs=[{id:'sub_LOCAL',customer:'cus_LOCAL',livemode:false,status:'active',created:1600000000}];
 assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).hasActive,true);
 state.subs[0].status='canceled';state.subs[0].ended_at=1700000000;
 p=await inspectBillingRetention(cfg,'cus_LOCAL',provider);assert.equal(p.hasActive,false);assert.equal(p.latestActivity,1700000000000);assert.notEqual(p.fingerprint,fp);
 state.invoices=[{id:'in_LOCAL',customer:'cus_LOCAL',livemode:false,status:'paid',created:1500000000,status_transitions:{paid_at:1700000001}}];
 p=await inspectBillingRetention(cfg,'cus_LOCAL',provider);assert.equal(p.verified,true);assert.equal(p.latestActivity,1700000001000);
 for(const status of ['draft','open','uncollectible']){state.invoices[0].status=status;assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).verified,false);}
 state.invoices=[];state.more=true;assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).reason,'provider_history_incomplete');
 state.more=false;state.customer.balance=10;assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).verified,false);
 state.customer.balance=0;state.charges=[{id:'ch_LOCAL',customer:'cus_LOCAL',livemode:true,status:'succeeded',created:1700000000}];assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).reason,'provider_mode_unverified');
 state.charges[0].livemode=false;state.charges[0].disputed=true;assert.equal((await inspectBillingRetention(cfg,'cus_LOCAL',provider)).verified,false);
 assert.ok(calls.every(u=>u.startsWith('https://api.stripe.com/v1/')));
 console.log('PASS financial policy validation, prohibited paths, no-credential CLI, read-only Stripe mode/history/open-payment/active-subscription guards. Synthetic provider only.');
}finally{await loader.close();}
