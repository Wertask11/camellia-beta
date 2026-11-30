/** Operator CLI: no inferred budget, end date, AI allowance, overlap rule or artwork approval. */
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
const [operation,file,approver]=process.argv.slice(2);
if(!['--show','--start','--stop'].includes(operation))throw new Error('Usage: --show | --stop | --start <reviewed-config.json> <approver>');
if(operation!=='--show'&&process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED!=='true')throw new Error('Explicit operator approval required');
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const {serverAdmin,SERVER_ROOT}=await server.ssrLoadModule('/lib/server/admin.ts');
 const {referralConfiguration}=await server.ssrLoadModule('/lib/referral/config.ts');
 const {currentTrialPricing}=await server.ssrLoadModule('/lib/referral/ai-readiness.ts');
 const {db}=serverAdmin(),ref=db.doc(SERVER_ROOT+'/config/referral');
 if(operation==='--show')console.log(JSON.stringify((await ref.get()).data()??null));
 else if(operation==='--stop'){await ref.set({accepting:false,stoppedAt:new Date().toISOString()},{merge:true});console.log('New acceptance stopped. Earned trial and decoration rights retained.');}
 else{
  if(!file||!approver?.trim())throw new Error('Reviewed configuration and approver required');
  const value=JSON.parse(await readFile(file,'utf8')),checked=referralConfiguration(value);
  if(!checked.config||!checked.config.accepting)throw new Error('Missing approved campaign fields: '+checked.missing.join(','));
  const [catalog,pricing]=await Promise.all([db.doc(SERVER_ROOT+'/config/tree_decoration_catalog').get(),db.doc(SERVER_ROOT+'/config/ai_observation').get()]);
  const c=catalog.data(),p=pricing.data();
  if(c?.approved!==true||!Array.isArray(c.items)||!checked.config.decorationIds.every(id=>c.items.some(item=>item.id===id)))throw new Error('Approved artwork catalog required; this command never approves designs');
  const models=[process.env.GEMINI_MODEL||'gemini-3.8-flash',process.env.GEMINI_FALLBACK_MODEL??'gemini-3.1-flash-lite'].filter(Boolean);
  if(p?.approved!==true||p.trialGenerationApproved!==true||!models.every(model=>currentTrialPricing(p.pricing?.[model])))throw new Error('Current approved AI pricing and trial control required');
  await ref.set({...checked.config,approvedBy:approver.trim(),checkedAt:new Date().toISOString()});
  console.log('Reviewed campaign configuration stored. No Vercel flags changed and no user rewarded by this command.');
 }
}finally{await server.close();}
