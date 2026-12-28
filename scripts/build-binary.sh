#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "$(uname -s)" in
  Darwin) platform=macos ;;
  Linux) platform=linux ;;
  *) echo 'Use a macOS or Linux runner' >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64|aarch64) arch=arm64 ;;
  x86_64) arch=x64 ;;
  *) echo 'Unsupported architecture' >&2; exit 1 ;;
esac
target="$platform-$arch"
if [[ -n "${EXPECTED_TARGET:-}" && "$EXPECTED_TARGET" != "$target" ]]; then
  echo "Expected $EXPECTED_TARGET, got $target" >&2
  exit 1
fi
out="$PWD/dist/$target"
mkdir -p "$out"
bun build plugins/project-switcher/main.cjs --compile --env=disable \
  --no-compile-autoload-dotenv --no-compile-autoload-bunfig \
  --no-compile-autoload-tsconfig --no-compile-autoload-package-json \
  --outfile "$out/project-switcher"
if [[ "$platform" == macos ]]; then
  codesign --force --sign - "$out/project-switcher"
  codesign --verify "$out/project-switcher"
fi
# Exercise the native executable over Winc's framed stdio protocol before packaging.
SWITCHER_BINARY="$out/project-switcher" npm test
cp LICENSE "$out/LICENSE"
cd "$out"
curl -fsSL --retry 3 https://raw.githubusercontent.com/oven-sh/bun/bun-v1.5.0/LICENSE.md -o LICENSE.bun
echo '16f24303cf09bbea532339982d76693e126fc8baa86238279419fa86926eb1ff  LICENSE.bun' | shasum -a 256 -c -
zip -X -q -FS "../project-switcher-$target.zip" project-switcher LICENSE LICENSE.bun
unzip -tq "../project-switcher-$target.zip"
