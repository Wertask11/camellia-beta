"""Actual file -> actual API -> local Firestore bytes -> actual image response. Authentication is synthetic."""
import base64,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
origin='http://127.0.0.1:4196';out=Path('work/photos/live-browser');out.mkdir(parents=True,exist_ok=True)
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5RkAAAAASUVORK5CYII=')
files=[{'name':f'synthetic-{i}.png','mimeType':'image/png','buffer':png}for i in range(5)];results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [375,390,412,768,1280]:
  ctx=browser.new_context(viewport={'width':width,'height':900});page=ctx.new_page();errors=[];image_status=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:image_status.append(r.status)if'/api/camellia/place?photo='in r.url else None)
  ctx.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort())
  assert ctx.request.post(origin+'/__photo_fixture_reset').status==200
  page.goto(origin+'/photo-live-fixture');page.get_by_role('button',name='みや美の下書きを用意する',exact=True).click();form=page.get_by_role('form',name='掲載情報の下書き',exact=True);expect(form).to_be_visible()
  form.get_by_label('写真を選ぶ',exact=True).set_input_files(files);expect(form.locator('.place-photo-grid img')).to_have_count(5)
  assert [x.get('operation')for x in page.evaluate('window.photoLiveCalls')if x.get('operation')]==['prepareMiyabiDraft']
  main=form.get_by_role('button',name='写真5をメインにする',exact=True);main.focus();main.press('Enter')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  form.get_by_role('button',name='下書きを保存する',exact=True).click();expect(form).to_have_count(0,timeout=30000)
  images=page.locator('.place-detail img');expect(images).to_have_count(5)
  for img in images.all():
   img.scroll_into_view_if_needed();expect(img).to_be_visible();page.wait_for_function('(image)=>image.complete&&image.naturalWidth===1',arg=img.element_handle())
  assert image_status==[200]*5,image_status
  page.reload();page.get_by_role('button',name='cafe studio みや美',exact=False).click();expect(page.locator('.place-detail img')).to_have_count(5)
  image=page.locator('.place-detail img').first;image.scroll_into_view_if_needed();page.wait_for_function('(image)=>image.complete&&image.naturalWidth===1',arg=image.element_handle())
  page.get_by_role('button',name='掲載内容を編集する',exact=True).click();expect(page.get_by_role('form',name='掲載情報の下書き').locator('.place-photo-grid img')).to_have_count(5)
  page.screenshot(path=str(out/f'{width}-saved.png'),full_page=False);assert not errors,errors
  results.append({'width':width,'selectFiveSaveLoadReload':'PASS','realLocalImageResponses':200,'identity':'synthetic','storage':'real local Firestore emulator','originalBytes':'unchanged synthetic PNG','overflow':False});ctx.close()
 browser.close()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print('PASS 5 widths: actual UI/file/API/Firestore/image delivery and reload, no external Storage. Identity remains synthetic; no real cloud writes.')
