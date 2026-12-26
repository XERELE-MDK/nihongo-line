#!/usr/bin/env bash
# Tests of the phone app on this computer: the Rust engine, then every Flutter screen with the real content.
# Usage: tools/test_mobile.sh [folder for screenshots]
set -euo pipefail; cd "$(dirname "$0")/../mobile"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/nihongo-core}"
FLUTTER="${FLUTTER:-$(command -v flutter || echo "$HOME/flutter/bin/flutter")}"
[ -z "${1:-}" ] || { mkdir -p "$1"; export SHOTS="$(realpath "$1")"; }
cargo test --release --offline --manifest-path rust/Cargo.toml
cargo build --release --offline --manifest-path rust/Cargo.toml
NIHONGO_HOME="$(mktemp -d)"; export NIHONGO_HOME; trap 'rm -rf "$NIHONGO_HOME"' EXIT
export NIHONGO_PUBLIC="$(realpath ../public)" NIHONGO_CORE="$CARGO_TARGET_DIR/release/libnihongo_core.so"
"$FLUTTER" analyze --no-pub
"$FLUTTER" test --no-pub
