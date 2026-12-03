import type {Place} from '../lib/place/model';
declare global{interface Window{photoLiveCalls:Array<{operation?:unknown;query:string}>}}
window.photoLiveCalls=[];
export async function placeRequest(query='',body?:Record<string,unknown>,operator=false){
 window.photoLiveCalls.push({query,operation:body?.operation});
 const response=await fetch('/api/camellia/place'+query,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(body||operator?{Authorization:'Bearer LOCAL_SYNTHETIC_IDENTITY'}:{})},body:body?JSON.stringify(body):undefined});
 const result=await response.json() as {places:Place[];place:Place;operator?:boolean;canPublish?:boolean;nextCursor?:string;photoId?:string;url?:string;slug?:string;matches?:Array<{slug:string;status:string}>;counts?:Record<string,number>;error?:string};if(!response.ok)throw Error(result.error??'LOCAL_API_FAILED');return result;
}
