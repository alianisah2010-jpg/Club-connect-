"""Exercise both the built website with a real loopback backend and the one-file demo."""
import os
import shutil
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:58987/'
server = subprocess.Popen(['node', 'scripts/serve.mjs'], env={**os.environ, 'PORT':'58987', 'DEMO_AI_ENABLED':'false'})

def exercise(browser, width, offline):
    page = browser.new_page(viewport={'width':width,'height':830}, reduced_motion='reduce')
    page.set_default_timeout(3500)
    failures, calls = [], []
    page.on('pageerror', lambda error: failures.append(str(error)))
    def inspect(request):
        if request.method=='POST':
            assert request.url==BASE+'.netlify/functions/demo'
            calls.append(request.post_data_json)
        if not request.url.startswith(BASE):
            failures.append('unexpected remote request')
    page.on('request',inspect)
    if offline:
        page.goto(BASE+'ClubConnect-Demo.html')
        page.context.set_offline(True)
    else:
        page.goto(BASE)
        expect(page.locator('#clubForm')).to_be_hidden()
        page.get_by_text('Try fictional demo',exact=True).click()
    def layout():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not page.locator('textarea,input,[contenteditable]').count()
    def click(label):
        page.get_by_role('button',name=label).first.click()
    for name,example in [('creative coder','drawing machine'),('nature observer','Redmond'),('storyteller','mock debate')]:
        layout()
        click(name)
        expect(page.locator('.answer')).to_have_count(5)
        layout()
        click('Discover interests')
        expect(page.locator('.choice[aria-pressed=true]').first).to_be_visible()
        layout()
        click('Find matches')
        expect(page.locator('#stage')).to_contain_text(example)
        layout()
        if name=='nature observer':
            assert not page.get_by_text('Sample projects · fictional').count()
            for city in ('Redmond','Bellevue','Seattle'):
                expect(page.locator('#stage')).to_contain_text(city)
            for link in page.locator('#stage a').all():
                assert link.get_attribute('href').startswith('https://')
                assert 'noopener' in link.get_attribute('rel')
            click('Edit interests')
            while page.locator('.choice[aria-pressed=true]').count():
                page.locator('.choice[aria-pressed=true]').first.click()
            expect(page.get_by_role('button',name='Find matches')).to_be_disabled()
            page.locator('select').select_option('robotics')
            click('Add interest')
            click('Find matches')
            expect(page.locator('#stage')).to_contain_text('drawing machine')
            layout()
        click('Try another story')
    assert not failures,failures
    if offline:
        assert not calls,calls
    else:
        assert len(calls)==7,calls
        assert calls[4]=={'action':'match','ids':['robotics']},calls
        page.route('**/.netlify/functions/demo', lambda route:route.fulfill(status=404))
        click('creative coder')
        click('Discover interests')
        expect(page.locator('#notice')).to_contain_text('HTTP 404')
        expect(page.locator('#notice')).to_be_in_viewport()
    page.close()
    print('Passed',width,'standalone' if offline else 'development server')

try:
    for _ in range(60):
        try:
            with urlopen(BASE,timeout=1) as response:
                if response.status==200: break
        except OSError: time.sleep(.1)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (360,1280):
            for offline in (False,True):
                exercise(browser,width,offline)
        browser.close()
finally:
    server.terminate()
    server.wait()
