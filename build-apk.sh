#!/usr/bin/env bash
set -euo pipefail

# Builds an Android debug APK for Just Type and copies it to ./just-type.apk
# Requirements: Node.js 22+, JDK 21+, Android SDK (ANDROID_HOME set)

echo "1/4 Building web bundle..."
npm install --legacy-peer-deps
npm run build

echo "2/4 Preparing Capacitor 7 Android project..."
npm install --legacy-peer-deps --no-save @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "3/4 Compiling APK with Gradle..."
chmod +x android/gradlew
(cd android && ./gradlew assembleDebug --no-daemon)

echo "4/4 Copying APK to root folder..."
cp android/app/build/outputs/apk/debug/app-debug.apk ./just-type.apk
echo "Done: $(pwd)/just-type.apk"
