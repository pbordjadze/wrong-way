#!/bin/bash
# Signs the unsigned archive with Apple's cloud signing and asks Apple whether it would take the result.
#   ARCHIVE=build/App.xcarchive KEY=….p8 store/connect/sign.sh   → build/export/App.ipa
# Export signs what's already signed; the first upload came back with Google's two ad frameworks "not properly signed"
# (they're static, so Xcode puts an empty stand-in in the app). So everything gets a throwaway signature first, and if
# Apple still says no, a second try with the old signatures taken off instead.
set -uo pipefail
mkdir -p out
show() { # what each framework in an app is, and who signed it
  for f in "$1" "$1"/Frameworks/*.framework; do
    b="$f/$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$f/Info.plist" 2>/dev/null)"
    echo "$(basename "$f"): $(file -b "$b" 2>&1 | head -1 | cut -c1-70) | $(codesign -dvv "$f" 2>&1 | grep -E '^(Authority|Signature|TeamIdentifier)|not signed' | head -2 | sed -e 's/^Authority=\([^:(]*\).*/signed: \1/' -e 's/^TeamIdentifier=.*/has a team/' | tr '\n' ' ')"
  done
}
echo "As built:"; show "$ARCHIVE/Products/Applications/App.app"
for way in stamped bare; do
  A="build/$way.xcarchive"; rm -rf "$A" build/export; ditto "$ARCHIVE" "$A"; APP="$A/Products/Applications/App.app"
  for f in "$APP"/Frameworks/*.framework "$APP"; do
    if [ $way = stamped ]; then codesign --force --sign - --timestamp=none "$f"; else codesign --remove-signature "$f"; fi
  done
  echo "== $way"
  xcodebuild -exportArchive -archivePath "$A" -exportOptionsPlist build/ExportOptions.plist -exportPath build/export \
    -allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" 2>&1 | tee "out/export-$way.log" | tail -30 || continue
  rm -rf build/look && mkdir build/look && unzip -q build/export/*.ipa -d build/look && show build/look/Payload/App.app
  xcrun altool --validate-app -f build/export/*.ipa -t ios --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID" 2>&1 | tee "out/validate-$way.log" | cut -c1-600 | tail -40
  grep -qiE 'No errors validating|VERIFY SUCCEEDED|successfully' "out/validate-$way.log" && { echo "Apple would take it ($way)."; exit 0; }
done
echo "::error::Apple refused both ways of signing"; exit 1
