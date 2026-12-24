#!/usr/bin/env bash
set -euo pipefail

# Builds an Android debug APK for Just Type and copies it to ./just-type.apk
# Requirements: Node.js 18+, JDK 17+, Android SDK (ANDROID_HOME set)

echo "1/4 Building web bundle..."
npm install
npm run build

echo "2/4 Preparing Capacitor Android project..."
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "3/4 Compiling APK with Gradle..."
(cd android && ./gradlew assembleDebug)

echo "4/4 Copying APK to root folder..."
cp android/app/build/outputs/apk/debug/app-debug.apk ./just-type.apk
echo "Done: $(pwd)/just-type.apk"
