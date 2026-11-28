#!/usr/bin/env bash
set -euo pipefail
evidence=tests/android-ocr
capture() {
  adb logcat -d > "$evidence/smoke-logcat.txt" || true
  adb exec-out screencap -p > "$evidence/smoke-screen.png" || true
  adb shell uiautomator dump /sdcard/window.xml || true
  adb pull /sdcard/window.xml "$evidence/smoke-window.txt" || true
  adb shell dumpsys meminfo "com.aluformix.$AUDIENCE" > "$evidence/smoke-app-memory.txt" || true
}
trap capture EXIT
adb install --no-streaming /tmp/aluformix-cliente.apk
adb logcat -c
adb shell svc wifi enable
adb shell svc data enable
gradle -p tests/android-ocr :app:connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=com.aluformix.ocrprobe.ProductionOtaTest \
  "-Pandroid.testInstrumentationRunnerArguments.audience=$AUDIENCE" \
  "-Pandroid.testInstrumentationRunnerArguments.revision=$EXPECTED_REVISION" --no-daemon
adb shell cat /proc/meminfo > "$evidence/smoke-memory.txt"
adb shell getconf _NPROCESSORS_ONLN > "$evidence/smoke-cores.txt"
