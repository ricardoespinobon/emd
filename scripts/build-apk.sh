#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VERSION="$(grep -E 'versionName\s*=' android/app/build.gradle.kts | sed -E 's/.*"([^"]+)".*/\1/' | head -1)"
VERSION="${VERSION:-0.2.5}"
OUT_APK="out/EMD-Viewer-v${VERSION}.apk"

echo "[1/3] Building web bundle (Vite)..."
npm run build

echo "[2/3] Syncing web assets (zero bundled reports) into android/app/src/main/assets/www..."
rm -rf android/app/src/main/assets/www android/app/src/main/assets/examples
mkdir -p android/app/src/main/assets/www
cp -r dist/* android/app/src/main/assets/www/

echo "[3/3] Compiling Android APK (v${VERSION})..."
if [ -z "${ANDROID_HOME:-}" ] && [ -z "${ANDROID_SDK_ROOT:-}" ]; then
  echo "Error: ANDROID_HOME (o ANDROID_SDK_ROOT) no está configurado." >&2
  echo "Configura ANDROID_HOME apuntando a tu Android SDK (platforms;android-35 y build-tools;35.0.0)." >&2
  exit 1
fi

chmod +x android/gradlew
(cd android && ./gradlew :app:assembleDebug --no-daemon --console=plain)

mkdir -p out
cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT_APK"
ls -lh "$OUT_APK"
