#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="dist/Oliver Arcade.app"
mkdir -p "$app/Contents/"{MacOS,Resources}
node build.js "" "$app/Contents/Resources/index.html"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIconFile</key><string>Oliver.icns</string>
<key>CFBundleName</key><string>Oliver Arcade</string>
<key>CFBundleIdentifier</key><string>br.com.halan.oliveremu</string>
<key>CFBundleExecutable</key><string>Oliver</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.4.0</string>
<key>CFBundleVersion</key><string>10400</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
swiftc -O -target arm64-apple-macos13 -module-cache-path "$PWD/dist/swift-cache" macos/main.swift macos/Catalog.swift macos/Library.swift -o "$app/Contents/MacOS/Oliver"
swift -module-cache-path "$PWD/dist/swift-cache" macos/icon.swift
python3 -c 'from PIL import Image;import sys;Image.open("dist/Icon.png").save(sys.argv[1],format="ICNS")' "$app/Contents/Resources/Oliver.icns"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" dist/Oliver-Mac-arm64.zip
