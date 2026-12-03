"""Actual operator components, browser File input; local Auth/API fixture only, not real photos or Storage."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,base64
out=Path('work/photos/browser');out.mkdir(parents=True,exist_ok=True)
origin='http://127.0.0.1:4189'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5RkAAAAASUVORK5CYII=')
files=[{'name':f'synthetic-{i}.png','mimeType':'image/png','buffer':png}for i in range(5)]
results=[]
with sync_playwright()as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [375,390,412,768,1280]:
  ctx=browser.new_context(viewport={'width':width,'height':900});page=ctx.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url.startswith('https://photos.example.test/'):r.fulfill(status=200,content_type='image/png',body=png)
   elif r.request.url.startswith(origin+'/'):r.continue_()
   else:r.abort()
  ctx.route('**/*',route)
  def open_editor(suffix=''):
   page.goto(origin+'/miyabi-draft-fixture'+suffix);page.get_by_role('button',name='みや美の下書きを用意する',exact=True).click()
   form=page.get_by_role('form',name='掲載情報の下書き',exact=True);expect(form).to_be_visible();return form
  form=open_editor();picker=form.get_by_label('写真を選ぶ',exact=True)
  picker.set_input_files({'name':'bad.svg','mimeType':'image/svg+xml','buffer':b'<svg></svg>'});expect(form.get_by_role('alert')).to_contain_text('JPEG')
  picker.set_input_files({'name':'large.png','mimeType':'image/png','buffer':b'X'*(3*1024*1024+1)});expect(form.get_by_role('alert')).to_contain_text('3MB')
  picker.set_input_files(files);expect(form.locator('.place-photo-grid img')).to_have_count(5)
  assert all(url.startswith('blob:')for url in form.locator('.place-photo-grid img').evaluate_all('(imgs)=>imgs.map(i=>i.src)'))
  assert [x['operation']for x in page.evaluate('window.miyabiFixture.calls')if x.get('operation')]==['prepareMiyabiDraft'],'selection must not upload'
  picker.set_input_files(files[:1]);expect(form.get_by_role('alert')).to_contain_text('5枚')
  last=form.locator('.place-photo-grid img').nth(4).get_attribute('src');main=form.get_by_role('button',name='写真5をメインにする',exact=True);main.focus();main.press('Enter');assert form.locator('.place-photo-grid img').first.get_attribute('src')==last
  expect(form.get_by_text('メイン写真',exact=True)).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.screenshot(path=str(out/f'{width}-selection.png'),full_page=False)
  form.get_by_role('button',name='下書きを保存する',exact=True).click();expect(page.get_by_role('form',name='掲載情報の下書き')).to_have_count(0)
  calls=[x for x in page.evaluate('window.miyabiFixture.calls')if x.get('operation')];assert [x['operation']for x in calls]==['prepareMiyabiDraft']+['uploadPhoto']*5+['save'];assert len(set(x['photoId']for x in calls if x['operation']=='uploadPhoto'))==5
  expect(page.locator('.place-detail img')).to_have_count(5)
  # Cancel does not transmit images; later retry starts from stored state only.
  form=open_editor();form.get_by_label('写真を選ぶ',exact=True).set_input_files(files[:1]);form.get_by_role('button',name='編集を閉じる',exact=True).click();assert [x['operation']for x in page.evaluate('window.miyabiFixture.calls')if x.get('operation')]==['prepareMiyabiDraft']
  # A real-looking failure must never turn into successful save or erase local choices.
  form=open_editor('?storage-failure=1');form.get_by_label('写真を選ぶ',exact=True).set_input_files(files[:1]);form.get_by_role('button',name='下書きを保存する',exact=True).click();expect(form.get_by_role('alert')).to_contain_text('写真を保存できませんでした');expect(form.locator('.place-photo-grid img')).to_have_count(1);expect(form.get_by_role('button',name='下書きを保存する',exact=True)).to_be_enabled();assert 'save'not in [x.get('operation')for x in page.evaluate('window.miyabiFixture.calls')]
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
  results.append({'width':width,'selectPreviewReorderSave':'PASS','cancelWithoutUpload':'PASS','storageFailurePreservesSelection':'PASS','overflow':False,'actualCloudUpload':False});ctx.close()
 browser.close()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print('PASS 5 widths: real file picker, original local preview, keyboard main-photo reorder, type/size/count checks, save/cancel, storage failure recovery. Synthetic API only.')
