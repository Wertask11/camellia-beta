"""Real PlaceScreen. Synthetic publication states, no Firebase and no real store photos."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,re
out=Path('work/miyabi-feature-20261203/browser');out.mkdir(parents=True,exist_ok=True);origin='http://127.0.0.1:4191';results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [375,390,412,768,1280]:
  c=b.new_context(viewport={'width':width,'height':900});c.route('**/*',lambda r:r.continue_()if r.request.url.startswith(origin+'/')else r.abort());page=c.new_page();page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/featured-place-fixture');hero=page.locator('.place-featured');expect(hero).to_be_visible();expect(hero).to_contain_text('正式掲載');assert page.locator('img').count()==0
  assert hero.bounding_box()['y']<page.locator('.place-intents').bounding_box()['y'];assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');hero.screenshot(path=str(out/f'{width}-featured.png'))
  button=page.get_by_role('button',name='cafe studio みや美の詳しい情報を見る',exact=True);button.focus();page.keyboard.press('Enter');expect(page.locator('.place-detail--featured')).to_be_visible();page.locator('.place-detail--featured').screenshot(path=str(out/f'{width}-detail.png'));assert len(page.evaluate('window.placeFeaturedFixture.metrics'))==1
  page.get_by_role('button',name='Place一覧へ',exact=False).click();expect(hero).to_be_visible();hero.get_by_role('checkbox',name='候補を比べる').check();other=page.locator('article').filter(has=page.locator('.place-card'));other.first.get_by_role('checkbox').check();page.get_by_role('button',name='選んだ候補を比較する（2/3）',exact=True).click();dialog=page.get_by_role('dialog');expect(dialog).to_contain_text('みや美');expect(dialog).to_contain_text('ABURAYAMA');page.keyboard.press('Escape');expect(dialog).to_have_count(0)
  page.get_by_text('条件を調整する（エリア・料金・時間など）',exact=True).click();page.get_by_role('combobox',name=re.compile('^カテゴリ')).select_option('公園 / 自然');expect(hero).to_have_count(0);page.get_by_role('combobox',name=re.compile('^カテゴリ')).select_option('カフェ');expect(hero).to_be_visible()
  page.goto(origin+'/featured-place-fixture?scenario=later-page');expect(hero).to_be_visible();page.get_by_role('button',name='さらに場所を見る',exact=True).click();expect(hero).to_have_count(1);assert page.locator('.place-featured-open').count()==1
  for scenario in ['missing','failed','draft','suspended','introduction','advert','demo','saved','management']:
   page.goto(origin+'/featured-place-fixture?scenario='+scenario);expect(page.locator('.place-card').first).to_be_visible();expect(hero).to_have_count(0);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),scenario
  page.goto(origin+'/featured-place-fixture?scenario=photo');expect(hero).to_be_visible();photo=hero.locator('img');expect(photo).to_have_attribute('loading','lazy');expect(photo).to_have_attribute('referrerpolicy','no-referrer');page.wait_for_function("document.querySelector('.place-featured-photo')?.naturalWidth>0");assert photo.bounding_box()['width']<=min(width,460)-40;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
  # No real API or PostHog requests; catalog, auth, metrics and photo are isolated local fixtures.
  results.append({'width':width,'firstPlacement':True,'keyboardDetail':True,'comparison':True,'filters':True,'paginationDeduplication':True,'privateOrStoppedHidden':True,'adsNotFeatured':True,'demoSavedManagementPreserved':True,'lazyPhoto':True,'overflow':False,'errors':errors,'scope':'real components, synthetic local data; no real publication, permission evidence, store photo, login or production acceptance'});c.close()
 b.close()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print('PASS 5 widths: feature, detail, keyboard, comparison, filters, pagination, 9 non-feature scenarios and local lazy-image layout. No real publication.')
