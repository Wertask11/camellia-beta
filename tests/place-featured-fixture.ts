/** Synthetic local layout/interaction data. Never a real publication or photo permission. */
import type {Place} from '../lib/place/model';
const timestamp='2026-12-03T00:00:00.000Z';
export const fixtureMiyabi:Place={id:'cafe-studio-miyabi',slug:'cafe-studio-miyabi',listingType:'listing',status:'published',name:'cafe studio みや美',category:'カフェ',region:'福岡',area:'福岡市西区・姪浜',shortDescription:'音楽とコーヒーに包まれる、自分のためのひととき。',description:'音楽やコーヒーを、自分のペースで楽しむ時間。',address:'福岡県福岡市西区姪の浜6-5-20 2F',openingHours:'11:00〜18:00（水曜・日曜・祝日休）',priceRange:'',duration:'',officialUrl:'https://cafestudio-miyabi.amebaownd.com/',instagramUrl:'',bookingUrl:'',mapUrl:'',imageUrls:[],tags:['コーヒー','音楽','一人時間'],recommendedFor:['quiet','rest','together'],partnerStatus:'none',sponsored:false,specialOffer:'',createdAt:timestamp,updatedAt:timestamp};
export const fixtureOthers:Place[]=[{...fixtureMiyabi,id:'aburayama-citizens-forest',slug:'aburayama-citizens-forest',listingType:'introduction',name:'ABURAYAMA FUKUOKA（検証用）',area:'南区',category:'公園 / 自然',recommendedFor:['move'],shortDescription:'検証用の公開情報紹介。',tags:[],officialUrl:''},{...fixtureMiyabi,id:'fixture-cafe',slug:'fixture-cafe',listingType:'introduction',name:'比較用カフェ（架空fixture）',area:'中央区',tags:[],officialUrl:''}];
type Fixture={scenario:string;calls:string[];events:Array<{name:string;properties?:unknown}>;metrics:unknown[];reset:(scenario:string)=>void};
declare global{interface Window{placeFeaturedFixture:Fixture}}
window.placeFeaturedFixture={scenario:'published',calls:[],events:[],metrics:[],reset(scenario){this.scenario=scenario;this.calls=[];this.events=[];this.metrics=[];}};
export async function requestMembership(){return{plan:'free'};}
export function recordPublicPlaceMetric(...values:unknown[]){window.placeFeaturedFixture.metrics.push(values);}
export async function placeRequest(query='',body?:unknown){
 const state=window.placeFeaturedFixture;state.calls.push(query);if(body)throw new Error('NO_WRITES_IN_LAYOUT_FIXTURE');
 const miyabi={...fixtureMiyabi};
 if(state.scenario==='draft'||state.scenario==='suspended')miyabi.status=state.scenario;
 if(state.scenario==='introduction')miyabi.listingType='introduction';
 if(state.scenario==='advert')miyabi.sponsored=true;
 if(state.scenario==='saved')miyabi.saved=true;
 if(state.scenario==='photo')miyabi.imageUrls=['/fixture-photo.svg'];
 if(query.includes('operatorStatus'))return{operator:false,canPublish:false};
 if(query.includes('slug=')){
  if(state.scenario==='missing')throw new Error('NOT_FOUND');
  if(state.scenario==='failed')throw new Error('NETWORK_ERROR');
  if(state.scenario==='delayed')await new Promise(resolve=>setTimeout(resolve,120));
  return{place:miyabi};
 }
 if(query.includes('cursor='))return{places:[miyabi]};
 if(['later-page','missing','failed','draft','suspended','delayed'].includes(state.scenario))return{places:fixtureOthers,nextCursor:'fixture-cafe'};
 return{places:[...fixtureOthers,miyabi]};
}
