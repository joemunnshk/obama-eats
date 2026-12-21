#!/bin/bash
# Runs the app in the iPhone simulator and photographs it at the sizes the App
# Store takes: 1206 x 2622 (6.3 inch) and 1320 x 2868 (6.9 inch).
#   bash scripts/ios-screenshots.sh path/to/App.app output-folder
set -euo pipefail
# GitHub shows ::error:: lines on the run's page, without opening the log.
trap 'echo "::error::ios-screenshots.sh line $LINENO, ${PHONE_NAME:-no phone} ${PAGE:-}: $BASH_COMMAND"' ERR
APP=$1
OUT=$2
ID=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")

# iOS reads a launch argument as a property list, where a bare [ is not text. So
# the list is a quoted string with its own quotes escaped.
SAVED='"[\"2014-07-10-franklin-barbecue\",\"2009-05-29-five-guys\",\"2016-05-23-bun-cha-huong-lien\"]"'

# Waits until two pictures in a row match, so nothing is caught half drawn.
snap() {
  local last='' now=''
  for _ in $(seq 20); do
    sleep 2
    xcrun simctl io "$1" screenshot --type=png "$2" >/dev/null 2>&1
    now=$(md5 -q "$2")
    [ "$now" = "$last" ] && return 0
    last=$now
  done
  echo "still moving after 40 seconds: $2"
}

for NAME in 'iPhone 17 Pro' 'iPhone 17 Pro Max'; do
  PHONE_NAME=$NAME
  DIR="$OUT/${NAME// /-}"
  mkdir -p "$DIR"
  PHONE=$(xcrun simctl create "shots $NAME" "$NAME")
  xcrun simctl boot "$PHONE"
  xcrun simctl bootstatus "$PHONE" -b >/dev/null
  xcrun simctl status_bar "$PHONE" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
  xcrun simctl location "$PHONE" set 41.8827,-87.6233
  xcrun simctl install "$PHONE" "$APP"
  # The very first opening, before any answer: this is the location question.
  xcrun simctl launch "$PHONE" "$ID" >/dev/null
  mkdir -p "$OUT/checks"
  snap "$PHONE" "$OUT/checks/${NAME// /-}-asks-location.png"
  xcrun simctl terminate "$PHONE" "$ID"
  xcrun simctl privacy "$PHONE" grant location "$ID"
  # First launch is the slowest. Let it settle before the pictures that count.
  xcrun simctl launch "$PHONE" "$ID" >/dev/null
  snap "$PHONE" "$DIR/0-first-launch.png"
  while read -r FILE PAGE; do
    # iOS reads these arguments as saved preferences. See src/app/boot.ts.
    xcrun simctl launch --terminate-running-process "$PHONE" "$ID" \
      -CapacitorStorage.startPath "$PAGE" \
      -CapacitorStorage.oe:saved "$SAVED" >/dev/null
    snap "$PHONE" "$DIR/$FILE.png"
    # Read the whole list first. Piped straight into grep -q, the list is cut off
    # at the match, which pipefail then counts as a failure.
    RUNNING=$(xcrun simctl spawn "$PHONE" launchctl list)
    if ! grep -q "$ID" <<<"$RUNNING"; then
      echo "::error::the app stopped running on $PAGE, $NAME"
      cp ~/Library/Logs/DiagnosticReports/App-*.ips "$OUT/" 2>/dev/null || true
      exit 1
    fi
  done <<'PAGES'
1-meals /
2-map /map/
3-near /near/
4-meal /meal/2014-07-10-franklin-barbecue/
5-today /today/
6-saved /saved/
7-numbers /stats/
8-more /more/
PAGES
  # And after a no: Near me must still offer a typed place.
  xcrun simctl privacy "$PHONE" revoke location "$ID"
  xcrun simctl launch --terminate-running-process "$PHONE" "$ID" -CapacitorStorage.startPath /near/ >/dev/null
  snap "$PHONE" "$OUT/checks/${NAME// /-}-near-refused.png"
  xcrun simctl shutdown "$PHONE"
done
# The App Store refuses pictures with a transparency channel, which the simulator adds.
node scripts/flatten.mjs "$OUT"/*/*.png
sips -g pixelWidth -g pixelHeight -g hasAlpha "$OUT"/*/1-meals.png
