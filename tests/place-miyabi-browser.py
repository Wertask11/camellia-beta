"""Actual PlaceScreen / PlaceEditor, local Auth/API fixture. No real Miyabi page published."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json
out=Path('work/miyabi-20261201/browser');out.mkdir(parents=True,exist_ok=True);origin='http://127.0.0.1:4189';results=[]
with sync_playwright()as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [375,390,412,768,1280]:
  context=b.new_context(viewport={'width':width,'height':900});page=context.new_page();errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url)if'/api/camellia/'in r.url else None)
  context.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort())
  page.goto(origin+'/miyabi-draft-fixture');page.get_by_role('button',name='cafe studio みや美',exact=False).click()
  expect(page.get_by_text('運営プレビュー・掲載状態：draft',exact=True)).to_be_visible();assert page.locator('img').count()==0
  expect(page.get_by_role('link',name='公式サイト ↗',exact=True)).to_have_attribute('href','https://cafestudio-miyabi.amebaownd.com/')
  expect(page.get_by_role('link',name='電話で問い合わせる ↗',exact=True)).to_have_attribute('href','tel:08090755485')
  expect(page.get_by_role('link',name='公式メニュー ↗',exact=True)).to_have_attribute('href','https://cafestudio-miyabi.amebaownd.com/pages/8951941/menu')
  assert page.get_by_role('link',name='予約サイト ↗',exact=True).count()==0
  page.screenshot(path=str(out/f'{width}-private-draft.png'),full_page=False)
  page.get_by_role('button',name='掲載内容を編集する',exact=True).click();form=page.get_by_role('form',name='掲載情報の下書き',exact=True)
  expect(form.get_by_role('textbox',name='店舗・施設名',exact=True)).to_have_value('cafe studio みや美');expect(form.get_by_role('textbox',name='料金の案内',exact=True)).to_have_value('予算の目安：1,000〜2,000円')
  form.get_by_text('写真URLを使う場合（任意）',exact=True).click()
  expect(form.get_by_role('textbox',name='利用許可を確認する写真のURL（1行に1件・最大5件）',exact=True)).to_have_value('')
  expect(form.get_by_role('radio',name='掲載（店舗の了承・写真の権利を公開前に確認する）',exact=True)).to_be_checked()
  expect(form.get_by_role('checkbox',name='静かに過ごす',exact=True)).to_be_checked();expect(form.get_by_role('checkbox',name='ゆっくり過ごす',exact=True)).to_be_checked()
  form.get_by_role('button',name='下書きを保存する',exact=True).click();expect(page.get_by_role('form',name='掲載情報の下書き')).to_have_count(0)
  state=page.evaluate('window.miyabiFixture');operations=[x.get('operation')for x in state['calls']if x.get('operation')]
  assert operations==['save'];assert state['events']==[];assert requests==[];assert errors==[],errors;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if width==375:
   page.goto(origin+'/miyabi-draft-fixture');page.get_by_role('button',name='みや美の下書きを用意する',exact=True).click();prepared=page.get_by_role('form',name='掲載情報の下書き',exact=True);expect(prepared).to_be_visible();expect(prepared.get_by_role('textbox',name='料金の案内',exact=True)).to_have_value('予算の目安：1,000〜2,000円');expect(prepared.get_by_role('textbox',name='Instagram URL（任意）',exact=True)).to_have_value('https://www.instagram.com/cafe_studio_miyabi/');assert [x.get('operation') for x in page.evaluate('window.miyabiFixture.calls') if x.get('operation')]==['prepareMiyabiDraft']
   page.goto(origin+'/miyabi-draft-fixture?merchant=1');expect(page.get_by_role('button',name='掲載候補を追加する',exact=True)).to_be_visible();expect(page.get_by_role('button',name='みや美の下書きを用意する',exact=True)).to_have_count(0)
  results.append({'width':width,'privateDraftAndEditor':'PASS','photos':0,'operations':operations,'realApiRequests':0,'analyticsEvents':0,'overflow':False,'scope':'local actual components with synthetic operator/API; not real auth, DB registration or public listing'});context.close()
 b.close()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print('PASS 5 widths: real PlaceScreen/Editor private draft, confirmed budget/Instagram, unavailable photo files, permission-gated operator preparation and local save, zero real API and analytics calls. Not Production acceptance.')
