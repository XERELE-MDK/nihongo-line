#!/usr/bin/env bash
# Builds dist/nihongo-line.apk: the Rust engine for each kind of phone, then the Flutter app around it.
# Needs Flutter, Rust with the Android targets (aarch64-linux-android, armv7-linux-androideabi) and the Android NDK.
set -euo pipefail; cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"; NDK="${ANDROID_NDK_HOME:-$(ls -d "$SDK"/ndk/* | sort -V | tail -1)}"
FLUTTER="${FLUTTER:-$(command -v flutter || echo "$HOME/flutter/bin/flutter")}"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/nihongo-core}"
BIN="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin"; JNI=mobile/android/app/src/main/jniLibs
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$BIN/aarch64-linux-android26-clang"
export CARGO_TARGET_ARMV7_LINUX_ANDROIDEABI_LINKER="$BIN/armv7a-linux-androideabi26-clang"
cargo build --release --manifest-path mobile/rust/Cargo.toml --target aarch64-linux-android --target armv7-linux-androideabi
install -D "$CARGO_TARGET_DIR/aarch64-linux-android/release/libnihongo_core.so" "$JNI/arm64-v8a/libnihongo_core.so"
install -D "$CARGO_TARGET_DIR/armv7-linux-androideabi/release/libnihongo_core.so" "$JNI/armeabi-v7a/libnihongo_core.so"
# Android only installs an update signed with the same key: keep data/android.keystore.
KS=data/android.keystore; mkdir -p data dist; chmod 700 data
[ -f "$KS" ] || (umask 077; keytool -genkeypair -keystore "$KS" -storepass nihongo -alias app -keyalg EC -groupname secp256r1 -validity 10000 -dname "CN=Nihongo Line" 2>/dev/null)
(cd mobile && "$FLUTTER" build apk --release --target-platform android-arm64,android-arm)
cp mobile/build/app/outputs/flutter-apk/app-release.apk dist/nihongo-line.apk
"$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)/apksigner" verify dist/nihongo-line.apk && ls -lh dist/nihongo-line.apk
