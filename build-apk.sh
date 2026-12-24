#!/usr/bin/env bash
set -euo pipefail

# Builds the TRUE NATIVE Android Keyboard APK (Kotlin + InputMethodService + Compose)
# Output: ./just-type.apk
# Requirements: JDK 21+, Android SDK (ANDROID_HOME set), Gradle 8.10+ (or Android Studio)

cd android-native

SDK_PATH="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -n "$SDK_PATH" ]; then
  echo "sdk.dir=$SDK_PATH" > local.properties
fi

if [ -x "./gradlew" ]; then
  ./gradlew assembleDebug --no-daemon
else
  gradle assembleDebug --no-daemon
fi

cp app/build/outputs/apk/debug/app-debug.apk ../just-type.apk
echo "Done: $(cd .. && pwd)/just-type.apk"
