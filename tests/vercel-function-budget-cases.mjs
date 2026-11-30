/** Local packaging/handler boundary checks. Not a successful Vercel deployment or real Cron/Stripe test. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'vite';
const routes=(await readdir('api/camellia')).filter(name=>name.endsWith('.ts'));
assert.equal(routes.length,12,'Hobby budget includes every native API entry');
for(const name of ['chat','free-chat','billing-webhook','notification-cron','circle','place','membership','checkout','share','referral','tree-decoration','notification-settings'])assert.ok(routes.includes(name+'.ts'));
const config=JSON.parse(await readFile('vercel.json','utf8'));
const rewrite=config.rewrites.find(r=>r.source==='/api/camellia/billing-analytics');
assert.ok(rewrite);const destination=new URL(rewrite.destination,'https://local.invalid');
assert.equal(destination.pathname,'/api/camellia/membership');
assert.equal(destination.searchParams.get('camelliaRoute'),'billing-analytics');
assert.ok(config.crons.some(c=>c.path==='/api/camellia/billing-analytics'));
const writes=[];
const server=await createServer({configFile:false,root:process.cwd(),resolve:{alias:{'@':process.cwd()}},server:{middlewareMode:true,hmr:false},plugins:[{name:'packaging-private-api-fixture',enforce:'pre',resolveId(id){if(id.endsWith('/server/admin.js'))return '\0budget-admin';},load(id){if(id==='\0budget-admin')return 'export const SERVER_ROOT="camellia_admin/release_phase1";export const adminConfigured=()=>true;export const serverAdmin=()=>globalThis.__functionBudgetDeps;';}}]});
globalThis.__functionBudgetDeps={db:{doc:path=>({set:async value=>writes.push({path,value})})},auth:{verifyIdToken:async(token,revoked)=>{assert.equal(revoked,true);if(token==='verified')return{uid:'LOCAL-ONLY-OWNER',firebase:{sign_in_provider:'password'},email_verified:true};if(token==='unverified')return{uid:'LOCAL-ONLY-OWNER',firebase:{sign_in_provider:'password'},email_verified:false};throw new Error('invalid local token');}}};
const originalCron=process.env.CRON_SECRET;delete process.env.CRON_SECRET;
try{
 const {default:handler}=await server.ssrLoadModule('/api/camellia/membership.ts');
 const call=async(method,query={},body,token)=>{let status,value;await handler({method,query,body,headers:token?{authorization:'Bearer '+token}:{}},{setHeader(){},status(n){status=n;return{json(v){value=v;}};}});return{status,value};};
 assert.equal((await call('GET')).value.plan,'free','ordinary membership probe retains its contract');
 const q=Object.fromEntries(destination.searchParams);
 assert.equal((await call('GET',q)).status,401,'rewrite cannot turn an anonymous request into a Cron');
 assert.equal((await call('POST',q,{operation:'stop'})).status,401);
 assert.equal((await call('POST',q,{operation:'stop'},'unverified')).status,401);
 assert.equal((await call('POST',q,{operation:'stop',uid:'OTHER'},'verified')).status,400);
 assert.equal(writes.length,0);
 assert.equal((await call('POST',q,{operation:'stop'},'verified')).value.stopped,true);
 assert.equal(writes.length,2);
 const ownerHash=createHash('sha256').update('LOCAL-ONLY-OWNER').digest('hex');
 assert.deepEqual(writes.map(w=>w.path).sort((a,b)=>a.localeCompare(b)),['live','test'].map(mode=>`camellia_admin/release_phase1/billing_${mode}_analytics_preferences/${ownerHash}`).sort((a,b)=>a.localeCompare(b)));
 assert.ok(writes.every(w=>w.value.disabled===true),'only the verified owner analytics preferences are stopped');
 assert.equal((await call('GET',{camelliaRoute:['billing-analytics','other']})).value.plan,'free','ambiguous array selectors cannot dispatch privileged operations');
 console.log('PASS 12 native functions, unchanged public URLs via exact rewrite, ordinary membership, Cron auth, verified owner-only analytics stop and payload allowlist. Local handler fixture only.');
}finally{if(originalCron===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=originalCron;delete globalThis.__functionBudgetDeps;await server.close();}
