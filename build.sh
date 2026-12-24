#!/bin/bash
# Bundles the game and builds a signed APK. Usage: build.sh <versionCode> <versionName>
# Needs: aapt dalvik-exchange zipalign apksigner openjdk-8 android-sdk-platform-23, and the private signing key in $K.
set -e; cd "$(dirname "$0")"; ./bundle.sh; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
J=/usr/lib/android-sdk/platforms/android-23/android.jar; J8=/usr/lib/jvm/java-8-openjdk-amd64/bin; O=/tmp/hbbuild; K=${KEYS:-/home/claude/private/handbow}
rm -rf $O; mkdir -p $O/cls $O/assets; $J8/javac -nowarn -source 1.7 -target 1.7 -bootclasspath $J -d $O/cls app/src/main/java/com/theboyjones/handbow/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex $O/cls; cp -r app/src/main/assets/. $O/assets
sed 's/<manifest /<manifest package="com.theboyjones.handbow" /' app/src/main/AndroidManifest.xml > $O/AndroidManifest.xml
aapt package -f -M $O/AndroidManifest.xml -S app/src/main/res -A $O/assets -I $J --min-sdk-version 26 --target-sdk-version 36 --version-code ${1:-1} --version-name ${2:-0.1} -F $O/u.apk
(cd $O && aapt add u.apk classes.dex >/dev/null); zipalign -f -p 4 $O/u.apk $O/a.apk; P=$(cut -d= -f2 $K/keystore.properties)
apksigner sign --ks $K/release.jks --ks-pass pass:$P --min-sdk-version 26 --out Handbow.apk $O/a.apk; rm -f Handbow.apk.idsig
apksigner verify --min-sdk-version 26 -v Handbow.apk | grep -E "v2|v3 "; zipalign -c -p 4 Handbow.apk && echo aligned; ls -la Handbow.apk
