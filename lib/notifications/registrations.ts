import {createHash} from 'node:crypto';
import {SERVER_ROOT} from '../server/admin.js';
export const endpointHash=(endpoint:string)=>createHash('sha256').update(endpoint).digest('hex');
export const endpointOwnerPath=(endpoint:string)=>`${SERVER_ROOT}/notification_endpoint_owners/${endpointHash(endpoint)}`;
export function registeredEndpoints(value:Record<string,unknown>|undefined):string[]{
 if(value?.permission!=='granted')return [];
 const values=Array.isArray(value.recipients)?value.recipients:[value.recipient];
 return [...new Set(values.filter((v):v is string=>typeof v==='string'&&v.length<=1000))].slice(0,8);
}
