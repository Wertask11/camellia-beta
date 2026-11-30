/** Deliberate operator CLI. No default durations or inferred legal retention obligations. */
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
const [operation,file,approvedBy]=process.argv.slice(2);
if(!['--show','--approve-json','--pause'].includes(operation))throw new Error('Usage: --show | --pause | --approve-json <policy.json> <approver>');
if(operation!=='--show'&&process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED!=='true')throw new Error('Explicit operator approval required');
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const {serverAdmin}=await server.ssrLoadModule('/lib/server/admin.ts');
 const {EXPIRY_COLLECTIONS}=await server.ssrLoadModule('/lib/server/retention.ts');
 const ref=serverAdmin().db.doc('camellia_admin/release_phase1/config/retention');
 if(operation==='--show')console.log(JSON.stringify((await ref.get()).data()??null));
 else if(operation==='--pause'){await ref.set({paused:true},{merge:true});console.log('Cleanup paused. No records deleted.');}
 else{
  if(!file||!approvedBy?.trim())throw new Error('A reviewed policy file and approver are required');
  const input=JSON.parse(await readFile(file,'utf8')),collections={};
  if(!input||typeof input!=='object'||Array.isArray(input)||!Object.keys(input).length)throw new Error('Invalid policy');
  for(const [name,value]of Object.entries(input)){
   if(!EXPIRY_COLLECTIONS.includes(name)||!value||typeof value!=='object'||!Number.isSafeInteger(value.retentionMs)||value.retentionMs<=0||!['expiresAt','createdAt'].includes(value.anchor)||Object.keys(value).some(k=>!['retentionMs','anchor','requireInvoiceVerified'].includes(k))||value.requireInvoiceVerified!==undefined&&typeof value.requireInvoiceVerified!=='boolean')throw new Error('Invalid or unapproved policy field');
   collections[name]={...value,approved:true,approvedBy:approvedBy.trim(),approvedAt:new Date().toISOString()};
  }
  // Changing policies never resumes a stopped job. Delete still requires a fresh dry-run digest.
  await ref.set({collections},{merge:true});console.log('Reviewed policies stored. No cleanup run or schedule enabled.');
 }
}finally{await server.close();}
