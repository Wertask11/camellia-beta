"""Actual My/notification UI, synthetic authenticated session/API. No real login, settings write or Push."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
origin='http://127.0.0.1:4173';out=Path(os.environ.get('CAMELLIA_NOTIFICATION_OUTPUT','work/final-20261130/notification-entry'));out.mkdir(parents=True,exist_ok=True);results=[]
with sync_playwright()as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [320,360,375,390,412,430]:
  for signed in [False,True]:
   c=b.new_context(viewport={'width':width,'height':900},timezone_id='Asia/Tokyo');page=c.new_page();page.set_default_timeout(20000);errors=[];calls=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   c.add_init_script("window.notificationPermissionRequests=0;if(typeof Notification!=='undefined')Notification.requestPermission=async()=>{window.notificationPermissionRequests++;throw Error('No OS permission in layout test');};")
   def route(r):
    if not r.request.url.startswith(origin+'/'):return r.abort()
    if '/api/camellia/notification-settings' in r.request.url:
     calls.append(r.request.method);assert r.request.method=='GET'
     return r.fulfill(json={'deliveryReady':False,'state':'approval_required','revision':4,'registered':False,'preferences':{'requested':False,'topics':[],'frequency':'monthly','updatedAt':'2026-11-30T00:00:00Z'}})
    return r.continue_()
   c.route('**/*',route);page.goto(origin);page.locator('.bottom-nav').wait_for()
   if signed:
    page.evaluate("""async()=>{const {emptyState}=await import('/hooks/useCamelliaStore.ts');const s=emptyState();Object.assign(s.profile,{name:'Notification QA',birthDate:'1995-01-01',womanSelfDeclared:true,agreedAt:new Date().toISOString()});s.onboardingComplete=true;localStorage.setItem('camellia-prototype-v3',JSON.stringify(s));localStorage.setItem('camellia-cache-owner','synthetic-ux-user');sessionStorage.setItem('ux-signed-in','1');sessionStorage.setItem('ux-auth-uid','synthetic-ux-user');}""")
    page.reload();page.locator('.bottom-nav').wait_for()
   page.get_by_role('button',name='My',exact=True).click();page.get_by_text('その他',exact=True).click()
   summary=page.get_by_text('通知の設定を確認する' if signed else '通知の設定',exact=True);expect(summary).to_be_visible();summary.click()
   assert summary.evaluate("e=>e.closest('details').parentElement.closest('details').querySelector(':scope>summary').textContent")=='その他'
   if signed:
    expect(page.get_by_text('通知サービスの準備を確認しています。希望だけを保存できます。受信の許可は利用できるようになってから確認します。',exact=True)).to_be_visible();assert calls
    expect(page.get_by_label('希望する通知頻度',exact=True)).to_have_value('monthly')
    topic=page.get_by_label('場所・体験との出会い',exact=True);topic.check()
    with page.expect_response(lambda response:'/api/camellia/notification-settings' in response.url):page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(topic).to_be_checked()
   else:
    expect(page.get_by_role('button',name='Camellia IDで通知を設定する（無料）',exact=True)).to_be_visible();assert not calls
   assert page.evaluate('window.notificationPermissionRequests')==0
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth');assert not errors,errors
   page.screenshot(path=str(out/f'{width}-{"account" if signed else "free"}.png'),full_page=True)
   results.append({'width':width,'mode':'synthetic account' if signed else 'Free','notificationUnderOther':'PASS','stoppedPreferencesRestored':signed,'editedTopicSurvivesFocus':signed,'automaticPermissionRequests':0,'writes':0,'overflow':False,'pageErrors':errors});c.close()
 b.close()
(out/'results.json').write_text(json.dumps({'scope':'local Chromium + actual My; Auth/API fixtures; not real Push acceptance','results':results},ensure_ascii=False,indent=2)+'\n');print(json.dumps(results,ensure_ascii=False))
