/** Local layout fixture only. It neither authenticates a real user nor writes to Firebase. */
import input from '../data/place-listings/cafe-studio-miyabi.draft.json';
import {validatePlace,type Place} from '../lib/place/model';
declare global{interface Window{miyabiFixture:{calls:Array<{query:string;operation?:unknown;expectedUpdatedAt?:unknown}>;events:string[]}}}
window.miyabiFixture={calls:[],events:[]};
let place:Place={...validatePlace(input),id:input.slug,status:'draft',createdAt:'2026-12-01T00:00:00.000Z',updatedAt:'2026-12-01T00:00:00.000Z'};
export async function placeRequest(query='',body?:Record<string,unknown>){
 window.miyabiFixture.calls.push({query,operation:body?.operation,expectedUpdatedAt:body?.expectedUpdatedAt});
 if(query.includes('operatorStatus'))return{operator:true,canPublish:!new URL(location.href).searchParams.has('merchant')};
 if(body?.operation==='prepareMiyabiDraft')return{outcome:'existing',matches:[{slug:place.slug,status:place.status}]};
 if(body){if(body.operation!=='save')throw new Error('ONLY_LOCAL_DRAFT_SAVE_ALLOWED');place={...place,...validatePlace(body.place as Record<string,unknown>),status:'draft',updatedAt:'2026-12-01T00:01:00.000Z'};return{ok:true};}
 return query.includes('slug=')?{place}:{places:[place]};
}
