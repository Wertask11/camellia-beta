import { SERVER_ROOT } from '../server/admin.js';
/** Existing unscoped records remain read-only migration sources. Never erase a contract by switching keys. */
export function billingCollection(name:string,live?:boolean){
 return `${SERVER_ROOT}/billing_${live===undefined?'':live?'live_':'test_'}${name}`;
}
export function billingAdminPath(uid:string,name:string,live?:boolean){
 return `camellia_users/${uid}/admin/billing_${live===undefined?'':live?'live_':'test_'}${name}`;
}
