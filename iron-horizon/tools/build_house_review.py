#!/usr/bin/env python3
"""รวมหน้าตรวจ "บ้านพังตรงจุด" เป็นไฟล์เดียว: review/HouseDamageReview.html
ใช้ assets/sprites/housekit.json (สร้างจาก tools/sprites/genHouseKit.js) + src/house_damage.js + src/house_render.js
"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf8').read()
html = rd('review/house_damage_review.src.html')
html = html.replace('/*KIT*/', rd('assets/sprites/housekit.json').strip())
html = html.replace('/*DMG*/', rd('src/house_damage.js'))
html = html.replace('/*RENDER*/', rd('src/house_render.js'))
out = os.path.join(ROOT, 'review/HouseDamageReview.html')
open(out, 'w', encoding='utf8').write(html)
print(out, len(html) // 1024, 'KB')
