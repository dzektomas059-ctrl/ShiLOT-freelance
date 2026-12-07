from http.server import HTTPServer, SimpleHTTPRequestHandler
import os

class NoCacheHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Переводим URL-путь в локальный путь на диске
        local_path = self.translate_path(self.path)
        
        # Если путь не существует на диске и у него нет расширения файла (например, /messages или /tavern),
        # то отдаем index.html для клиентского роутинга SPA.
        if not os.path.exists(local_path):
            _, ext = os.path.splitext(local_path)
            if not ext:
                self.path = '/index.html'
                
        return super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        
        # Согласованная политика безопасности CSP с index.html и vercel.json
        self.send_header('Content-Security-Policy',
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://accounts.google.com https://mc.yandex.ru https://mc.yandex.com https://*.yandex.ru https://*.yandex.com https://*.supabase.co https://static.cloudflareinsights.com; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com; "
            "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://mc.yandex.ru https://mc.yandex.com https://*.yandex.ru https://*.yandex.com https://*.yandex.ru:* https://*.yandex.com:* https://fonts.googleapis.com https://fonts.gstatic.com https://static.cloudflareinsights.com; "
            "media-src 'self' https://*.supabase.co blob: data:; "
            "img-src 'self' data: blob: https://*.supabase.co https://*.githubusercontent.com https://api.qrserver.com https://quickchart.io https://mc.yandex.ru https://mc.yandex.com https://*.yandex.ru https://*.yandex.com; "
            "frame-src https://accounts.google.com; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self';"
        )
        SimpleHTTPRequestHandler.end_headers(self)

    def guess_type(self, path):
        base, ext = os.path.splitext(path)
        if ext == '.html':
            return 'text/html; charset=utf-8'
        return SimpleHTTPRequestHandler.guess_type(self, path)

if __name__ == '__main__':
    port = 8766
    server = HTTPServer(('0.0.0.0', port), NoCacheHandler)
    print(f'Server running on http://localhost:{port}')
    server.serve_forever()
