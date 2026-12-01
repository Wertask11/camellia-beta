"""Actual PlaceScreen/client; synthetic public catalog and no real auth/location/store."""
import os,json,time,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
origin='http://127.0.0.1:4325';out=Path(os.environ.get('CAMELLIA_PLACE_FILTER_OUTPUT','work/final-20261130/place-catalog-browser'));out.mkdir(parents=True,exist_ok=True)
with socket.socket()as probe:assert probe.connect_ex(('127.0.0.1',4325))!=0,'Do not replace another listener'
log=(out/'server.log').open('w');server=subprocess.Popen(['node','tests/place-catalog-layout.mjs'],stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(100):
  if server.poll()is not None:raise RuntimeError('Fixture stopped')
  try:
   with urllib.request.urlopen(origin+'/place-catalog-fixture',timeout=2)as r:
    if r.status==200:break
  except Exception:pass
  time.sleep(.2)
 else:raise RuntimeError('Fixture startup timeout')
 results=[]
 with sync_playwright()as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
  for width in [320,360,375,390,412,430,768,1280]:
   c=browser.new_context(viewport={'width':width,'height':900},reduced_motion='reduce');c.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort());page=c.new_page();page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(origin+'/place-catalog-fixture');expect(page.locator('.place-card')).to_have_count(20);page.get_by_text('条件を調整する（エリア・料金・時間など）',exact=True).click();page.evaluate('window.catalogFixture.slowCafe=true');page.get_by_label('Placeのカテゴリ',exact=True).select_option('カフェ');page.wait_for_function("window.catalogFixture.calls.some(s=>new URL(s,location.origin).searchParams.get('filter')?.includes('カフェ'))");page.get_by_label('Placeのカテゴリ',exact=True).select_option('本屋');expect(page.locator('.place-card')).to_have_count(0);expect(page.get_by_text('まだ条件に合う場所が見つかっていません。',exact=False)).to_be_visible();page.get_by_role('button',name='さらに場所を見る',exact=True).click();expect(page.locator('.place-card')).to_have_count(20);page.wait_for_timeout(1300);expect(page.locator('.place-card')).to_have_count(20);assert 'カフェ候補'not in page.locator('.place-screen').inner_text(),'stale response overwrote current filter';page.get_by_role('button',name='さらに場所を見る',exact=True).click();expect(page.locator('.place-card')).to_have_count(34);expect(page.get_by_role('button',name='さらに場所を見る',exact=True)).to_have_count(0)
   page.get_by_label('Placeのエリア',exact=True).fill('遅いページのエリア');page.get_by_label('Placeのサービス',exact=True).fill('遅いページのサービス');expect(page.locator('.place-card')).to_have_count(0);page.get_by_role('button',name='さらに場所を見る',exact=True).click();expect(page.locator('.place-card')).to_have_count(20)
   page.evaluate('window.catalogFixture.failNext=true');page.get_by_label('Placeのサービス',exact=True).fill('通信エラーテスト');expect(page.get_by_role('alert')).to_be_visible();expect(page.get_by_text('場所の確認がまだ完了していません。',exact=False)).to_be_visible();page.get_by_role('button',name='もう一度読み込む',exact=True).click();expect(page.get_by_role('alert')).to_have_count(0)
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth');assert not errors,errors;page.screenshot(path=str(out/f'{width}.png'),full_page=True);results.append({'width':width,'crossPageFilter':'PASS','emptyPageContinuation':'PASS','all34WithoutDuplicates':'PASS','staleResponseIgnored':'PASS','unseenAreaServiceInput':'PASS','networkFailureNotReportedAsZero':'PASS','overflow':False,'pageErrors':errors});c.close()
  browser.close()
 (out/'results.json').write_text(json.dumps({'scope':'local Chromium actual screen/client, synthetic public catalog/auth; not real stores, visits, devices or production','results':results},ensure_ascii=False,indent=2)+'\n');print(json.dumps(results,ensure_ascii=False))
finally:
 server.terminate()
 try:server.wait(timeout=8)
 except subprocess.TimeoutExpired:server.kill()
 log.close()
