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
 const{safePlacePhotoUrl,safePlaceUrl}=await server.ssrLoadModule('/lib/place/model.ts');
 ok(safePlacePhotoUrl('https://camellia-beta.vercel.app'+url)===url&&model.managedPhotoId('https://camellia-beta.vercel.app'+url,slug)===id,'owned absolute links normalize without bypassing ownership');
 ok(safePlacePhotoUrl(url)===url,'only owned relative image route accepted');
 for(const unsafe of ['//evil.example/a.png','/other-path.png',url+'&extra=1',url+'#fragment',url.replace('token=','wrong=')]){assert.throws(()=>safePlacePhotoUrl(unsafe));checks++;}
 assert.throws(()=>safePlaceUrl(url,true));checks++;
 ok(!model.photoExtension('constructor')&&!model.photoExtension('toString'),'MIME allowlist excludes object prototype properties');
 const legacy=`https://firebasestorage.googleapis.com/v0/b/${model.PLACE_PHOTO_BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${randomUUID()}`;ok(model.managedPhotoId(legacy,slug)===id,'previous managed Storage URLs still recognized');
 const identity={uid:'synthetic',operator:true,managedSlugs:['own-store']};
 ok(!(await currentPhotoIdentity({getUser:async()=>({disabled:false,customClaims:{}})},identity)).operator,'revoked operator claim cannot upload');
 await assert.rejects(currentPhotoIdentity({getUser:async()=>({disabled:true})},identity));checks++;
 await assert.rejects(currentPhotoIdentity({getUser:async()=>({disabled:false,emailVerified:false,providerData:[{providerId:'password'}]})},identity));checks++;
 ok((await currentPhotoIdentity({getUser:async()=>({disabled:false,customClaims:{camelliaPlaceOperator:true}})},identity)).operator,'current claim verified');
}finally{await server.close();}
console.log(`PASS ${checks} photo validation/identity/URL assertions. No cloud upload.`);
