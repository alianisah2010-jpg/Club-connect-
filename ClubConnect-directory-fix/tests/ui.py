"""Offline browser tests. No forms, emails or provider requests leave the machine."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright, expect


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 860})
    page.set_default_timeout(3500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    actions = []

    def intercept(route):
        if not route.request.url.startswith(base):
            return route.abort()
        if not route.request.url.endswith('/discover'):
            return route.continue_()
        body = route.request.post_data_json
        action = body['action']
        actions.append(action)
        if action == 'status':
            return route.fulfill(json={'enabled': True})
        if action == 'send':
            return route.fulfill(json={'sent': True})
        if action == 'verify':
            return route.fulfill(json={'token': 'fictional-session'})
        assert route.request.headers['authorization'] == 'Bearer fictional-session'
        if action == 'profile':
            assert len(body['answers']) == 5
            if actions.count(action) == 1:
                return route.fulfill(status=429, json={'error': 'Please wait.'})
            return route.fulfill(json={
                'summary': 'Try <b>drawing</b>', 'explicitInterests': ['Art', 'Math'],
                'inferredInterests': ['Design'],
                'connections': [{'title': 'Shapes', 'explanation': 'Sketch patterns.'}]})
        assert body == {'action': 'match', 'interests': ['Painting', 'Robotics', 'Design']}
        return route.fulfill(json={
            'weak': True, 'matches': [], 'external': [{
                'name': 'Fictional fixture', 'reason': 'Drawing', 'location': 'Seattle',
                'eligibility': 'Teens', 'url': 'https://example.invalid/fixture'}]})

    page.route('**/*', intercept)
    page.goto(base)
    expect(page.locator('#clubQuiz')).to_be_hidden()
    page.fill('#schoolEmail', 'fictional@overlake.org')
    page.click('#sendCode')
    page.fill('#schoolCode', '123456')
    page.click('#verifyCode')
    page.click('#quizNext')
    expect(page.locator('#quizMessage')).to_contain_text('enter an answer')
    for text in ['Art', 'Math', 'Sketching', 'Design', 'Groups']:
        page.fill('#quizAnswer', text)
        page.click('#quizNext')
    expect(page.locator('#quizMessage')).to_have_text('Please wait.')
    page.click('#quizNext')
    expect(page.locator('#profileSummary')).to_have_text('Try <b>drawing</b>')
    assert not page.locator('#profileSummary b').count()
    expect(page.locator('#inferredInterests input[type=checkbox]')).not_to_be_checked()
    page.get_by_label('Remove Math').click()
    page.get_by_label('Edit Art').fill('Painting')
    page.get_by_label('Select Design').check()
    page.fill('#interestCorrection', 'Robotics')
    page.click('#addInterest')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#confirmInterests')
    expect(page.locator('#quizMatches')).to_contain_text('No matching Overlake')
    expect(page.locator('#opportunityCards')).to_contain_text('External opportunity')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#editProfile')
    page.click('#signOut')
    expect(page.locator('#profileSummary')).to_be_empty()
    expect(page.locator('#clubQuiz')).to_be_hidden()
    assert not errors, errors
    page.close()
    print('Browser flow passed at', width)


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as runner:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = runner.chromium.launch(executable_path=which('chromium'))
    for width in [360, 1280]:
        exercise(browser, f'http://127.0.0.1:{server.server_port}/', width)
    browser.close()
    server.shutdown()
