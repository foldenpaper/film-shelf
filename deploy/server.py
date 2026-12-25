"""胶片架静态网站：只监听本机，由 Tailscale Serve 提供 https。仅用标准库，兼容 Python 3.6。"""
import base64
import hashlib
import mimetypes
import re
import socketserver
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = (Path(__file__).resolve().parent / 'dist')
PORT = int(sys.argv[1])
TYPES = {'.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
         '.woff': 'font/woff', '.svg': 'image/svg+xml'}
INLINE = re.compile(rb'<script>(.*?)</script>', re.S)


def csp(html):
    """只允许自己的脚本和 Google 登录；index.html 里的内联脚本按哈希放行"""
    hashes = ' '.join("'sha256-%s'" % base64.b64encode(hashlib.sha256(s).digest()).decode() for s in INLINE.findall(html))
    return '; '.join([
        "default-src 'none'", "script-src 'self' https://accounts.google.com/gsi/client " + hashes,
        "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style", "font-src 'self' data:",
        "img-src 'self' data: https://*.googleusercontent.com https://drive.google.com",
        "connect-src 'self' https://www.googleapis.com https://accounts.google.com/gsi/",
        "frame-src https://accounts.google.com/gsi/", "manifest-src 'self'", "base-uri 'none'",
        "form-action 'self'", "frame-ancestors 'none'"])


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 20

    def reply(self, code, body, headers):
        self.send_response(code)
        for k, v in headers.items():
            self.send_header(k, v)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def do_GET(self):
        rel = unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        try:
            path = (ROOT / rel).resolve()
            path.relative_to(ROOT.resolve())
            if path.suffix in ('.br', '.gz') or not path.is_file():
                raise ValueError
        except (ValueError, OSError):
            return self.reply(404, b'Not found', {'Content-Type': 'text/plain', 'Cache-Control': 'no-store'})
        raw = path.read_bytes()
        kind = TYPES.get(path.suffix) or mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        if kind.startswith('text/'):
            kind += '; charset=utf-8'
        # assets/ 的文件名带内容哈希，可以永久缓存；其余每次确认
        headers = {'Content-Type': kind, 'Vary': 'Accept-Encoding', 'ETag': '"%s"' % hashlib.sha256(raw).hexdigest()[:20],
                   'Cache-Control': 'public, max-age=31536000, immutable' if rel.startswith('assets/') else 'no-cache'}
        if path.suffix == '.html':
            headers['Content-Security-Policy'] = csp(raw)
            headers['Cross-Origin-Opener-Policy'] = 'same-origin-allow-popups'
        if self.headers.get('If-None-Match') == headers['ETag']:
            self.send_response(304)
            for k in ('ETag', 'Cache-Control', 'Vary'):
                self.send_header(k, headers[k])
            self.end_headers()
            return None
        accept = self.headers.get('Accept-Encoding', '')
        for enc, ext in (('br', '.br'), ('gzip', '.gz')):
            packed = path.with_name(path.name + ext)
            if enc in accept and packed.is_file():
                raw = packed.read_bytes()
                headers['Content-Encoding'] = enc
                break
        return self.reply(200, raw, headers)

    do_HEAD = do_GET

    def log_message(self, *args):
        pass


class Server(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


Server(('127.0.0.1', PORT), Handler).serve_forever()
