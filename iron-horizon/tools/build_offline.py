#!/usr/bin/env python3
"""รวมเกมทั้งหมดเป็นไฟล์ HTML ไฟล์เดียว (dist/IronHorizon.html) เปิดได้โดยไม่ต้องใช้อินเทอร์เน็ต
วิธีใช้: python3 tools/build_offline.py
"""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

def inline_css(m):
    css = open(os.path.join(ROOT, m.group(1)), encoding='utf-8').read()
    return '<style>\n' + css + '\n</style>'

def inline_js(m):
    js = open(os.path.join(ROOT, m.group(1)), encoding='utf-8').read()
    return '<script>\n' + js.replace('</script', '<\\/script') + '\n</script>'

html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, html)
html = re.sub(r'<script src="([^"]+)"></script>', inline_js, html)
assert 'src="' not in html and 'href="' not in html, 'ยังมีไฟล์ภายนอกเหลืออยู่'

os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
out = os.path.join(ROOT, 'dist', 'IronHorizon.html')
open(out, 'w', encoding='utf-8').write(html)
print('สร้างแล้ว:', out, f'({len(html.encode()) // 1024} KB)')
