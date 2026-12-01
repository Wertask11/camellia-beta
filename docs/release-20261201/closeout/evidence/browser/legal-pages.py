from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path.cwd();out=root/'work/release-closeout-20261201/browser'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root/'public')))
Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
results=[]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
  for width in [375,390,412,768,1280]:
   page=browser.new_page(viewport={'width':width,'height':850})
   page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin) else route.abort())
   for name in ['tokushoho','terms','privacy']:
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    response=page.goto(f'{origin}/{name}.html');page.wait_for_load_state('domcontentloaded')
    assert response.status==200
    assert page.locator('h1').count()==1
    dimensions=page.evaluate('({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})')
    assert dimensions['scroll']<=width,(name,width,dimensions)
    assert not errors,(name,errors)
    text=page.locator('body').inner_text()
    if name=='tokushoho':assert 'サーバーで確認' in text and '再度申し込まず' in text
    if name=='privacy':assert '完了を確認して画面へ表示' in text and 'その時点でFirestoreから削除' not in text
    if name=='terms':assert '永久に保有' in text and '2027年1月1日午前0時' in text
    page.screenshot(path=str(out/f'{width}-{name}.png'),full_page=True)
    results.append({'width':width,'page':name,'status':200,'overflow':False,'javascriptErrors':0,'scope':'local static legal pages; no authentication or payment'})
   page.close()
  browser.close()
finally:server.shutdown()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print(f'PASS {len(results)} local legal-page browser checks. Not Preview acceptance.')
