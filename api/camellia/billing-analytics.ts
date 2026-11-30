import { createHash, timingSafeEqual } from 'node:crypto';
import { adminConfigured, serverAdmin } from '../../lib/server/admin.js';
import { billingAnalyticsPreferencePath, dispatchBillingAnalytics } from '../../lib/billing/analytics.js';
type Req={method?:string;headers:Record<string,string|string[]|undefined>;body?:unknown};
type Res={setHeader:(k:string,v:string)=>void;status:(n:number)=>{json:(v:unknown)=>void}};
export default async function billingAnalytics(req:Req,res:Res){
 res.setHeader('Cache-Control','no-store');
 if(!adminConfigured())return res.status(503).json({error:'UNAVAILABLE'});
 try{
  const {db,auth}=serverAdmin();
  if(req.method==='GET'){
   const secret=process.env.CRON_SECRET,header=req.headers.authorization;
   if(!secret||typeof header!=='string'||!timingSafeEqual(createHash('sha256').update(header).digest(),createHash('sha256').update(`Bearer ${secret}`).digest()))return res.status(401).json({error:'UNAUTHORIZED'});
   return res.status(200).json(await dispatchBillingAnalytics(db));
  }
  const body=req.body as Record<string,unknown>|undefined,header=req.headers.authorization;
  if(req.method!=='POST'||!body||Object.keys(body).length!==1||body.operation!=='stop')return res.status(400).json({error:'INVALID_REQUEST'});
  if(typeof header!=='string'||!header.startsWith('Bearer '))return res.status(401).json({error:'LOGIN_REQUIRED'});
  const user=await auth.verifyIdToken(header.slice(7),true);
  if(user.firebase?.sign_in_provider==='anonymous'||user.firebase?.sign_in_provider==='password'&&user.email_verified!==true)return res.status(401).json({error:'LOGIN_REQUIRED'});
  await Promise.all([true,false].map(live=>db.doc(billingAnalyticsPreferencePath(user.uid,live)).set({disabled:true,updatedAt:new Date()},{merge:true})));
  return res.status(200).json({stopped:true});
 }catch{return res.status(503).json({error:'ANALYTICS_UNAVAILABLE'});}
}
