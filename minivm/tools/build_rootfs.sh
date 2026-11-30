#!/bin/sh
# สร้าง images/initrd.gz จาก rootfs/ + busybox i386 แบบ static (apt: busybox-static:i386)
set -e
cd "$(dirname "$0")/.."
BB=${BUSYBOX:-/usr/bin/busybox}
file "$BB" | grep -q 80386 || { echo "ต้องใช้ busybox i386 static"; exit 1; }
T=$(mktemp -d)
cp -a rootfs/. "$T/"
mkdir -p "$T/bin" "$T/sbin" "$T/usr/bin" "$T/usr/sbin" "$T/proc" "$T/sys" "$T/dev" "$T/tmp" "$T/mnt"
cp "$BB" "$T/bin/busybox"
for a in $("$BB" --list-full 2>/dev/null || true); do :; done
# สร้างลิงก์คำสั่งทั้งหมดของ busybox
"$BB" --list-full | while read -r p; do
  [ "$p" = bin/busybox ] && continue
  mkdir -p "$T/$(dirname "$p")"; ln -sf /bin/busybox "$T/$p"
done
(cd "$T" && find . | sort | cpio -o -H newc --owner=0:0 --quiet) | gzip -9 > images/initrd.gz
rm -rf "$T"
ls -la images/initrd.gz
