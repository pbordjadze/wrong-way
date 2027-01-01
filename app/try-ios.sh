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

# The Liquid look: Apple's glass can only be seen on Apple's own system, so it's played here and filmed.
xcrun simctl terminate "$id" com.paulbordjadze.wrongway
JS="globalThis.wwLook='liquid';globalThis.wwStage=1;localStorage.setItem('wrongway.v2',JSON.stringify({lesson:false,wall:false,place:4,best:5e5,runs:5,look:'liquid',settings:{sound:false}}));
const at=(t,f)=>setTimeout(f,t*1000);at(14,()=>{for(let i=0;i<5;i++)document.getElementById('version').click();__ww.from(0);__ww.play('drive',1031);__ww.setBot({react:.05,jit:1})});
at(34,()=>{__ww.from(1);__ww.play('drive',1031)});at(50,()=>{const s=__ww.s;s.over=true;s.cause='crash';__ww.finish()});at(56,()=>{document.getElementById('end').hidden=true;document.getElementById('garage').hidden=false;document.getElementById('garage').querySelector('[data-tab=looks]').click()});"
xcrun simctl launch "$id" com.paulbordjadze.wrongway -wwjs "$JS"
t0=$(date +%s); shot() { d=$((t0 + $1 - $(date +%s))); [ "$d" -gt 0 ] && sleep "$d"; xcrun simctl io "$id" screenshot "tried/glass-$2.png"; }
shot 11 home; shot 21 drive1
xcrun simctl io "$id" recordVideo --codec h264 --force tried/glass.mp4 & film=$!
sleep 10; kill -INT $film; wait $film || true
shot 34 drive2; shot 43 city1; shot 49 city2; shot 57 end; shot 65 garage
xcrun simctl spawn "$id" log show --last 2m --style compact --predicate 'process == "App" AND messageType >= 16' > tried/glass.log 2>&1 || true
