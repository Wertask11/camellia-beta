/** Standalone Node packaging: Vite's @ alias must not hide a server dependency on client Fortune data. */
import assert from 'node:assert/strict';
import {transform} from 'esbuild';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
await mkdir('work',{recursive:true});
const dir=await mkdtemp(resolve('work/place-runtime-'));
await writeFile(join(dir,'package.json'),JSON.stringify({type:'commonjs'}));
const seen=new Set();
async function compile(relative){
 if(seen.has(relative))return;seen.add(relative);
 if(relative.endsWith('.json')){const output=join(dir,relative);await mkdir(dirname(output),{recursive:true});await writeFile(output,await readFile(relative));return;}
 const {code}=await transform(await readFile(relative,'utf8'),{loader:'ts',format:'cjs',target:'node24'});
 const output=join(dir,relative.replace(/\.ts$/,'.js'));await mkdir(dirname(output),{recursive:true});await writeFile(output,code);
 for(const match of code.matchAll(/require\(["']([^"']+)["']\)/g)){
  const name=match[1];
  assert.ok(!name.startsWith('@/'),'Server runtime imported a client-only alias: '+name);
  if(name.startsWith('.'))await compile(resolve(dirname(relative),name).slice(process.cwd().length+1).replace(/\.js$/,'.ts'));
 }
}
try{
 await compile('lib/place/recommendation.ts');
 assert.ok(!seen.has('lib/fortune/engine.ts'),'Place server must not initialize Fortune/client catalog');
 const script=`const assert=require('node:assert/strict');const {rankPlaces,localPlaceIntents}=require(${JSON.stringify(join(dir,'lib/place/recommendation.js'))});assert.equal(typeof rankPlaces,'function');assert.deepEqual(rankPlaces([],[]),[]);assert.deepEqual(localPlaceIntents({checkins:[{createdAt:'2026-11-17T15:00:00Z',mood:1}],actions:[]},new Date('2026-11-18T00:00:00Z')),['rest','quiet']);console.log('PASS standalone Place CommonJS load, no alias/client data, preserved JST recommendation behavior');`;
 const result=spawnSync(process.execPath,['--no-experimental-require-module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(result.status,0,result.stderr);console.log(result.stdout.trim());
 // Load the actual API in native ESM too: Vite SSR and CJS hide missing JSON import attributes.
 const esmRoot=join(dir,'esm');await mkdir(esmRoot);await writeFile(join(esmRoot,'package.json'),JSON.stringify({type:'module'}));const esmSeen=new Set();
 async function nativeGraph(relative){
  if(esmSeen.has(relative))return;esmSeen.add(relative);
  const destination=join(esmRoot,relative.replace(/\.ts$/,'.js'));await mkdir(dirname(destination),{recursive:true});
  if(relative.endsWith('.json')){await writeFile(destination,await readFile(relative));return;}
  const{code}=await transform(await readFile(relative,'utf8'),{loader:'ts',format:'esm',target:'node24'});await writeFile(destination,code);
  const imports=[...code.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)["']([^"']+)["']/g)].map(match=>match[1]);
  for(const specifier of imports){assert.ok(!specifier.startsWith('@/'),'Native API cannot depend on client aliases');if(specifier.startsWith('.')){let target=resolve(dirname(relative),specifier).slice(process.cwd().length+1);if(target.endsWith('.js')&&!existsSync(target))target=target.replace(/\.js$/,'.ts');await nativeGraph(target);}}
 }
 await nativeGraph('api/camellia/place.ts');
 const probe=`import assert from 'node:assert/strict';const{default:handler}=await import(${JSON.stringify(join(esmRoot,'api/camellia/place.js'))});let status,payload;await handler({method:'GET',headers:{},query:{status:'1'}},{setHeader(){},status(value){status=value;return{json(value){payload=value}}}});assert.equal(status,200);assert.deepEqual(payload,{enabled:false});console.log('PASS native Node ESM Place API initialization and disabled status without credentials or network');`;
 const native=spawnSync(process.execPath,['--input-type=module','-e',probe],{encoding:'utf8',timeout:15000,env:{...process.env,FIREBASE_SERVICE_ACCOUNT_JSON:'',CAMELLIA_PLACE_ENABLED:'false'}});assert.equal(native.status,0,native.stderr);console.log(native.stdout.trim());
}finally{await rm(dir,{recursive:true,force:true});}
