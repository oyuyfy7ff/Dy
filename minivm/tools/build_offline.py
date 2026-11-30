#!/usr/bin/env python3
"""รวม MiniVM ทั้งหมดเป็นไฟล์เดียว dist/MiniVM.html (เปิดแบบออฟไลน์ได้ รวมมือถือ)"""
import base64, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)
rd = lambda p: open(P(p), encoding='utf-8').read()
b64 = lambda p: base64.b64encode(open(P(p), 'rb').read()).decode()

html = rd('src/index.html')

# CSS: ฝังฟอนต์เป็น data URL
css = rd('src/style.css')
css = re.sub(r"url\(\.\./vendor/([\w.-]+\.woff2)\)",
             lambda m: 'url(data:font/woff2;base64,%s)' % b64('vendor/' + m.group(1)), css)
html = html.replace('<link rel="stylesheet" href="../vendor/xterm/xterm.css">',
                    '<style>\n%s\n</style>' % rd('vendor/xterm/xterm.css'))
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n%s\n</style>' % css)

def js(p):
    s = rd(p)
    assert '</script' not in s.lower(), p
    return '<script>\n%s\n</script>' % s

vendor = '\n'.join(js(p) for p in ['vendor/xterm/xterm.js', 'vendor/xterm/addon-fit.js', 'vendor/v86/libv86.js'])
html = re.sub(r'<!--VENDOR-->.*?<!--/VENDOR-->', lambda m: vendor, html, flags=re.S)

assets = {
    'v86.wasm': 'vendor/v86/v86.wasm', 'seabios.bin': 'vendor/v86/seabios.bin',
    'vgabios.bin': 'vendor/v86/vgabios.bin', 'bzImage': 'images/bzImage', 'initrd.gz': 'images/initrd.gz',
}
emb = '<script>window.MINIVM_EMBED={\n%s\n};</script>' % ',\n'.join(
    '"%s":"%s"' % (k, b64(v)) for k, v in assets.items())
credit = ('<!-- MiniVM. ใช้ v86 (BSD-2-Clause, (c) The v86 contributors), xterm.js (MIT), '
          'SeaBIOS/VGABIOS (LGPLv3), Linux (GPLv2), BusyBox (GPLv2), ฟอนต์ Kanit (SIL OFL 1.1). '
          'ดูไฟล์ LICENSE ใน minivm/vendor และ minivm/README.md -->\n')
html = html.replace('<script src="app.js"></script>', emb + '\n' + js('src/app.js'))
html = html.replace('<!doctype html>', '<!doctype html>\n' + credit, 1)

os.makedirs(P('dist'), exist_ok=True)
out = P('dist', 'MiniVM.html')
open(out, 'w', encoding='utf-8').write(html)
print('เขียน', out, '%.1f MB' % (os.path.getsize(out) / 1048576))
