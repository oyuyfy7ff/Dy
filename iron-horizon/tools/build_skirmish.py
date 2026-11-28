#!/usr/bin/env python3
"""รวมต้นแบบเกมเป็นไฟล์เดียว: proto/Skirmish.html (เปิดออฟไลน์ได้)
ต้นฉบับโค้ด: proto/skirmish.src.html
ภาพ: ทหาร/รถถัง/ต้นไม้/หลุมระเบิด จาก review/ClassicArtReview.html (ชุดที่ผู้ใช้ตรวจผ่านแล้ว),
     กระสอบทราย/กำแพง/กองเศษ จาก assets/sprites/game.json, บ้านแยกชิ้น จาก assets/sprites/housekit.json
"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf8').read()
rev = rd('review/ClassicArtReview.html')
def var(name):
    m = re.search(r'window\.' + name + r' = (\{.*?\});</script>', rev, re.S)
    return json.loads(m.group(1))
spr = {}
for k, v in var('SPRITES').items():           # ทหาร: เฉพาะขนาดจริง 8 ทิศ (ไม่เอาภาพขยายของหน้าตรวจ)
    if re.match(r'^[01]\|[a-z_]+\|[0-7]$', k): spr['s:' + k] = v
for k, v in var('TANK_SPR').items():          # รถถัง: ตัวถัง 8 ทิศ x ป้อม -45/0/+45 องศา + ซาก
    if re.match(r'^(m1|t72)\|[0-7]\|(-1|0|1|w)$', k): spr['t:' + k] = v
for k, v in var('NATURE_SPR').items(): spr['n:' + k] = v
for k, v in var('FORT_SPR').items():
    if k.startswith('crater'): spr['f:' + k] = v
for k, v in json.loads(rd('assets/sprites/game.json')).items(): spr['g:' + k] = v
for v in spr.values(): v.pop('marks', None)
html = rd('proto/skirmish.src.html')
html = html.replace('/*SKSPR*/null', json.dumps(spr, separators=(',', ':')))
html = html.replace('/*HOUSEKIT*/null', rd('assets/sprites/housekit.json').strip())
html = html.replace('/*HOUSE_DAMAGE*/', rd('src/house_damage.js'))
html = html.replace('/*HOUSE_RENDER*/', rd('src/house_render.js'))
out = os.path.join(ROOT, 'proto/Skirmish.html')
open(out, 'w', encoding='utf8').write(html)
print(out, len(html) // 1024, 'KB', len(spr), 'sprites')
