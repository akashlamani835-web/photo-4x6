"""Runs the tests in headless Chrome. Needs Python with Pillow and numpy: python test/run.py"""
import functools, http.server, json, os, pathlib, subprocess, sys, tempfile, threading
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
gen = root / 'test' / 'gen'; gen.mkdir(exist_ok=True)
def halves(w, h, vertical):
    a = np.zeros((h, w, 3), 'uint8')
    if vertical: a[:h//2, :, 0] = 255; a[h//2:, :, 2] = 255
    else: a[:, :w//2, 0] = 255; a[:, w//2:, 2] = 255
    return Image.fromarray(a)
halves(4032, 3024, False).save(gen/'landscape.jpg')
halves(3024, 4032, True).save(gen/'portrait.jpg')
halves(500, 4000, True).save(gen/'tall.png')
Image.new('RGBA', (900, 900), (0, 0, 0, 0)).save(gen/'transparent.png')
Image.new('RGB', (3, 2), 'red').save(gen/'tiny.png')
Image.fromarray(np.random.default_rng(1).integers(0, 256, (4500, 6000, 3), 'uint8')).save(gen/'noise.jpg', quality=90)
ex = Image.Exif(); ex[0x112] = 6            # upright photo stored on its side, as phones do
halves(3024, 4032, True).rotate(90, expand=True).save(gen/'sideways.jpg', exif=ex)

done, got = threading.Event(), []
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        got.append(json.loads(self.rfile.read(int(self.headers['Content-Length'])))); self.send_response(204); self.end_headers(); done.set()
H.extensions_map['.js'] = 'text/javascript'
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
    p = subprocess.Popen([chrome, '--headless=new', '--disable-gpu', '--no-first-run', f'--user-data-dir={prof}', f'http://127.0.0.1:{srv.server_port}/test/test.html'], stderr=subprocess.DEVNULL)
    ok = done.wait(80); p.terminate(); p.wait()
if not ok: sys.exit('The tests did not finish in 80 seconds.')
for r in got[0]: print('PASS' if r['ok'] else 'FAIL', r['name'], '|', r['info'])
sys.exit(any(not r['ok'] for r in got[0]))
