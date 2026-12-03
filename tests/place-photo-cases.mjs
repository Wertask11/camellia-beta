/** No cloud writes. Validate untrusted uploads, object ownership and immutable storage adapter. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServer} from 'vite';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
let checks=0;const ok=(value,message)=>{assert.ok(value,message);checks++;};
try{
 const model=await server.ssrLoadModule('/lib/place/photo-model.ts'),{decodePlacePhoto,currentPhotoIdentity}=await server.ssrLoadModule('/lib/place/photos.ts');
 const data='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5RkAAAAASUVORK5CYII=',id=randomUUID(),slug='synthetic-photo-test';
 const input={operation:'uploadPhoto',slug,photoId:id,contentType:'image/png',data};
 ok(decodePlacePhoto(input).bytes.equals(Buffer.from(data,'base64')),'original bytes preserved');
 for(const patch of [{contentType:'image/svg+xml'},{contentType:'image/jpeg'},{data:'data:image/png;base64,'+data},{data:'<svg onload=alert(1)>'},{data:''},{data:'A'.repeat(4194308)},{photoId:'../../escape'},{filename:'untrusted.png'},{data:data+'\n'}]){assert.throws(()=>decodePlacePhoto({...input,...patch}));checks++;}
 const atLimit=Buffer.alloc(model.MAX_PLACE_PHOTO_BYTES);Buffer.from(data,'base64').copy(atLimit);ok(decodePlacePhoto({...input,data:atLimit.toString('base64')}).bytes.length===model.MAX_PLACE_PHOTO_BYTES,'3MB boundary is accepted without regex stack overflow');
 assert.throws(()=>decodePlacePhoto({...input,data:Buffer.alloc(model.MAX_PLACE_PHOTO_BYTES+1).toString('base64')}),e=>e.code==='PHOTO_TOO_LARGE');checks++;
 const path=model.photoPath(slug,id,'image/png'),url=model.photoUrl(path,randomUUID());ok(model.managedPhotoId(url,slug)===id,'managed image identity recognized');
 assert.throws(()=>model.managedPhotoId(url,'another-store'));checks++;
 ok(model.managedPhotoId('https://example.test/legacy.png',slug)===undefined,'legacy external URL unaffected');
 for(const args of [['../escape',id,'image/png'],[slug,'not-uuid','image/png'],[slug,id,'image/svg+xml']]){assert.throws(()=>model.photoPath(...args));checks++;}
 const identity={uid:'synthetic',operator:true,managedSlugs:['own-store']};
 ok(!(await currentPhotoIdentity({getUser:async()=>({disabled:false,customClaims:{}})},identity)).operator,'revoked operator claim cannot upload');
 await assert.rejects(currentPhotoIdentity({getUser:async()=>({disabled:true})},identity));checks++;
 await assert.rejects(currentPhotoIdentity({getUser:async()=>({disabled:false,emailVerified:false,providerData:[{providerId:'password'}]})},identity));checks++;
 ok((await currentPhotoIdentity({getUser:async()=>({disabled:false,customClaims:{camelliaPlaceOperator:true}})},identity)).operator,'current claim verified');
}finally{await server.close();}
// Inspect real adapter calls through a local SDK stub, including GCS preconditions and token-bound deletion.
let saved,deleted;const metadata={generation:'123',metadata:{firebaseStorageDownloadTokens:'token',camelliaSha256:'hash'}};let saveCode=0,readCode=0;
globalThis.photoSdk={getApps:()=>[{name:'camellia-phase1'}],getStorage:()=>({bucket:name=>{assert.equal(name,'emusch-2a111.firebasestorage.app');return{file:path=>({save:async(bytes,options)=>{saved={bytes,options,path};if(saveCode)throw{code:saveCode};},getMetadata:async()=>{if(readCode)throw{code:readCode};return[metadata];},delete:async options=>{deleted=options;}})};}})};
const adapterServer=await createServer({configFile:false,ssr:{noExternal:['firebase-admin']},server:{middlewareMode:true,hmr:false},plugins:[{name:'photo-local-sdk',enforce:'pre',resolveId(id){return ['firebase-admin/storage','firebase-admin/app'].includes(id)?'\0photo-sdk-'+id:null;},load(id){if(id.startsWith('\0photo-sdk-'))return 'export const getApps=(...a)=>globalThis.photoSdk.getApps(...a);export const getStorage=(...a)=>globalThis.photoSdk.getStorage(...a);';}}]});
try{
 const{firebasePhotoStorage}=await adapterServer.ssrLoadModule('/lib/place/photo-storage.ts'),storage=await firebasePhotoStorage();
 await storage.put('owned/path',Buffer.from('original'),'image/png','token','hash');ok(saved.bytes.toString()==='original'&&saved.options.preconditionOpts.ifGenerationMatch===0&&saved.options.metadata.metadata.firebaseStorageDownloadTokens==='token','immutable write, exact bytes and private object token');
 saveCode=412;await storage.put('owned/path',Buffer.from('original'),'image/png','token','hash');checks++;
 await assert.rejects(storage.put('owned/path',Buffer.from('different'),'image/png','token','different-hash'));checks++;
 await storage.remove('owned/path','wrong-token');ok(deleted===undefined,'mismatched token cannot delete another generation');
 await storage.remove('owned/path','token');ok(deleted.ifGenerationMatch==='123','deletion protected by object generation');
 readCode=404;await storage.remove('owned/path','token');checks++;
 readCode=403;await assert.rejects(storage.remove('owned/path','token'));checks++;
}finally{await adapterServer.close();delete globalThis.photoSdk;}
console.log(`PASS ${checks} photo validation/identity/storage precondition assertions; SDK stub only, not a cloud upload.`);
