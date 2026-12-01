"""Actual PlusOffer/client with synthetic Auth/HTTP. Not real payment or OS/browser acceptance."""
import os,json,time,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
out=Path(os.environ.get('CAMELLIA_PLUS_CONTRACT_OUTPUT','work/final-20261130/plus-contract-browser'));out.mkdir(parents=True,exist_ok=True)
origin='http://127.0.0.1:4324'
with socket.socket()as probe:assert probe.connect_ex(('127.0.0.1',4324))!=0,'Do not replace another listener'
log=(out/'server.log').open('w');server=subprocess.Popen(['node','tests/plus-contract-layout.mjs'],stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(100):
  if server.poll()is not None:raise RuntimeError('Fixture stopped')
  try:
   with urllib.request.urlopen(origin+'/plus-contract-fixture',timeout=2)as r:
    if r.status==200:break
  except Exception:pass
  time.sleep(.2)
 else:raise RuntimeError('Fixture startup timeout')
 results=[]
 with sync_playwright()as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
  for width in [320,360,375,390,412,430,768,1280]:
   context=browser.new_context(viewport={'width':width,'height':900},reduced_motion='reduce');context.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort());page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(origin+'/plus-contract-fixture');dialog=page.get_by_role('dialog');expect(dialog).to_be_visible();expect(dialog.get_by_role('note')).to_contain_text('テスト決済');expect(dialog).to_contain_text('1日32回まで');page.get_by_role('button',name='Plusにする · 月500円').click();expect(page.locator('.plus-confirm')).to_contain_text('1日32回');expect(page.locator('.plus-confirm')).to_contain_text('直近最大2件');expect(page.locator('.plus-confirm')).to_contain_text('各12文字');assert page.evaluate('window.contractFixture.calls.length')==0,'view/confirm screen does not create payment'
   page.evaluate('window.updateContractFixture()');expect(page.locator('.plus-confirm')).to_contain_text('1日32回');assert '1日99回'not in page.locator('.plus-confirm').inner_text(),'currently confirmed quote must not silently change'
   dialog.evaluate('(el)=>{el.scrollTop=0}');page.screenshot(path=str(out/f'{width}-confirmation.png'),full_page=True);page.get_by_role('button',name='同意して支払い画面へ進む').click();expect(page.get_by_role('alert')).to_contain_text('申し込み内容が更新されています');expect(page.get_by_role('alert')).to_be_focused();expect(page.get_by_role('alert')).to_be_visible();calls=page.evaluate('window.contractFixture.calls');assert len(calls)==1;assert calls[0]['confirmation']=={'agreed':True,'termsVersion':'2026-12-01','offerDigest':'a'*64};assert calls[0]['analyticsConsent']is False
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth');assert not errors,errors;page.screenshot(path=str(out/f'{width}.png'),full_page=True)
   page.keyboard.press('Escape');expect(dialog).to_have_count(0);page.get_by_role('button',name='案内を開く').click();expect(dialog).to_contain_text('1日99回');assert page.evaluate('window.contractFixture.calls.length')==1
   results.append({'width':width,'explicitConsent':'PASS','frozenConfirmation':'PASS','staleQuoteRecovery':'PASS','noPaymentOnViewOrEscape':'PASS','overflow':False,'pageErrors':errors});context.close()
  browser.close()
 (out/'results.json').write_text(json.dumps({'scope':'local Chromium + actual component/client, synthetic Auth/Stripe response; not real Stripe test-mode or OS acceptance','results':results},ensure_ascii=False,indent=2)+'\n');print(json.dumps(results,ensure_ascii=False))
finally:
 server.terminate()
 try:server.wait(timeout=8)
 except subprocess.TimeoutExpired:server.kill()
 log.close()
