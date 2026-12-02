/** Default is local preparation only. Real writes require an existing verified Place operator. */
import {createServer} from 'vite';
const args=process.argv.slice(2),mode=args[0]??'--plan';
if(!['--plan','--check','--apply'].includes(mode)||(mode==='--plan'?args.length>1:args.length!==3||args[1]!=='--operator-uid'||!/^([^/\\]{1,128})$/.test(args[2])))throw new Error('Usage: --plan | --check --operator-uid <existing UID> | --apply --operator-uid <existing UID>');
if(mode==='--apply'&&process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED!=='true')throw new Error('Explicit draft-write approval required');
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const {miyabiDraft,stageMiyabiDraft,miyabiOperator}=await server.ssrLoadModule('/lib/place/miyabi-draft.ts');
 if(mode==='--plan')console.log(JSON.stringify({scope:'local preparation; no Firebase connection or write',payload:{operation:'save',expectedUpdatedAt:null,place:miyabiDraft()},status:'draft',missing:['permitted photos and photo evidence','price range','shop confirmation of final listing text'],publish:false},null,2));
 else{
  const {serverAdmin}=await server.ssrLoadModule('/lib/server/admin.ts');const {db,auth}=serverAdmin(),identity=await miyabiOperator(auth,args[2]);
  const result=await stageMiyabiDraft(db,identity,mode==='--apply');console.log(JSON.stringify(result));
 }
}catch(error){const allowed=['OPERATOR_REQUIRED','SUSPENDED','DUPLICATE_SCAN_INCOMPLETE','SERVER_STORAGE_NOT_CONFIGURED','FIREBASE_PROJECT_MISMATCH','INVALID_PLACE'];const code=error&&typeof error==='object'?'code'in error?String(error.code):'message'in error?String(error.message):'':'';console.error(allowed.includes(code)?code:'MIYABI_DRAFT_UNAVAILABLE');process.exitCode=1;}finally{await server.close();}
