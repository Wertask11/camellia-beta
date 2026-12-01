import React from 'react';
import {createRoot} from 'react-dom/client';
import {PlaceScreen} from '@/screens/PlaceScreen';
import '@/app/globals.css';
const fixture={calls:[] as string[],slowCafe:false,failNext:false};Object.assign(window,{catalogFixture:fixture});
const nativeFetch=window.fetch.bind(window);window.fetch=async(input,init)=>{if(typeof input==='string'&&input.startsWith('/api/camellia/place')){fixture.calls.push(input);if(fixture.failNext){fixture.failNext=false;return Response.json({error:'NETWORK_UNAVAILABLE'},{status:503});}const filter=new URL(input,location.origin).searchParams.get('filter');if(fixture.slowCafe&&filter&&JSON.parse(filter).category==='カフェ'){const response=await nativeFetch(input,init);await new Promise(resolve=>setTimeout(resolve,1100));return response;}}return nativeFetch(input,init);};
const track=()=>{};createRoot(document.getElementById('root')!).render(<PlaceScreen onBack={()=>{}} onTrack={track}/>);
