import http.server, threading, functools, asyncio, sys, os
from playwright.async_api import async_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s): (s.send_header('Cross-Origin-Opener-Policy', 'same-origin'), s.send_header('Cross-Origin-Embedder-Policy', 'require-corp')) if s.server.server_port == 8472 else 0; super().end_headers()
    def log_message(s, *a): pass
H.extensions_map = {**H.extensions_map, '.wasm': 'application/wasm', '.mjs': 'text/javascript', '.js': 'text/javascript'}
for p in (8471, 8472): threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', p), functools.partial(H, directory='web')).serve_forever, daemon=True).start()
JS = """({n,d,g})=>Promise.all(Array.from({length:n},()=>new Promise((ok,ko)=>{const w=new Worker('w.js'+(g?'?g=1':''));w.onmessage=e=>{w.terminate();ok(e.data)};w.onerror=e=>ok({erreur:e.message});w.postMessage(d);setTimeout(()=>ok({erreur:'trop long'}),90000)})))"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--enable-unsafe-webgpu'])
        for nom, port, n, d in [('1 cœur', 8471, 1, dict(fils=1, B=16, L=64)), ('3 assistants, 1 cœur chacun', 8471, 3, dict(fils=1, B=16, L=64)), ('un paragraphe de 64 mots, 1 cœur', 8471, 1, dict(fils=1, B=1, L=64)), ('4 fils (réglage serveur spécial)', 8472, 1, dict(fils=4, B=16, L=64)), ('carte graphique', 8471, 1, dict(fils=1, B=32, L=128, gpu=1))]:
            pg = await b.new_page(); await pg.goto(f'http://127.0.0.1:{port}/i.html'); r = await pg.evaluate(JS, dict(n=n, d={**d, 'sec': 8}, g=d.get('gpu'))); v = sum(x.get('vitesse', 0) for x in r)
            print(f"{nom:36} {v:7} mots/s ; livre de 100 000 mots (120 000 avec ponctuation) : {120000/v if v else 0:5.0f} s ; un appel {r[0].get('median')} ms ; démarrage {r[0].get('charge')} ms", r[0].get('erreur') or ''); await pg.close()
        await b.close()
asyncio.run(main())
