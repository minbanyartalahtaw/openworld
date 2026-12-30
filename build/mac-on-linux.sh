#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for tool in rcodesign zip; do
  command -v "$tool" > /dev/null || { echo "Install $tool first, see docs/release.md"; exit 1; }
done

project=$PWD
version=$(node -p "require('./package.json').version")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p release

npx electron-vite build --outDir "$work/out"

pack() {
  local arch=$1 copy=$work/$1 name=open-world-$version-mac-$1.zip
  mkdir "$copy"
  cp -r "$work/out" build resources package.json package-lock.json electron-builder.yml "$copy"
  (cd "$copy" && npm ci --os=darwin --cpu="$arch" --ignore-scripts --no-audit --no-fund)
  node "$project/node_modules/electron-builder/cli.js" --projectDir "$copy" --mac dir "--$arch" --publish never
  local app
  app=$(find "$copy/release" -maxdepth 2 -name '*.app')
  rcodesign sign --exclude 'Contents/Resources/app.asar.unpacked/**' "$app"
  (cd "$(dirname "$app")" && zip -qry "$work/$name" "$(basename "$app")")
  mv "$work/$name" release/
}

pack arm64
pack x64
