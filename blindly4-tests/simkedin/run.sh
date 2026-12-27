#!/bin/sh
# Run the numbered benchmark cases on a disposable server and Chrome profile.
set -eu
cd "$(dirname "$0")"
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
lean="${LEAN_BIN:-lean}"
if ! command -v "$lean" >/dev/null 2>&1; then
  echo 'Set LEAN_BIN to the Lean 4 executable.' >&2
  exit 1
fi
if [ ! -x "${BLINDLY4_BIN:-../blindly4/.build/release/blindly4}" ]; then
  git -C ../.. submodule update --init --recursive
  ../blindly4/macos/build.sh
fi
export LEAN_PATH="$build${LEAN_PATH:+:$LEAN_PATH}"
if [ -n "${SIMKEDIN_LOGIN_BASE_URL:-}" ]; then
  export CASE="${CASE:-auth/}"
else
  export CASE="${CASE:-24/,participants/,auth/}"
fi
compiler=$(dirname "$(command -v "$lean")")/leanc
if [ -x "$compiler" ]; then
  "$lean" -o "$build/preps.olean" -c "$build/preps.c" preps.lean
  "$lean" -c "$build/tests.c" tests.lean
  "$compiler" -O1 "$build/preps.c" "$build/tests.c" -o "$build/journeys"
  "$build/journeys"
else
  "$lean" -o "$build/preps.olean" preps.lean
  "$lean" --run tests.lean
fi
