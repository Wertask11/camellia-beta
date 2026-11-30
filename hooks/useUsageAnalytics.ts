'use client';
import {analyticsDeployment} from '@/lib/analytics/deployment';
import {useEffect,useRef} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {schoolParkAuth} from '@/lib/schoolpark/firebase';
import {requestMembership} from '@/lib/membership/client';
import {usageProperties} from '@/lib/analytics/usage';
const tagged=(...args:Parameters<typeof usageProperties>)=>({...usageProperties(...args),...analyticsDeployment()});
/** Unknown paid status is omitted, never mislabeled Free. Server entitlements stay authoritative. */
export function useUsageAnalytics(deviceOnly:boolean,ready:boolean){
 const value=useRef(tagged(deviceOnly,null));
 useEffect(()=>{
  if(deviceOnly){value.current=tagged(true,null);return;}
  let revision=0;const off=onAuthStateChanged(schoolParkAuth,user=>{const stamp=++revision;value.current=tagged(false,user);if(ready&&user&&!user.isAnonymous)void requestMembership().then(member=>{if(revision===stamp&&schoolParkAuth.currentUser?.uid===user.uid)value.current=tagged(false,user,member.plan);}).catch(()=>{/* Keep unknown, do not downgrade paid rights or misclassify. */});});
  return()=>{revision++;off();};
 },[deviceOnly,ready]);
 return value;
}
