# MiniVM — คอมพิวเตอร์จำลอง Linux ในเบราว์เซอร์

ไฟล์ที่ใช้งาน: `dist/MiniVM.html` (ไฟล์เดียว ~7 MB เปิดได้เลย ไม่ต้องต่อเน็ต ใช้บนมือถือ Android ได้)

## ทำอะไรได้
- บูต Linux 6.8 + BusyBox ในเบราว์เซอร์ (~4–5 วินาที) เลือก RAM 128/256/512 MB
- 2 หน้าจอ: **เทอร์มินัล** (xterm.js ผ่านพอร์ต serial, ปรับขนาดตามจอ) และ **หน้าจอ** (VGA จริงของเครื่อง)
- แถบปุ่มพิเศษสำหรับมือถือ: Esc, Tab, Ctrl (กดค้างครั้งเดียว), ลูกศร, `/ - | ~`, ^C
- โฟลเดอร์แชร์ `/root/share` (virtio 9p): ส่งไฟล์เข้าเครื่อง / ดาวน์โหลดไฟล์ออก จากเมนู
- หยุดชั่วคราว, รีสตาร์ท (เก็บไฟล์ในโฟลเดอร์แชร์ไว้), ปิดเครื่อง
- บันทึกสถานะเครื่องทั้งเครื่อง (RAM+CPU+ไฟล์) ลง IndexedDB แบบบีบอัด (~5 MB) เปิดแอปใหม่แล้วทำต่อได้

## โครงสร้าง
```
src/index.html, style.css, app.js   หน้าแอป
rootfs/                             ไฟล์ในเครื่องจำลอง (init, profile, motd, hello.sh)
images/bzImage                      เคอร์เนล Linux 6.8 i386 ขนาดเล็ก (คอมไพล์เอง ดู tools/kernel.config)
images/initrd.gz                    ระบบไฟล์เริ่มต้น (busybox) — สร้างด้วย tools/build_rootfs.sh
vendor/v86/                         ตัวจำลอง x86 v86 (npm v86@0.5.494) + SeaBIOS/VGABIOS
vendor/xterm/                       xterm.js 6.0.0 + addon-fit 0.11.0
tools/build_offline.py              รวมทุกอย่างเป็น dist/MiniVM.html
```

## สร้างใหม่
```sh
# 1) ระบบไฟล์ (ต้องมี busybox i386 static: apt install busybox-static:i386 หลัง dpkg --add-architecture i386)
./tools/build_rootfs.sh
# 2) (ถ้าต้องการ) เคอร์เนล: แตก linux-source-6.8.0 แล้ว
#    cp tools/kernel.config .config && make ARCH=i386 olddefconfig && make ARCH=i386 -j4 bzImage
#    แล้วคัดลอก arch/x86/boot/bzImage ไปที่ images/
# 3) รวมไฟล์
python3 tools/build_offline.py
```
หมายเหตุ: v86 วาง initrd ไว้ที่ 64 MB ในหน่วยความจำ จึงต้องใช้ RAM อย่างน้อย 128 MB

## ทดสอบแล้ว (Chromium ผ่าน Playwright, file://, ออฟไลน์)
บูตบนจอมือถือ 390×844 และจอคอม, พิมพ์คำสั่ง, ปรับขนาดเทอร์มินัล, ส่ง/ดึงไฟล์, ^C/ลูกศร,
หยุด/ทำต่อ, บันทึก→เปิดใหม่→กู้คืน, รีสตาร์ท, พิมพ์บนหน้าจอ VGA, ปิด/เปิดใหม่, กดสุ่ม 700 ครั้ง ไม่มี error
**ยังไม่ได้ทดสอบบนมือถือ Android จริง**

## สัญญาอนุญาตของส่วนประกอบ
- v86 — BSD-2-Clause (`vendor/v86/LICENSE`)
- xterm.js — MIT (`vendor/xterm/LICENSE`)
- SeaBIOS / VGABIOS — LGPLv3 (ไบนารีจาก repo v86)
- Linux kernel — GPLv2 (ซอร์ส: แพ็กเกจ Ubuntu `linux-source-6.8.0`, config อยู่ใน `tools/kernel.config`)
- BusyBox — GPLv2 (ไบนารีจากแพ็กเกจ Ubuntu `busybox-static:i386` 1.36.1)
- ฟอนต์ Kanit — SIL OFL 1.1 (`vendor/OFL-Kanit.txt`)
