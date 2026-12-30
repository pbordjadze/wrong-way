#!/bin/sh
# Installs the debug build on the emulator CI has started, taps Drive, and keeps two pictures and what the page logged.
set -e
mkdir -p tried
adb install -r app/android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
adb shell am start -W -n com.paulbordjadze.wrongway/.MainActivity
sleep 12; adb exec-out screencap -p > tried/android-home.png
size=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); w=${size%x*}; h=${size#*x}
adb shell input tap $((w / 2)) $((h * 72 / 100))
sleep 5; adb exec-out screencap -p > tried/android-drive.png
adb logcat -d > tried/android.log
if grep -E 'FATAL EXCEPTION|Uncaught' tried/android.log; then exit 1; fi
adb shell pidof com.paulbordjadze.wrongway
