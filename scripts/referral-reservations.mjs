/** Deliberate operator-only dry-run/apply. Does not run on a scheduler or enable campaign intake. */
import {createServer} from 'vite';
const [grantId,...args]=process.argv.slice(2),apply=args.includes('--apply'),digest=args.find(v=>v.startsWith('--digest='))?.slice(9),approver=args.find(v=>v.startsWith('--approver='))?.slice(11);
if(!/^[a-f0-9]{64}$/.test(grantId??'')||args.some(v=>v!=='--apply'&&!v.startsWith('--digest=')&&!v.startsWith('--approver=')))throw new Error('Usage: <private grant hash> [--apply --digest=<reviewed digest> --approver=<operator>]');
if(apply&&process.env.CAMELLIA_OPERATOR_CHANGE_APPROVED!=='true')throw new Error('Explicit operator approval required');
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{const {serverAdmin}=await server.ssrLoadModule('/lib/server/admin.ts'),{releaseExpiredReferralReserve}=await server.ssrLoadModule('/lib/referral/budget-release.ts');console.log(JSON.stringify(await releaseExpiredReferralReserve(serverAdmin().db,grantId,{apply,approvedDigest:digest,approvedBy:approver})));}finally{await server.close();}
