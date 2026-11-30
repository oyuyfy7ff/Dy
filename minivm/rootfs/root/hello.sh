#!/bin/sh
echo "Hello from MiniVM!"
echo "Kernel: $(uname -r)  CPU: $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2)"
free -m | head -2
