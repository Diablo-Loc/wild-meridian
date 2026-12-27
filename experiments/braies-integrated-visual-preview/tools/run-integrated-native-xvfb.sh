#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export LIBGL_ALWAYS_SOFTWARE=1
if [ -n "${DISPLAY:-}" ]; then exec node tools/integrated-native-qa.mjs; fi
if command -v xvfb-run >/dev/null 2>&1; then exec xvfb-run -a -s '-screen 0 1280x800x24' node tools/integrated-native-qa.mjs; fi
exec node tools/integrated-native-qa.mjs
