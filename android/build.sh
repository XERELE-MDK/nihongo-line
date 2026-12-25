#!/usr/bin/env bash
# Builds dist/nihongo-line.apk with the Android SDK command-line tools only (no Gradle).
set -euo pipefail; cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"; BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"; JAR="$SDK/platforms/android-36/android.jar"
[ -f ../web/index.html ] || { echo 'Run npm run build first.' >&2; exit 1; }
rm -rf build; mkdir -p build/classes build/dex ../dist
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml --java build build/res.zip
javac -nowarn -Xlint:-options --release 17 -cp "$JAR" -d build/classes src/line/nihongo/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output build/dex build/classes/line/nihongo/*.class
python3 - <<'P'
import zipfile,shutil,os
shutil.copy('build/base.apk','build/raw.apk')
with zipfile.ZipFile('build/raw.apk','a',zipfile.ZIP_DEFLATED) as z:
    z.write('build/dex/classes.dex','classes.dex')
    for root in ('../web','../public'):   # the compiled app, then its data, fonts and voices
        for d,_,fs in os.walk(root):
            for f in fs:
                p=os.path.join(d,f); s=f.endswith(('.mp3','.woff2','.png'))
                if f not in ('sw.js','install.html'): z.write(p,'assets/web/'+os.path.relpath(p,root),zipfile.ZIP_STORED if s else zipfile.ZIP_DEFLATED)
P
"$BT/zipalign" -f 4 build/raw.apk build/aligned.apk
KS=../data/android.keystore; mkdir -p ../data; chmod 700 ../data
# Android only installs an update signed with the same key: keep data/android.keystore.
[ -f "$KS" ] || (umask 077; keytool -genkeypair -keystore "$KS" -storepass nihongo -alias app -keyalg EC -groupname secp256r1 -validity 10000 -dname "CN=Nihongo Line" 2>/dev/null)
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:nihongo --out ../dist/nihongo-line.apk build/aligned.apk
rm -f ../dist/*.idsig; "$BT/apksigner" verify ../dist/nihongo-line.apk && ls -lh ../dist/nihongo-line.apk; rm -rf build
