"""Actual conversation/client/error UI; synthetic Auth/provider only. No payment or OS acceptance."""
import os,json,re,time,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
origin='http://127.0.0.1:4323';out=Path(os.environ.get('CAMELLIA_PLUS_POLICY_OUTPUT','work/final-20261130/plus-policy-browser'));out.mkdir(parents=True,exist_ok=True)
with socket.socket()as probe:
 assert probe.connect_ex(('127.0.0.1',4323))!=0,'Fixture port already in use; do not replace another service'
log=(out/'server.log').open('w');server=subprocess.Popen(['node','tests/conversation-v3-layout.mjs'],stdout=log,stderr=subprocess.STDOUT,env={**os.environ,'CONVERSATION_V3_PORT':'4323'})
try:
 for _ in range(100):
  if server.poll()is not None:raise RuntimeError('Fixture stopped')
  try:
   with urllib.request.urlopen(origin+'/conversation-v3-fixture',timeout=2)as r:
    if r.status==200:break
  except Exception:pass
  time.sleep(.2)
 else:raise RuntimeError('Fixture did not start')
 results=[]
 with sync_playwright()as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
  for width in [320,360,375,390,412,430,768,1280]:
   c=browser.new_context(viewport={'width':width,'height':900},timezone_id='Asia/Tokyo',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort());page=c.new_page();page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(origin+'/conversation-v3-fixture');page.get_by_role('heading',name='Camelliaに話す',exact=True).wait_for();page.get_by_role('button',name=re.compile('^新しい会話を始める')).click()
   page.evaluate("""()=>{const base=fetch;window.v3Fixture.injectedError={error:'plan_temporarily_unavailable',category:'provider_error',status:503};globalThis.fetch=async(input,init)=>{const f=window.v3Fixture;if(input==='/api/camellia/chat'&&init?.method==='POST'&&f.injectedError){const value=f.injectedError;f.injectedError=null;f.calls.push(JSON.parse(init.body));return Response.json({error:value.error,category:value.category},{status:value.status});}return base(input,init);};}""")
   box=page.get_by_role('textbox',name='Camelliaへのメッセージ');box.fill('今日は少し話したい');page.get_by_role('button',name='送信',exact=True).click();expect(page.locator('.chat-error')).to_contain_text('会話の追加枠を確認しています。');expect(page.locator('.bubble.user')).to_have_count(1);expect(page.locator('.bubble.assistant')).to_have_count(0)
   page.locator('.model-selector-trigger').click();page.get_by_role('menuitemradio',name=re.compile('Lactone')).click();assert page.evaluate('window.v3Fixture.calls.length')==1,'switching style must not silently retry the failed call';page.get_by_role('button',name='もう一度試す',exact=True).click();expect(page.locator('.bubble.assistant')).to_have_count(1);expect(page.locator('.bubble.user')).to_have_count(1);assert page.evaluate('window.v3Fixture.calls[1].modelId')=='yura','retry keeps the original style'
   page.evaluate("window.v3Fixture.injectedError={error:'plus_daily_limit_reached',category:'rate_limited',status:429}");box.fill('今日の予定を整理したい');page.get_by_role('button',name='送信',exact=True).click();expect(page.locator('.chat-error')).to_contain_text('今日利用できる会話の回数に達しました。');assert '30回'not in page.locator('.chat-error').inner_text();expect(page.locator('.bubble.user')).to_have_count(2);assert page.evaluate('window.v3Fixture.calls[2].modelId')=='lactone'
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth');assert not errors,errors;page.screenshot(path=str(out/f'{width}.png'),full_page=True)
   page.set_viewport_size({'width':width,'height':560});assert not page.evaluate('document.documentElement.scrollWidth>innerWidth');expect(box).to_be_visible();results.append({'width':width,'planErrorCopy':'PASS','dailyErrorDoesNotClaimFree30':'PASS','retryKeepsStyleAndOneUserMessage':'PASS','styleSwitchDoesNotAutoRetry':'PASS','overflow':False,'shortViewport':'synthetic only','pageErrors':errors});c.close()
  browser.close()
 (out/'results.json').write_text(json.dumps({'scope':'local Chromium + actual components/client; synthetic Auth/provider; not real Plus/payment/OS keyboard','results':results},ensure_ascii=False,indent=2)+'\n');print(json.dumps(results,ensure_ascii=False))
finally:
 server.terminate()
 try:server.wait(timeout=8)
 except subprocess.TimeoutExpired:server.kill()
 log.close()
