"""Chromium EN/ZH regression against a disposable, migrated PostgreSQL database."""

import json
import os
from functools import partial
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
import socket
import ssl
import subprocess
from tempfile import TemporaryDirectory
import threading
import time
import traceback
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, ProxyHandler, build_opener
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CLIENT = build_opener(ProxyHandler({}))
UI_HOST = 'ui.career.test'
API_HOST = 'api.session.test'


class ThreadingHTTPSServer(ThreadingHTTPServer):
    request_queue_size = 64

    def __init__(self, server_address, request_handler, context):
        self.context = context
        super().__init__(server_address, request_handler)

    def process_request(self, request, client_address):
        secure_request = self.context.wrap_socket(request, server_side=True, do_handshake_on_connect=False)
        super().process_request(secure_request, client_address)


def api_request(base, path, body=None, token=None, method=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode() if body is not None else None
    try:
        with CLIENT.open(Request(base + '/api' + path, data=data, headers=headers, method=method), timeout=20) as response:
            return response.status, None if response.status == 204 else json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


def tls_server(handler, context):
    server = ThreadingHTTPSServer(('127.0.0.1', 0), handler, context)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


class Frontend(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(self.translate_path(self.path)).is_file():
            self.path = '/index.html'
        return super().do_GET()

    def log_message(self, *_args):
        pass


def api_proxy(port):
    class Proxy(BaseHTTPRequestHandler):
        def forward(self):
            data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
            connection = HTTPConnection('127.0.0.1', port, timeout=40)
            try:
                connection.request(self.command, self.path, body=data or None, headers={
                    key: value for key, value in self.headers.items() if key.lower() not in {'connection', 'host'}
                })
                upstream = connection.getresponse()
                self.send_response(upstream.status)
                for key, value in upstream.getheaders():
                    if key.lower() not in {'connection', 'date', 'server', 'transfer-encoding', 'content-length'}:
                        self.send_header(key, value)
                payload = upstream.read()
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            finally:
                connection.close()

        do_GET = do_POST = do_DELETE = do_PATCH = do_PUT = do_OPTIONS = forward

        def log_message(self, *_args):
            pass

    return Proxy


def login(context, ui, credentials):
    page = context.new_page()
    page.goto(ui + '/signin', wait_until='domcontentloaded')
    page.locator('input[name=email]').fill(credentials['email'])
    page.locator('input[name=password]').fill(credentials['password'])
    with page.expect_response(lambda res: res.request.method == 'POST' and res.url.endswith('/auth/login')) as logged_in:
        page.locator('button[type=submit]').click()
    assert logged_in.value.status == 200
    expect(page).to_have_url(ui + '/dashboard')
    return page, logged_in.value.json()['access_token']


def expect_readable(locator):
    expect(locator).to_be_visible()
    contrast = locator.evaluate(r'''element => {
        const luminance = color => {
            const channels = color.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255);
            const [r, g, b] = channels.map(value => value <= 0.04045
                ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const panel = element.closest('.career-discovery-card, .career-discovery-intro');
        const text = luminance(getComputedStyle(element).color);
        const surface = luminance(getComputedStyle(panel).backgroundColor);
        return (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
    }''')
    assert contrast >= 4.5, f'Career Match text contrast is {contrast:.2f}:1'


def verify_career_discovery(page, ui, backend, language):
    status, catalog = api_request(backend, '/careers?view=picker')
    assert status == 200
    careers = [next(item for item in catalog if item['slug'] == slug) for slug in ('backend-engineer', 'data-analyst')]
    titles = [item['title_zh'] if language == 'zh-CN' else item['title'] for item in careers]
    status, detail = api_request(backend, '/careers/' + str(careers[1]['id']))
    assert status == 200
    summary = detail['market_pulse']['translations'].get(language, {}).get('summary') or detail['summary']

    page.goto(ui + '/career-match/compare-careers', wait_until='domcontentloaded')
    heading = '比较职业' if language == 'zh-CN' else 'Compare Careers'
    expect_readable(page.get_by_role('heading', name=heading, exact=True))
    for title in titles:
        page.get_by_role('searchbox').fill(title)
        option = page.get_by_role('checkbox', name=title, exact=True)
        expect_readable(option.locator('..'))
        option.check()
    compare = '比较所选职业' if language == 'zh-CN' else 'Compare selected careers'
    page.get_by_role('button', name=compare, exact=True).click()
    for title in titles:
        expect_readable(page.get_by_role('columnheader', name=title, exact=True))
    expect_readable(page.get_by_role('cell', name=summary, exact=True))

    page.goto(ui + '/career-match/explore-careers/' + str(careers[1]['id']), wait_until='domcontentloaded')
    expect_readable(page.get_by_role('heading', name=titles[1], exact=True))
    expect_readable(page.get_by_text(summary, exact=True))


def scenario(browser, ui, api, backend, language):
    def text(en, zh):
        return zh if language == 'zh-CN' else en

    credentials = {'email': f'ci-{uuid4().hex}@example.test', 'password': 'Integration-test-' + uuid4().hex}
    status, seed = api_request(backend, '/auth/register', {**credentials, 'preferred_language': language})
    assert status == 201
    assert api_request(backend, '/auth/logout', {}, seed['access_token'])[0] == 204
    contexts = [browser.new_context(locale=language, viewport={'width': 1366, 'height': 900}, color_scheme='light',
                                    ignore_https_errors=True) for _ in range(2)]
    try:
        def restrict_network(route):
            if route.request.url.startswith((ui + '/', api + '/')):
                route.continue_()
            else:
                route.abort()

        for context in contexts:
            context.route('**/*', restrict_network)
        desktop, desktop_token = login(contexts[0], ui, credentials)
        mobile, mobile_token = login(contexts[1], ui, credentials)
        note_title = text('Cross-device note', '跨设备笔记')
        for context, page in zip(contexts, [desktop, mobile]):
            cookie = next(cookie for cookie in context.cookies() if cookie['name'] == '__Host-career-refresh')
            assert cookie['httpOnly'] and cookie['secure'] and cookie['sameSite'] == 'None'
            assert cookie['partitionKey'].endswith('career.test')
            with page.expect_response(lambda res: res.request.method == 'POST' and res.url.endswith('/auth/refresh')) as renewed:
                page.goto(ui + '/learning-hub?view=notes', wait_until='domcontentloaded')
            assert renewed.value.status == 200
            expect(page.get_by_text(text('No records yet.', '暂无记录。'), exact=True)).to_be_visible()
        desktop.get_by_label(text('Title', '标题'), exact=True).fill(note_title)
        desktop.get_by_label(text('Note content', '笔记内容'), exact=True).fill(text('One data project.', '一个数据项目。'))
        desktop.get_by_role('button', name=text('Create note', '创建笔记'), exact=True).click()
        expect(desktop.get_by_role('heading', name=note_title, exact=True)).to_be_visible()
        mobile.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(mobile.get_by_role('heading', name=note_title, exact=True)).to_be_visible()

        verify_career_discovery(desktop, ui, backend, language)

        desktop.goto(ui + '/support', wait_until='domcontentloaded')
        subject = text('Integration support', '集成测试支持')
        desktop.get_by_label(text('Subject', '主题'), exact=True).fill(subject)
        desktop.get_by_label(text('Message', '消息'), exact=True).fill(text('Please review.', '请查看。'))
        desktop.get_by_role('button', name=text('Submit ticket', '提交工单')).click()
        expect(desktop.get_by_role('heading', name=subject, exact=True)).to_be_visible()
        reply = text('An additional detail.', '补充一个细节。')
        desktop.get_by_label(text('Reply', '回复'), exact=True).fill(reply)
        desktop.get_by_role('button', name=text('Send reply', '发送回复')).click()
        expect(desktop.get_by_text(reply, exact=True)).to_be_visible()

        desktop.goto(ui + '/ai-assistant', wait_until='domcontentloaded')
        expect(desktop.get_by_role('heading', name=text('AI Career Assistant', 'AI 职业助手'), exact=True)).to_be_visible()
        cases = [(text('Suggest a project.', '推荐一个项目。'), 'openai-compatible')]
        if language == 'zh-CN':
            cases.append(('给出下一步。 [fallback]', 'groq'))
        for prompt, expected_provider in cases:
            desktop.get_by_role('textbox', name=text('Your message', '你的消息')).fill(prompt)
            with desktop.expect_response(lambda res: res.request.method == 'POST' and res.url.endswith('/messages')) as answered:
                desktop.get_by_role('button', name=text('Send message', '发送消息')).click()
            assert answered.value.status == 201
            turn = answered.value.json()['turn']
            assert turn['provider'] == expected_provider
            expect(desktop.get_by_text(turn['assistant_message'], exact=True)).to_be_visible()

        desktop.goto(ui + '/settings', wait_until='domcontentloaded')
        expect(desktop.get_by_role('heading', name=text('Device sessions', '设备会话'))).to_be_visible()
        desktop.get_by_role('button', name=text('Sign out device', '退出这台设备'), exact=True).click()
        expect(desktop.get_by_role('button', name=text('Sign out device', '退出这台设备'), exact=True)).to_have_count(0)
        assert api_request(backend, '/auth/me', token=mobile_token)[0] == 401
        desktop.get_by_role('button', name=text('Sign out here', '退出当前设备'), exact=True).click()
        expect(desktop).to_have_url(ui + '/signin')
        assert api_request(backend, '/auth/me', token=desktop_token)[0] == 401
        print(f'{language}: cross-site cookies, two devices, sync on focus, Career Match API and contrast, '
              f'support reply, mocked {turn["provider"]}, session revocation')
    finally:
        for context in contexts:
            context.close()
        status, cleanup = api_request(backend, '/auth/login', credentials)
        if status == 200:
            status, _ = api_request(backend, '/auth/account', {'current_password': credentials['password'], 'confirmation': 'DELETE'},
                                    cleanup['access_token'], method='DELETE')
            assert status == 204


def main():
    database = os.environ['DATABASE_URL']
    database_url = urlsplit(database)
    host = parse_qs(database_url.query).get('host', [database_url.hostname])[0]
    if not host or (host not in ('127.0.0.1', 'localhost', '::1') and not host.startswith('/')):
        raise ValueError('Browser integration requires a disposable local PostgreSQL database')
    with TemporaryDirectory() as tmp:
        directory = Path(tmp)
        cert, key = directory / 'cert.pem', directory / 'key.pem'
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
                        '-subj', f'/CN={UI_HOST}', '-addext', f'subjectAltName=DNS:{UI_HOST},DNS:{API_HOST}',
                        '-keyout', str(key), '-out', str(cert)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert, key)
        with socket.socket() as available:
            available.bind(('127.0.0.1', 0))
            port = available.getsockname()[1]
        assets = directory / 'dist'
        ui = tls_server(partial(Frontend, directory=str(assets)), tls)
        gateway = tls_server(api_proxy(port), tls)
        ui_origin = f'https://{UI_HOST}:{ui.server_port}'
        api_origin = f'https://{API_HOST}:{gateway.server_port}'
        backend = f'http://127.0.0.1:{port}'
        env = {'PATH': os.environ['PATH'], 'DOTENV_CONFIG_PATH': os.devnull}
        subprocess.run(['npm', '--prefix', 'frontend', 'run', 'build', '--', '--outDir', str(assets), '--emptyOutDir'], cwd=ROOT,
                       env={**env, 'VITE_API_BASE_URL': api_origin}, check=True, stdout=subprocess.DEVNULL)
        config = {**env, 'NODE_ENV': 'production', 'HOST': '127.0.0.1', 'PORT': str(port), 'DATABASE_URL': database,
                  'AUTH_TOKEN_SECRET': 'browser-integration-synthetic-signing-secret', 'CORS_ALLOWED_ORIGINS': ui_origin,
                  'AI_PRIMARY_PROVIDER': 'openai-compatible', 'AI_SECONDARY_PROVIDER': 'groq',
                  'GROQ_API_KEY': 'synthetic-groq', 'AI_OPENAI_COMPATIBLE_API_KEY': 'synthetic-relay',
                  'AI_OPENAI_COMPATIBLE_BASE_URL': 'https://relay.example.test/v1', 'AI_OPENAI_COMPATIBLE_MODEL': 'deepseek-v4.1-flash',
                  'AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION': '100000',
                  'AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION': '200000',
                  'AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS': '100000', 'AI_MIN_REQUEST_INTERVAL_MS': '0'}
        with (directory / 'backend.log').open('w+') as logs:
            node = subprocess.Popen(['node', '--import', './scripts/integration/mock-ai.mjs', 'backend/src/server.js'],
                                    cwd=ROOT, env=config, stdout=logs, stderr=subprocess.STDOUT)
            try:
                for _ in range(40):
                    try:
                        assert api_request(backend, '/ready') == (200, {'status': 'ready'})
                        break
                    except URLError:
                        if node.poll() is not None:
                            raise RuntimeError('Production backend failed to start')
                        time.sleep(0.25)
                else:
                    raise RuntimeError('Production backend did not become ready')
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=[
                        '--no-proxy-server', f'--host-resolver-rules=MAP {UI_HOST} 127.0.0.1, MAP {API_HOST} 127.0.0.1'])
                    for language in ('en', 'zh-CN'):
                        try:
                            scenario(browser, ui_origin, api_origin, backend, language)
                        except Exception as failure:
                            failure.add_note(f'Browser scenario: {language}')
                            raise
                    browser.close()
            except Exception:
                logs.seek(0)
                print(logs.read())
                raise
            finally:
                node.terminate()
                node.wait(timeout=10)
                for server in (ui, gateway):
                    server.shutdown()
                    server.server_close()


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        if os.environ.get('GITHUB_ACTIONS') == 'true':
            source = traceback.extract_tb(error.__traceback__)[-1]
            detail = ''.join(traceback.format_exception_only(type(error), error)).strip()
            diagnostic = f'{source.name} line {source.lineno}: {detail}'
            escaped = diagnostic.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
            print(f'::error title=Browser integration::{escaped}', flush=True)
        raise
