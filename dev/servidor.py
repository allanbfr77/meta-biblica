"""Servidor local para pré-visualização, sem cache (python dev/servidor.py)."""
import http.server
import functools
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class SemCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(SemCache, directory=RAIZ)).serve_forever()
