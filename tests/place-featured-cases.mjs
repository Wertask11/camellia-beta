/** Real components, synthetic catalog. No Firebase, live operator, photo rights or publication. */
import assert from 'node:assert/strict';
import{Window}from'happy-dom';
import{createServer}from'vite';
import{createElement,act}from'react';
import{resolve}from'node:path';
const dom=new Window({url:'http://localhost/'});
for(const key of ['window','document','HTMLElement','HTMLInputElement','Event','MouseEvent','history','location'])globalThis[key]=key==='window'?dom:dom[key];
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const{createRoot}=await import('react-dom/client');const fixture=resolve('tests/place-featured-fixture.ts');
const server=await createServer({configFile:false,resolve:{alias:[...['@/lib/place/client','@/lib/place/metric-client','@/lib/membership/client'].map(find=>({find,replacement:fixture})),{find:'@',replacement:process.cwd()}]},server:{middlewareMode:true,hmr:false}});
const previousFetch=globalThis.fetch;let app;
try{
 globalThis.fetch=async()=>{throw new Error('Unexpected real request in local fixture');};
 const{PlaceScreen}=await server.ssrLoadModule('/screens/PlaceScreen.tsx');const{fixtureMiyabi:miyabi}=await server.ssrLoadModule('/tests/place-featured-fixture.ts');const{isFeaturedMiyabi,mergePlacePage}=await server.ssrLoadModule('/lib/place/featured.ts');
 assert.ok(isFeaturedMiyabi(miyabi));for(const change of [{status:'draft'},{status:'review'},{status:'suspended'},{listingType:'introduction'},{sponsored:true},{slug:'different-shop'}])assert.ok(!isFeaturedMiyabi({...miyabi,...change}));
 assert.equal(mergePlacePage([miyabi],[{...miyabi,name:'Updated'}],true).length,1);assert.equal(mergePlacePage([miyabi],[{...miyabi,name:'Updated'}],true)[0].name,'Updated');assert.equal(mergePlacePage([miyabi],[],false).length,0);
 const host=document.createElement('div');document.body.append(host);app=createRoot(host);let version=0;const pause=()=>new Promise(r=>setTimeout(r,25));const noop=()=>{};const track=(name,properties)=>window.placeFeaturedFixture.events.push({name,properties});
 const mount=async(scenario,props={})=>{window.placeFeaturedFixture.reset(scenario);await act(async()=>{app.render(createElement(PlaceScreen,{key:++version,onBack:noop,onTrack:track,...props}));await pause();});await act(pause);};
 for(const scenario of ['published','later-page']){await mount(scenario);assert.equal(host.querySelectorAll('.place-featured').length,1,scenario);assert.ok(host.querySelector('.place-featured').compareDocumentPosition(host.querySelector('.place-intents'))&4,'feature precedes filters');assert.equal(host.querySelectorAll('.place-featured-open').length,1);}
 assert.ok(window.placeFeaturedFixture.calls.some(q=>q.includes('slug=')),'later page fetched through public detail');assert.equal(window.placeFeaturedFixture.metrics.length,0,'render does not count as detail view');
 const loadMore=[...host.querySelectorAll('button')].find(b=>b.textContent.includes('さらに場所を見る'));await act(async()=>{loadMore.click();await pause();});assert.equal(host.querySelectorAll('.place-featured-open').length,1,'paginated duplicate is removed');
 const category=[...host.querySelectorAll('.place-filters label')].find(n=>n.textContent.startsWith('カテゴリ')).querySelector('select');await act(async()=>{category.value='公園 / 自然';category.dispatchEvent(new Event('change',{bubbles:true}));});assert.equal(host.querySelectorAll('.place-featured').length,0,'feature respects category');assert.match(host.textContent,/ABURAYAMA/);
 await mount('published');const button=host.querySelector('.place-featured-open');await act(async()=>{button.click();await pause();});assert.ok(host.querySelector('.place-detail--featured'));assert.equal(window.placeFeaturedFixture.metrics.length,1);assert.equal(window.placeFeaturedFixture.events.filter(e=>e.name==='place_view').length,1);
 for(const scenario of ['missing','failed','draft','suspended','introduction','advert']){await mount(scenario);assert.equal(host.querySelectorAll('.place-featured').length,0,scenario);assert.match(host.textContent,/ABURAYAMA/);assert.equal(host.querySelectorAll('[role=alert]').length,0,scenario+' is not a catalog failure');if(scenario==='advert')assert.match(host.querySelector('[aria-label="広告の掲載場所"]').textContent,/みや美/);}
 for(const props of [{demoPlaces:[miyabi]},{savedOnly:true},{managementOnly:true}]){await mount('published',props);assert.equal(host.querySelectorAll('.place-featured').length,0);assert.ok(!window.placeFeaturedFixture.calls.some(q=>q.includes('slug=')));}
 await mount('saved',{savedOnly:true});assert.equal(host.querySelectorAll('.place-featured').length,0);assert.match(host.querySelector('.place-card').textContent,/みや美/,'saved Miyabi keeps the existing saved-list card');
 await mount('delayed');await mount('published',{managementOnly:true});await act(async()=>{await new Promise(r=>setTimeout(r,160));});assert.equal(host.querySelectorAll('.place-featured').length,0,'stale public feature does not enter management');
 console.log('PASS real PlaceScreen feature: publication/ad boundaries, first placement, pagination deduplication, filters, detail analytics, saved/demo/management isolation, unavailable and stale requests. Synthetic data only.');
}finally{if(app)await act(async()=>app.unmount());globalThis.fetch=previousFetch;await server.close();await dom.happyDOM.abort();}
