import http.server, functools

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

if __name__ == '__main__':
    http.server.ThreadingHTTPServer(
        ('127.0.0.1', 8680),
        functools.partial(NoCacheHandler, directory=r'D:\《逃离现代职业技术学校》\game_source')
    ).serve_forever()
