import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PlaceScreen} from '../screens/PlaceScreen';
import {fixtureMiyabi} from './place-featured-fixture';
import '../app/globals.css';
const scenario=new URLSearchParams(location.search).get('scenario')??'published';
window.placeFeaturedFixture.reset(scenario);
const track=(name:string,properties?:unknown)=>window.placeFeaturedFixture.events.push({name,properties});
function Fixture(){const[version,setVersion]=useState(0);return <div className="app-shell"><aside className="panel" role="note">ローカルの合成データで確認中。店舗の公開・写真許可を示すものではありません。</aside><button onClick={()=>{window.placeFeaturedFixture.reset('missing');setVersion(v=>v+1);}}>検証用：掲載停止を再読込</button><PlaceScreen key={version} onTrack={track} onBack={()=>{}} demoPlaces={scenario==='demo'?[fixtureMiyabi]:undefined} savedOnly={scenario==='saved'} managementOnly={scenario==='management'}/></div>;}
createRoot(document.getElementById('root')!).render(<Fixture/>);
