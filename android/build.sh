#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
tools="${BUILD_TOOLS:-$sdk/build-tools/35.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
export PATH="$JAVA_HOME/bin:$tools:$PATH"
mkdir -p dist
tmp=$(mktemp -d dist/work.XXXXXX)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex,assets}
name=Oliver-NES
if [[ $# -gt 0 ]]; then name=Oliver-Pessoal; fi
node build.js "${1:-}" "$tmp/assets/index.html"
aapt2 compile --dir android/res -o "$tmp/res.zip"
aapt2 link -I "$platform" --manifest android/AndroidManifest.xml --version-name 1.0.0 --version-code 10000 -A "$tmp/assets" -o "$tmp/app.apk" "$tmp/res.zip"
javac -source 8 -target 8 -bootclasspath "$platform" -d "$tmp/classes" android/MainActivity.java
d8 --release --min-api 26 --lib "$platform" --output "$tmp/dex" "$tmp"/classes/br/com/halan/oliveremu/*.class
zip -qj "$tmp/app.apk" "$tmp/dex/classes.dex"
zipalign -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
umask 077
mkdir -p .android-signing
key=.android-signing/release.p12
pass=.android-signing/password
if [[ ! -e "$key" ]]; then
  openssl rand -hex 32 > "$pass"
  keytool -genkeypair -alias oliver -keyalg RSA -keysize 3072 -validity 10000 -keystore "$key" -storepass:file "$pass" -dname "CN=Oliver NES"
fi
apk="dist/$name.apk"
apksigner sign --ks "$key" --ks-pass "file:$pass" --out "$apk" "$tmp/aligned.apk"
apksigner verify --verbose "$apk"
zipalign -c 4 "$apk"
shasum -a 256 "$apk"
