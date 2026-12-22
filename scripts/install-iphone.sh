#!/usr/bin/env bash
# Build Days Abroad in Release and install it on the iPhone connected by cable.
# Run every 7 days (free Apple ID signing expires):   npm run install-iphone
# Installing over the existing app keeps all your data. Never delete the app first.
set -euo pipefail

cd "$(dirname "$0")/.."

echo "› Looking for a connected iPhone…"
TMP_JSON="$(mktemp -t devices).json"
xcrun devicectl list devices --json-output "$TMP_JSON" >/dev/null 2>&1 || true
UDID="$(node -e '
  const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const list = (d.result && d.result.devices) || [];
  const phone = list.find((x) =>
    x.hardwareProperties && x.hardwareProperties.reality === "physical" &&
    x.hardwareProperties.platform === "iOS" &&
    x.connectionProperties && x.connectionProperties.pairingState === "paired" &&
    x.connectionProperties.tunnelState !== "unavailable");
  if (phone) console.log(phone.hardwareProperties.udid);
' "$TMP_JSON" 2>/dev/null || true)"
rm -f "$TMP_JSON"

if [ -z "$UDID" ]; then
  echo "✖ No iPhone found. Plug it in with the cable, unlock it, tap \"Trust\" if asked, and run this again."
  exit 1
fi
echo "  Found iPhone $UDID"

# The phone must be unlocked for Xcode to install the app.
for i in $(seq 1 60); do
  if xcrun devicectl device info lockState --device "$UDID" 2>/dev/null | grep -q "passcodeRequired: false"; then
    break
  fi
  if [ "$i" -eq 1 ]; then echo "› Unlock your iPhone and keep it unlocked (waiting up to 2 minutes)…"; fi
  sleep 2
done

echo "› Building (Release). This takes a few minutes…"
# -allowProvisioningUpdates lets Xcode renew the free 7-day profile with your Apple ID
# (you must be signed in under Xcode → Settings → Accounts).
LOG="$(mktemp -t days-abroad-build).log"
if ! xcodebuild \
    -workspace ios/DaysAbroad.xcworkspace \
    -scheme DaysAbroad \
    -configuration Release \
    -destination "id=$UDID" \
    -derivedDataPath ios/build \
    -allowProvisioningUpdates \
    build >"$LOG" 2>&1; then
  echo "✖ Build failed. Errors:"
  grep -E "error:|❌" "$LOG" | head -20 || tail -30 "$LOG"
  echo "  Full log: $LOG"
  exit 1
fi

APP="ios/build/Build/Products/Release-iphoneos/DaysAbroad.app"
echo "› Installing on the iPhone (keep it unlocked)…"
xcrun devicectl device install app --device "$UDID" "$APP"
xcrun devicectl device process launch --device "$UDID" com.robinsingh.daysabroad >/dev/null 2>&1 || true

echo
echo "✔ Days Abroad is installed and works for another 7 days. Your data was kept."
echo "  If the app says \"Untrusted Developer\": iPhone Settings → General → VPN & Device Management → your Apple ID → Trust."
