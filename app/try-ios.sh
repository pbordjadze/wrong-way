#!/bin/sh
# Starts the simulator build and keeps a picture of the home screen.
set -e
mkdir -p tried
id=${CI_PHONE:-$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone') and 'Duo' not in x['name']][-1])")} # not the folding one: it has two screens, and a picture has to say which
xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b
xcrun simctl install "$id" app/ios/App/build/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch "$id" com.paulbordjadze.wrongway
sleep 15; xcrun simctl io "$id" screenshot tried/ios-home.png
xcrun simctl spawn "$id" launchctl list | grep com.paulbordjadze.wrongway
